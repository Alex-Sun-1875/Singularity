import type {ActionState,GameSession} from '../../core/GameSession';
import type {CombatCast} from '../../combat/common/PureCombat';
import {combatActionBeatCount,combatSegmentInterval} from '../../combat/common/CombatActionTiming';
import {COMBAT_SKILLS} from '../../data/combat/PureSkills';
import type {Vec3} from 'cc';

type Clip={frames?:number;frameIndices?:number[];phaseStarts?:number[]};
export type PlayerActionPhase='prepare'|'raise'|'aim'|'rush'|'release'|'rearm'|'channel'|'recover'|'settle'|'dodge';
export type PlayerActionSample={phase:PlayerActionPhase;ordinal:number;progress:number;beat:number;beats:number;releaseAt:number;lift:number;settle:boolean;rushRun:boolean};
export type PlayerPresentation={actionId?:string;phase?:PlayerActionPhase;beat:number;facing:number;hand:Vec3;castHand?:Vec3;castWrist?:Readonly<Vec3>;bowAxis?:Readonly<Vec3>;pose:string;ordinal:number};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const wrapAngle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

/** A new target can be directly behind a running hero. Turn during wind-up,
 * arriving at the gameplay angle on the release frame even on a quick tap. */
export function movingAimYaw(current:number,action:ActionState,dt:number):number {
 const delta=wrapAngle(action.angle-current);
 const remaining=action.kind==='bowAim'?Infinity:actionReleaseAt(action)-action.elapsed;
 if(remaining<=1e-6)return action.angle;
 const step=Math.max(dt*Math.PI*5,Math.abs(delta)*dt/(remaining+dt));
 return Math.abs(delta)<=step?action.angle:current+Math.sign(delta)*step;
}

/** Steer a little around the action's own hip line. Forward and reverse
 * travel share a stance, so the lead leg doesn't swap when backing away. */
export function castingHipYaw(previous:number,authored:number,x:number,z:number,dt:number):number {
 const sin=Math.sin(authored),cos=Math.cos(authored);
 const across=x*cos-z*sin,along=x*sin+z*cos;
 const steer=.30*across*along;
 const lag=wrapAngle(previous-authored);
 const offset=steer+(lag-steer)*Math.exp(-dt*12);
 return authored+Math.max(-.32,Math.min(.32,offset));
}

/** Distance travelled between two contacts of the same foot, in metres.
 * The bow keeps a slightly wider, lower stance while the string is drawn. */
export function castingCycle(speed:number,bow:boolean):number {
 // Shorten the reach on a feathered stick so a foot never hangs mid-air.
 return Math.min(bow?2.42:2.34,1.08+speed*(bow?.43:.39),Math.max(.16,2*speed));
}

export type CastingStep={along:number;lift:number;pitch:number};
const swingHeight=(bow:boolean,cycle:number)=>(bow?.134:.157)*clamp(cycle/2.1);
const supportPhase=(phase:number,side:number)=>(phase+(side>0?.31:.81))%1-.5;
export function sampleCastingStep(out:CastingStep,phase:number,cycle:number,side:number,bow:boolean){
 // Align mid-support with the existing walk. During contact the ankle moves
 // backwards by exactly the distance covered by the root, in any direction.
 const p=supportPhase(phase,side);
 const contact=Math.min(.25,.25/cycle);
 if(Math.abs(p)<=contact){out.along=-p*cycle;out.lift=out.pitch=0;return;}
 // Hermite swing joins the supports with matching velocity at both ends.
 const duration=1-2*contact,t=((p<0?p+1:p)-contact)/duration;
 const arc=Math.sin(Math.PI*t)**2;
 out.along=cycle*(contact*(2*t*t*(3-2*t)-1)-duration*t*(1-t)*(1-2*t));
 out.lift=arc*swingHeight(bow,cycle);
 out.pitch=arc*(.33-.56*t)*clamp(cycle/1.2);
}

// Preserve contact speed and ease the limit of the reach.
function limitReach(distance:number,limit:number){
 const t=Math.abs(distance)/limit;
 if(t<=.6)return distance;
 if(t>=1.4)return Math.sign(distance)*limit;
 return Math.sign(distance)*limit*(1-(1.4-t)**2/1.6);
}

export type CastingFoot=CastingStep&{x:number;z:number;plant:number};
/** Ankle positions in the stance frame. The near foot opens the stance and
 * the far foot follows without stepping through the other leg. */
export function sampleCastingFoot(out:CastingFoot,phase:number,cycle:number,side:number,bow:boolean,across:number,forward:number){
 sampleCastingStep(out,phase,cycle,side,bow);
 const lateral=Math.abs(across),back=Math.max(0,-forward);
 const p=supportPhase(phase,side),support=Math.abs(p)<=.25;
 const u=support?p:p-Math.sign(p)*.5;
 // Both feet travel with the same weight transfer, but only the opening
 // changes their separation. At contact the two speeds add up to root speed.
 const opening=limitReach(.60*cycle*u,Math.min(.125,cycle*.105));
 const fade=clamp((Math.abs(u)-.055)/.195);
 const transfer=.40*cycle*u*(1-fade*fade)**2;
 const lane=(bow?.145:.14)+.075*lateral;
 out.x=side*lane-across*(transfer+(support?opening:-opening));
 out.z=side*.036*lateral+limitReach(forward*out.along,.335-.046*back);
 // A back step rolls from the ball of the foot towards the heel. Keep the
 // recovering boot low on side steps, with its toe clear of the ground.
 const release=clamp((Math.abs(p)-(.085-.035*lateral))/.07);
 out.plant=1-release*release*(3-2*release);
 const arc=out.lift/Math.max(.001,swingHeight(bow,cycle));
 out.pitch*=forward*(.62+.38*arc);
 out.lift*=arc*(.5+.5*arc)*(.64-.17*lateral-.11*back);
 out.lift+=.013*(1-out.plant)*clamp(cycle/1.8);
}

/** Reach the authored recoil promptly, then play its recovery before returning
 * to the current action clock. This is presentation, not a new rule stun. */
export function playerHurtProgress(hurtTime:number):number|undefined {
 const elapsed=.45-hurtTime;
 if(hurtTime<=0||elapsed<0||elapsed>=.18)return undefined;
 return elapsed<.028?.48+elapsed/.028*.10:.58+(elapsed-.028)/.152*.419;
}

export type WeaponReadiness={area?:string;ready:boolean;until:number};
/** Shared 2D/native presentation rule: facing alone never draws a weapon. */
export function updateWeaponReadiness(carry:WeaponReadiness,game:GameSession,world:{height:(p:{x:number;z:number})=>number;visible:(a:{x:number;z:number},b:{x:number;z:number})=>boolean}):boolean {
 const s=game.state,p=s.player;
 if(carry.area!==s.area){carry.area=s.area;carry.ready=false;carry.until=-Infinity;}
 const height=world.height(p),visibleThreat=(target:{x:number;z:number})=>Math.hypot(target.x-p.x,target.z-p.z)<=7&&Math.abs(world.height(target)-height)<1.2&&world.visible(p,target);
 const threat=p.hurtTime>0||!!s.action&&s.action.kind!=='dash'||s.enemies.some(enemy=>enemy.hp>0&&visibleThreat(enemy))||s.projectiles.some(projectile=>projectile.owner==='enemy'&&projectile.remaining>0&&visibleThreat(projectile));
 if(threat)carry.until=s.time+2;
 // An exploration dodge stays stowed; a combat dodge keeps its entry state.
 return carry.ready=threat||s.time<carry.until||s.action?.kind==='dash'&&carry.ready;
}

export function playerActionPose(action:ActionState,weapon:'sword'|'staff'|'bow'):string {
 const skill=COMBAT_SKILLS[action.skillId??''];
 if(action.kind==='dash'||skill?.id==='COM_01')return 'dodge';
 if(action.kind==='bowAim'||action.kind==='bow')return 'attack_bow';
 if(action.kind==='staff')return 'attack_staff';
 if(action.kind==='sword')return 'attack_sword';
 if(action.kind==='push')return 'interact';
 if(skill){
  if(skill.style==='WAR'&&skill.offensive)return 'attack_sword';
  if(skill.style==='BOW'&&skill.id!=='BOW_04')return 'attack_bow';
  // Use the existing raised-staff/release/recover drawings, preserving the
  // equipped staff through elemental, protection and healing gestures.
  return weapon==='staff'?'attack_staff':'spell';
 }
 if(action.kind.startsWith('spell:'))return weapon==='staff'?'attack_staff':'spell';
 return action.kind==='skill'?'attack_'+weapon:'attack_sword';
}

export function actionReleaseAt(action:ActionState):number {
 if(action.skillId)return action.releaseAt??COMBAT_SKILLS[action.skillId]?.windupSeconds??.25;
 if(action.kind==='sword')return action.releaseAt??.12;
 if(action.kind==='push')return .10;
 if(action.kind==='staff')return .20;
 if(action.kind==='bow')return action.charged?0:.12;
 if(action.kind==='dash')return .04;
 return .25;
}

// In the native clip most string travel is in frames 4-10 of a 26-frame draw.
// Ease into the anchor, then use the remaining frames for the shoulder to settle.
export function bowDrawProgress(progress:number):number {
 const t=clamp(progress);
 return t<.62?t*(10/26)/.62:10/26+(16/26)*(t-.62)/.38;
}

/** The first third of the authored release relaxes the bow. Re-draw
 * between volley beats and reserve the full follow-through for the last. */
export function bowShotProgress(elapsed:number,recovery:number,hold:number,interval?:number):number {
 const relax=hold+(1-hold)/3;
 if(interval!==undefined){
  const t=clamp(elapsed/interval),pull=clamp((t-.30)/.70);
  return t<.30?hold+(relax-hold)*(1-(1-t/.30)**2):relax-(relax-hold)*pull*pull*(3-2*pull);
 }
 const snap=Math.min(.052,recovery/3);
 if(elapsed<snap)return hold+(relax-hold)*(1-(1-clamp(elapsed/snap))**2);
 const t=clamp((elapsed-snap)/Math.max(.001,recovery-snap));
 return relax+(1-relax)*t*t*(3-2*t);
}

/** The first recoil starts at the actual projectile cue. Keep the casting arm
 * extended briefly before drawing the hand back for the next basic attack. */
export function staffAttackProgress(action:ActionState,ready:number):number {
 const release=actionReleaseAt(action);
 const ease=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
 if(action.elapsed<release){
  const t=clamp(action.elapsed/release);
  return ready*(.25+.75*t*t*(2-t));
 }
 const t=clamp((action.elapsed-release)/Math.max(.001,action.duration-release));
 const recoil=ready+(1-ready)*.19;
 // Skip the repeated setup at the end of the source shoot segment.
 if(t<.26)return ready+(recoil-ready)*ease(t/.26);
 return recoil+(1-recoil)*ease((t-.26)/.74);
}

/** The quad renderer samples its existing authored key poses on the same
 * action clock as the rules. No independent animation timer can outrun a hit. */
export function samplePlayerAction(action:ActionState,pose:string,clip:Clip,cast?:CombatCast,bowChargeSeconds=.8):PlayerActionSample {
 const count=clip.frameIndices?.length??clip.frames??1,releaseOrdinal=Math.min(pose==='spell'||pose==='interact'?1:2,count-1),raised=Math.max(0,releaseOrdinal-1),recovered=count-1;
 const releaseAt=actionReleaseAt(action),def=COMBAT_SKILLS[action.skillId??''],rank=cast?.rank??def?.ranks[Math.max(0,(action.rank??1)-1)];
 const beats=def?combatActionBeatCount(def,rank):1,interval=def?combatSegmentInterval(def.id,rank):.16;
 let phase:PlayerActionPhase='prepare',ordinal=0,beat=0,lift=0,settle=false,rushRun=false;
 if(pose==='dodge'){
  const t=clamp(action.elapsed/Math.max(.001,action.duration));phase='dodge';ordinal=Math.min(count-1,Math.floor(t*count));
 }else if(action.kind==='bowAim'){
  lift=clamp(action.elapsed/bowChargeSeconds);phase='aim';ordinal=lift<.12?0:raised;
 }else {
  const flagsRelease=!!action.skillId||['staff','bow','skill'].includes(action.kind)||action.kind.startsWith('spell:');
  const released=action.elapsed+1e-8>=releaseAt&&(!flagsRelease||action.emitted);
  if(!released){
   const t=clamp(action.elapsed/Math.max(.001,releaseAt));lift=t;
   phase=t<.18?'prepare':'raise';ordinal=t<.18?0:raised;
   if(action.kind==='bow')ordinal=raised; // continue the held draw into release
   if(cast?.rush&&action.emitted&&cast.rush.elapsed<cast.rush.duration){
    phase='rush';lift=1;ordinal=raised;rushRun=cast.rush.elapsed/cast.rush.duration<.72;
   }
  }else {
   const elapsed=Math.max(0,action.elapsed-releaseAt),scheduled=Math.min(beats-1,Math.floor((elapsed+1e-8)/interval));
   beat=cast?Math.min(scheduled,Math.max(0,cast.nextSegment-1)):scheduled;
   const within=Math.max(0,elapsed-beat*interval);
   if(beat<beats-1){
    const t=clamp(within/interval),channel=def?.style==='THU';
    phase=channel?'channel':t<.42?'release':'rearm';ordinal=channel||t<.42?releaseOrdinal:raised;lift=channel||t<.42?1:.8;
   }else {
    const recovery=Math.max(.001,action.duration-releaseAt-(beats-1)*interval),t=clamp(within/recovery);
    const contact=action.kind==='sword'?Math.min(.4,.1/recovery):.28;
    phase=t<contact?'release':t<.88?'recover':'settle';ordinal=t<contact?releaseOrdinal:recovered;lift=1-clamp((t-contact)/Math.max(.001,1-contact));settle=phase==='settle';
   }
  }
 }
 const start=clip.phaseStarts?.[ordinal]??ordinal/count,next=clip.phaseStarts?.[ordinal+1]??(ordinal+1)/count;
 return {phase,ordinal,progress:start+(next-start)*.025,beat,beats,releaseAt,lift,settle,rushRun};
}

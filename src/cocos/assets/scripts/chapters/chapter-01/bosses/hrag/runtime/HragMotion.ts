import {Mat4,Node,Quat,Vec3} from 'cc';
import type {EnemyState} from '../../../../../core/GameSession';
import {enemyChargeDistance} from '../../../../../combat/common/EnemyCombat';
import type {BossActionSample} from '../../../../../actors/runtime/BossActionPresentation';
import {TwoBoneLegIK} from '../../../../../actors/runtime/TwoBoneLegIK';
import {HRAG_LEFT_CLAW,HRAG_MOVES,HRAG_RIGHT_CLAW} from '../../../../../data/chapters/chapter-01/bosses/hrag/Hrag';

type Joint={node:Node;rest:Quat};
const degrees=180/Math.PI;
// Vertical support offset measured on the skinned silhouette at eighths of the
// side-fall, in world metres at the authored .71 scale.
const fallSupport=[0,.031,.098,.218,.403,.539,.587,.584,.576];
const ease=(value:number)=>{
 const t=Math.max(0,Math.min(value,1));
 return t*t*(3-2*t);
};

type ClawPose=readonly [shift:number,drop:number,drive:number,turn:number,lean:number,
 pawSide:number,pawLift:number,pawReach:number,pawCurl:number];
type ClawSample=(channel:number)=>number;
const clawIdle:ClawPose=[0,0,0,0,0,0,0,0,0];
const clawOpen:ClawPose=[-.14,.13,-.06,.29,.10,.58,.53,-.17,.34];
const clawStrike:ClawPose=[.10,.20,.12,-.35,-.11,-.26,.30,.32,-.15];
const clawFollow:ClawPose=[.13,.20,.13,-.43,-.11,-.56,.17,.25,-.10];
const clawPlant:ClawPose=[.04,.08,.07,-.12,-.04,.11,0,.20,0];
// In the second paw's frame the first paw's throw and the body's lean reverse.
const clawTransfer:ClawPose=[-.04,.08,.07,.12,.04,0,0,0,0];
const clawBlend=(from:ClawPose,to:ClawPose,weight:number):ClawSample=>channel=>
 from[channel]+(to[channel]-from[channel])*weight;
const clawTangent=(before:number,after:number)=>before*after>0?2*before*after/(before+after):0;

/** Join the authored poses with a continuous speed through contact. Reversals
 * ease at the extremum, so the curve cannot overshoot a planted paw. */
function sampleClawSweep(elapsed:number,beforeRelease:number,active:number):ClawSample{
 const contact=beforeRelease,follow=contact+active*.30,end=contact+active;
 const time=Math.max(0,Math.min(end,elapsed));
 const segment=time<contact?0:time<follow?1:2;
 const poses=[clawOpen,clawStrike,clawFollow,clawPlant];
 const marks=[0,contact,follow,end];
 const span=marks[segment+1]-marks[segment];
 const t=(time-marks[segment])/span,tt=t*t,ttt=tt*t;
 return channel=>{
  const a=poses[segment][channel],b=poses[segment+1][channel],slope=(b-a)/span;
  const start=segment>0?clawTangent((a-poses[segment-1][channel])/(marks[segment]-marks[segment-1]),slope):0;
  const end=segment<2?clawTangent(slope,(poses[segment+2][channel]-b)/(marks[segment+2]-marks[segment+1])):0;
  return a+(b-a)*(3*tt-2*ttt)+span*((ttt-2*tt+t)*start+(ttt-tt)*end);
 };
}

export function createHragMotion(model:Node,groundOffset:number){
 const bones=new Map<string,Joint>();
 const bind=(node:Node)=>{
  if(node.name.startsWith('b_'))bones.set(node.name,{node,rest:node.rotation.clone()});
  for(const child of node.children)bind(child);
 };
 bind(model);
 const spare=new Quat();
 const pitch=(name:string,radians:number,yaw=0)=>{
  const bone=bones.get(name);
  if(!bone)return;
  Quat.fromEuler(spare,0,yaw*degrees,radians*degrees);
  Quat.multiply(spare,bone.rest,spare);
  bone.node.setRotation(spare);
 };
 const holder=model.parent;
 const inverse=holder?Mat4.invert(new Mat4(),holder.worldMatrix):new Mat4();
 const inverseRotation=holder?Quat.invert(new Quat(),holder.worldRotation):new Quat();
 const bindPaw=(upper:string,lower:string,end:string)=>{
  const a=bones.get(upper)?.node,b=bones.get(lower)?.node,c=bones.get(end);
  return holder&&a&&b&&c?{
   ik:new TwoBoneLegIK(a,b,c.node),localRotation:c.rest,
   anchor:Vec3.transformMat4(new Vec3(),c.node.worldPosition,inverse),
   rotation:Quat.multiply(new Quat(),inverseRotation,c.node.worldRotation),
  }:undefined;
 };
 const frontPaws=[
  bindPaw('b_RightUpperArm','b_RightForeArm','b_RightHand01'),
  bindPaw('b_LeftUpperArm','b_LeftForeArm','b_LeftHand01'),
 ];
 const rearPaws=[
  bindPaw('b_RightLeg01','b_RightLeg02','b_RightFoot01'),
  bindPaw('b_LeftLeg01','b_LeftLeg02','b_LeftFoot01'),
 ];
 const paws=[...frontPaws,...rearPaws];
 const target=new Vec3(),pawRotation=new Quat();
 const plantPaw=(paw:NonNullable<(typeof paws)[number]>,x:number,y:number,z:number,curl:number,weight:number,turn=0)=>{
  if(!holder)return;
  target.set(paw.anchor.x+x,paw.anchor.y+y,paw.anchor.z+z);
  Vec3.transformMat4(target,target,holder.worldMatrix);
  Quat.fromEuler(pawRotation,curl*degrees,turn*degrees,0);
  Quat.multiply(pawRotation,pawRotation,paw.rotation);
  Quat.multiply(pawRotation,holder.worldRotation,pawRotation);
  paw.ik.solve(target,pawRotation,weight);
 };
 const clawPose=(value:ClawSample,right:boolean,returning=0,tipTurn=value(3))=>{
  const side=right?-1:1;
  const shift=value(0),drop=value(1),drive=value(2);
  const turn=value(3),lean=value(4);
  model.setPosition(shift*side,groundOffset-drop,drive);
  model.setRotationFromEuler(drive*8,turn*side*degrees*.45,lean*side*degrees*.78);
  pitch('b_Spine03',drop*.40);
  const chest=bones.get('b_Spine03')?.node;
  if(chest){
   Quat.fromAxisAngle(spare,Vec3.UNIT_Y,turn*side*.66);
   Quat.multiply(spare,spare,chest.worldRotation);
   chest.setWorldRotation(spare);
  }
  const headTurn=turn+(tipTurn-turn)*.32;
  pitch('b_Neck',.09+drop*.6,-headTurn*side*.52);
  pitch('b_Head',.04-drive*.28,-headTurn*side*.40);
  pitch('b_Tail01',.025+drop*.45,-tipTurn*side*.76);
  pitch('b_Tail02',-.025-.12*(turn-tipTurn),-tipTurn*side*.38);
  const active=frontPaws[right?0:1],support=frontPaws[right?1:0];
  const lift=value(6),openWrist=turn*side*.58*Math.min(1,lift/.13);
  if(active)plantPaw(active,value(5)*side,lift+.08*Math.sin(Math.PI*returning),value(7),value(8),1,openWrist);
  if(support){
   // In the second arc the first paw has already stepped forward. Leave it
   // there through the release and let it step back only during recovery.
   const planted=right?0:1-returning;
   plantPaw(support,-side*clawPlant[5]*planted,right?0:.07*Math.sin(Math.PI*returning),
    clawPlant[7]*planted,0,1);
  }
  for(const rear of rearPaws)if(rear)plantPaw(rear,0,0,0,0,1);
 };
 // The source forelegs and hind legs are mirrored around their local pitch axes.
 return (enemy:EnemyState,motion:BossActionSample|undefined,distance:number,travel:number,time:number,reducedMotion:boolean)=>{
  for(const paw of paws)if(paw)paw.ik.foot.setRotation(paw.localRotation);
  if(enemy.hp<=0){
   const phase=reducedMotion?1:Math.min(1,Math.max(0,(time-(enemy.diedAt??time))/.74));
   const buckle=ease(phase/.54),roll=ease((phase-.18)/.66),settle=ease((phase-.67)/.33);
   pitch('b_RightUpperArm',.66*buckle);pitch('b_RightForeArm',-.77*buckle);
   pitch('b_LeftUpperArm',-.34*roll);pitch('b_LeftForeArm',.26*roll);
   pitch('b_RightLeg01',-.43*buckle);pitch('b_RightLeg02',.71*buckle);
   pitch('b_LeftLeg01',.22*roll);pitch('b_LeftLeg02',-.28*roll);
   pitch('b_Hip',0,-.10*roll);pitch('b_Spine01',.09*buckle);
   pitch('b_Spine03',0,.15*roll);pitch('b_Neck',.27*buckle,-.16*roll);
   pitch('b_Head',.11*settle);pitch('b_Jaw',.06*settle);
   pitch('b_Tail01',-.19*roll,.24*roll);pitch('b_Tail02',-.12*settle,.22*settle);
   model.setRotationFromEuler(4*buckle-3*settle,0,75*roll-5*settle);
   const sample=phase*(fallSupport.length-1),lo=Math.min(fallSupport.length-2,Math.floor(sample));
   const height=fallSupport[lo]+(fallSupport[lo+1]-fallSupport[lo])*(sample-lo);
   model.setPosition(0,groundOffset+height,0);
   return;
  }
  const effort=motion?.effort??0,load=Math.max(0,-effort),release=Math.max(0,effort);
  const bite=motion?.moveId===HRAG_MOVES.bite;
  const downstroke=motion?.moveId===HRAG_MOVES.turn;
  const rightClaw=motion?.step.id===HRAG_RIGHT_CLAW,leftClaw=motion?.step.id===HRAG_LEFT_CLAW;
  const fireball=motion?.moveId===HRAG_MOVES.fireball;
  const life=enemy.hp>0?1:0;
  const windup=enemy.phase==='windup'&&motion?.beat!=='handoff';
  const elapsed=enemy.combat?.stepElapsed??0;
  const windupStep=rightClaw?motion?.step.bossWindupMove:undefined;
  const stepEnd=windupStep?(windupStep.start??0)+(windupStep.duration??0):0;
  const enteringClaw=windup&&elapsed<stepEnd;
  const walking=life>0&&distance>.0001&&(!motion||motion.beat==='travel'||motion.beat==='recover'||enteringClaw);
  const gaitWeight=walking?(enteringClaw?ease((stepEnd-elapsed)/.09):1):0;
  const cycle=travel*2*Math.PI/1.54;
  const fore=.22*gaitWeight*Math.sin(cycle),rear=.23*gaitWeight*Math.sin(cycle-Math.PI*.44);
  const pass=.11*gaitWeight*Math.cos(cycle),hindPass=.09*gaitWeight*Math.cos(cycle-Math.PI*.44);
  const breath=!motion&&!reducedMotion&&!walking?.016*Math.sin(time*2.6):0;
  const jump=motion?.step.selfMove;
  const pouncing=jump?.mode==='charge'&&!!enemy.combat;
  const airTime=motion?.strike??0;
  const length=pouncing?enemyChargeDistance(jump,enemy.combat!,enemy.targetAngle):0;
  const extension=Math.min(1,length/8);
  // Rear legs compress in the tell, drive off together, then gather underneath.
  // Forepaws reach first. Their staggered touchdown also starts the follow-up claws.
  const airborne=pouncing&&enemy.phase==='active'?Math.sin(Math.PI*Math.min(1,airTime/.9)):0;
  const thrust=pouncing&&enemy.phase==='active'?Math.sin(Math.PI*Math.min(1,airTime/.63)):0;
  const catchWeight=pouncing?(enemy.phase==='active'?ease((airTime-.68)/.25):
   motion?.beat==='handoff'?1:motion?.beat==='recover'?1-ease(motion.progress):0):
   rightClaw&&motion?.moveId===HRAG_MOVES.hunt&&windup?1-ease(motion.progress/.30):0;
  const spring=pouncing&&windup?load:0;
  const foreReach=extension*(airborne*.48+thrust*.12)-.29*catchWeight-.15*spring;
  const hindDrive=extension*(thrust*.57-airborne*.17)-spring*.29;
  const frontLoad=load*.16-release*.30+(downstroke?load*.54-release*.16:0)+foreReach;
  const rearLoad=load*.13-release*.07+hindDrive;
  pitch('b_LeftUpperArm',-fore-frontLoad);pitch('b_RightUpperArm',-fore+frontLoad);
  pitch('b_LeftLeg01',rear+rearLoad);pitch('b_RightLeg01',rear-rearLoad);
  const hock=spring*.48+airborne*.53-thrust*.65+catchWeight*.19;
  pitch('b_LeftLeg02',-Math.max(0,hindPass)+hock);pitch('b_RightLeg02',Math.max(0,-hindPass)-hock);
  pitch('b_RightForeArm',-Math.max(0,-pass)-.28*catchWeight+.09*airborne);
  pitch('b_LeftForeArm',Math.max(0,pass)+.20*catchWeight-.15*airborne);
  pitch('b_Spine03',0);
  pitch('b_Hip',0);
  pitch('b_Spine01',life*(breath+load*.13-release*.10-airborne*.08+catchWeight*.10));
  pitch('b_Neck',life*(.09+(fireball?-load*.23+release*.26:bite?-load*.16+release*.20:load*.26-release*.16)));
  pitch('b_Head',life*(.04+(fireball?-load*.28+release*.24:bite?-load*.19+release*.16:load*.11-release*.08)));
  pitch('b_Tail01',life*(.025+load*.11-release*.09));
  pitch('b_Tail02',life*(-.025+(reducedMotion?0:fore*.30)));
  const jaw=fireball?load*.17+release*.53:bite?load*.49+release*.06:load*.16+release*.11;
  pitch('b_Jaw',life*jaw);
  model.setPosition(0,groundOffset+(reducedMotion?0:airborne*extension*.24),0);
  model.setRotationFromEuler(0,0,0);
  if(pouncing){
   // The near and far forepaws arrive in order and keep their landing
   // alignment into the cross-step, rather than lifting as the cast advances.
   const settle=enemy.phase==='active'?airTime:motion?.beat==='handoff'?1:0;
   const left=frontPaws[1],right=frontPaws[0];
   if(left&&settle>.78)plantPaw(left,0,0,0,0,ease((settle-.78)/.18));
   if(right&&settle>.84)plantPaw(right,0,0,0,0,ease((settle-.84)/.16));
  }
  if(!motion||(!rightClaw&&!leftClaw))return;
  if(enteringClaw&&windupStep){
   const start=windupStep.start??0;
   const time=Math.max(0,Math.min(1,(elapsed-start)/Math.max(.01,stepEnd-start)));
   const advance=distance>.0001?windupStep.distance:0;
   const travelled=ease(time)*advance;
   // The real windup carries the holder forward. Each diagonal pair
   // compensates for that motion until its own footfall.
   model.setPosition(0,groundOffset-.064*Math.sin(Math.PI*time),0);
   for(let i=0;i<paws.length;i++){
    const paw=paws[i];if(!paw)continue;
    const early=i===1||i===2;
    const step=Math.max(0,Math.min(1,early?time/.64:(time-.30)/.70));
    const lift=advance*.24*Math.sin(Math.PI*step);
    plantPaw(paw,0,lift,advance*ease(step)-travelled,0,1);
   }
   return;
  }
  const prepare=stepEnd>0?(elapsed-stepEnd)/Math.max(.01,elapsed+enemy.phaseTime-stepEnd):motion.progress;
  const apex=rightClaw?.62:.47;
  if(windup&&prepare<apex){
   const brace=rightClaw?clawIdle:clawTransfer;
   clawPose(clawBlend(brace,clawOpen,ease(prepare/apex)),rightClaw);
  }else if(windup||enemy.phase==='active'){
   const transferTime=motion.stepIndex>0?Math.min(.055,motion.step.windup*.14):0;
   const wait=stepEnd||transferTime;
   const beforeRelease=Math.max(.001,(motion.step.windup-wait)*(1-apex));
   const active=motion.step.active;
   const sweepTime=windup?beforeRelease*(prepare-apex)/(1-apex):beforeRelease+active*motion.strike;
   const value=sampleClawSweep(sweepTime,beforeRelease,active);
   // The shoulders lead the head and tail. Ease their lag away before the
   // shared landing pose so the next paw carries the same weight forward.
   const sweepFraction=sweepTime/(beforeRelease+active);
   const lag=.034*Math.sin(Math.PI*sweepFraction);
   const trailingTurn=sampleClawSweep(sweepTime-lag,beforeRelease,active)(3);
   clawPose(value,rightClaw,0,trailingTurn);
  }else if(motion.beat==='handoff')clawPose(clawBlend(clawPlant,clawPlant,1),rightClaw);
  else{
   const back=ease(motion.progress/.48);
   clawPose(clawBlend(clawPlant,clawIdle,back),rightClaw,back);
  }
 };
}

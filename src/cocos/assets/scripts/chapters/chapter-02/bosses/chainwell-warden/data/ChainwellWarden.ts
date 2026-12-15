import type {EnemyCombatProfile} from '../../../../../combat/data/EnemyCombat';
import {SIDE_BOSS_ORDERS,sideBossById} from '../../../data/SideBosses';
import {add,BOSS_PHASE_THRESHOLDS,BOSS_START_INTERVALS,closeFollowUp,encounter,fan,lane,pressureImpact,pressureLines,pressureVolley,ring,setBossRangedAttack,setBossRangedPressure,step,useCloseCadence,stageBossCombo,useBossKit} from '../../../../../combat/data/BossEncounterRules';
import {createSideBossProfile} from '../../../../../combat/data/SideBossTemplate';
import {sideBossText} from '../../../locales/SideBossText';
import {CHAINWELL_ARCHER,CHAINWELL_MAGE} from './ChainwellTriad';

export function createChainwellWarden(template:EnemyCombatProfile){
 const orders=createSideBossProfile(SIDE_BOSS_ORDERS,template);
 orders.bossReleaseMaterial='spectralChain';
 orders.bossAppearance={flatAsset:'elite-06/chainwell-full',skeletalAsset:'raider-shield',
  flatMotion:{reach:.046,brace:.044,twist:.054}};
 orders.bossTactics={signatureGap:4.8,startIntervals:BOSS_START_INTERVALS.heavy,rangedDistance:4.1};
 orders.source.adapterTuning.push('Redcrest leads the Wardens on foot. Their separate lives pay out once, using the original quest and rematch identity.');
 // Keep the original move keys for saved casts. The shield receives the sword's follow-through.
 const sweep=step('first',.52,.40,13,fan(2.8,110),'sweep',{active:.20,bossFlatPose:'sword_cut',sweepArc:'clockwise'});
 const bash=step('second',.38,.32,11,fan(2.7,100),'sweep',{
  active:.18,bossFlatPose:'shield_return',bossFollowUp:closeFollowUp(3.1),extendOffscreenWindup:false,
 });
 add(orders,'three-blades','boss.ordersCombo',[sweep,bash,
  step('third',.56,.43,15,lane(6.4,1.55),'fault',{
   active:.32,bossFlatPose:'shield_cut',bossFollowUp:closeFollowUp(6.5,32),extendOffscreenWindup:false,
  }),
 ],2.8,.72,{cooldown:5.8});
 stageBossCombo(orders.attacks['three-blades']);
 add(orders,'offset-blades','boss.ordersBladePair',[
  step('bash',.48,.33,10,fan(2.65,100),'sweep',{active:.18,bossFlatPose:'shield_bash',
   bossWindupMove:{mode:'forward',distance:.76,stopDistance:1.45,start:.04,duration:.23}}),
  {...sweep,id:'riposte',windup:.38,lock:.30,bossFlatPose:'shield_cut',bossFollowUp:closeFollowUp(3.15),extendOffscreenWindup:false},
 ],3.65,.72,{cooldown:4.6,interruptible:true});
 useCloseCadence(orders.attacks['offset-blades'],0,1);
 useCloseCadence(orders.attacks['three-blades'],0,1);

 // The shield chain is a destructible command lock, distinct from the mage's ground spell.
 add(orders,'command-chain','boss.ordersSeal',[
  step('chain',1.02,.70,14,lane(8,1.55),'fault',{element:'arcane',active:.32,bossFlatPose:'sword_cut',
   attackableAnchor:{kind:'chainLock',placement:'casterFront',offsetMetres:1.5,hp:45,radius:.45,directHitsOnly:true,reward:false,expiresWithStep:true,interruptOwner:true,interruptSeconds:1.25},
  }),
  step('recall',.64,.54,14,{...ring(8,2.5),gapAngleDegrees:72,gapDirectionDegrees:180},'chains',{
   bossFollowUp:{maxRange:8.3,maxAngleDegrees:135},keepLockedAim:true,extendOffscreenWindup:false,
   element:'arcane',waveThicknessMetres:2.4,bossBrush:'chain',bossFlatPose:'shield_return',
  }),
 ],7.9,1.05,{cooldown:8.2,bossSignature:true});

 setBossRangedAttack(orders,orders.attacks['oath-cut']);
 orders.attacks['oath-cut'].maxRange=14;
 setBossRangedPressure(orders,'chainwell-enclosure','boss.chainwellEnclosure',
  {...pressureLines('chain-cast',14,1.45,[0],'arcane'),bossFlatPose:'sword_cut',baseDamage:12},
  {...pressureLines('chain-return',14,1.7,[0],'arcane'),bossFlatPose:'shield_return',baseDamage:12},
  {...pressureLines('chain-intercept',14,1.72,[0],'arcane'),bossFlatPose:'shield_cut',bossLeadSeconds:.90,baseDamage:14});
 orders.attacks['chainwell-enclosure'].minRange=4.1;
 add(orders,'last-stand','boss.heal',[
  step('heal',1.22,0,0,{kind:'none',origin:'caster'},'heal',{selfHealFraction:.08,bossFlatPose:'shield_bash'}),
 ],18,.62,{pose:'interact',interruptible:true});
 encounter(orders,23,1.08,'#d6b6ed',['offset-blades','three-blades','offset-blades'],
  ['three-blades','command-chain','offset-blades'],'command-chain');
 const {enemyId,point}=sideBossById(SIDE_BOSS_ORDERS)!;
 orders.bossEncounter!.sharedArena={id:enemyId,center:point};
 orders.bossEncounter!.finalPhase={threshold:BOSS_PHASE_THRESHOLDS[1],opener:'last-stand',cycle:['offset-blades','three-blades','command-chain']};
 useBossKit(orders,'chainwell-enclosure');
 return orders;
}

/** Both flanks spend two of the three shared attack slots, like the lead guard.
 * Each can relocate while a teammate acts. Only one can wind up at a time. */
export function installChainwellFlanks(profiles:Record<string,EnemyCombatProfile>){
 const {arenaRadius,sharedArena}=profiles[SIDE_BOSS_ORDERS].bossEncounter!;
 function flank(id:string,role:'archer'|'mage',range:number,cycle:string[]):EnemyCombatProfile{
  const archer=role==='archer';
  return profiles[id]={
   id,name:sideBossText(archer?'orders.archer':'orders.mage'),body:'machine',route:'profile',
   attackSlotCost:2,cycle,attacks:{},movement:{speed:archer?2.85:2.15,turnRate:7,preferredRange:range,awarenessRange:12,damagedAwarenessRange:30},
   bossAppearance:{flatAsset:'chainwell/'+role,flatFaceTarget:archer,skeletalAsset:archer?'raider-archer':'raider',flatMotion:{reach:.029,brace:.035,twist:.032}},
   bossEncounter:{arenaRadius,sharedArena,scale:1,accent:archer?'#8dd7aa':'#cc96f7',secondPhaseCycle:cycle},
   policy:{playerForcedDisplacement:0,hitReactionMovesEnemy:true,teleport:false,spawnReinforcements:false,idleBetweenMoves:.45,offscreenTellSeconds:.86},
   source:{...profiles[SIDE_BOSS_ORDERS].source,description:'Wardens of the Winch: '+role,adapterTuning:[]},
  };
 }
 const archer=flank(CHAINWELL_ARCHER,'archer',5.5,['flank-arrow','split-flight']);
 const arrows=pressureVolley('arrows',14,15,32,'physical','crossbow');
 add(archer,'flank-arrow','boss.ordersArrow',[{
  ...arrows,id:'shot',windup:1.05,lock:.49,baseDamage:10,bossFlatPose:'attack_bow',
  bossWindupMove:{mode:'side',distance:1.45,start:.04,duration:.42},
  projectile:{...arrows.projectile!,count:1,spreadDegrees:0},
 }],14,1.15,{cooldown:3.6,pose:'attack_bow',legacyKind:'shot',interruptible:true});
 add(archer,'split-flight','boss.ordersVolley',[{...arrows,baseDamage:8,windup:1.12,lock:.64,bossFlatPose:'attack_bow'}],
  14,1.35,{minRange:3.6,cooldown:5.2,pose:'attack_bow',legacyKind:'shot',interruptible:true});

 const mage=flank(CHAINWELL_MAGE,'mage',6.6,['crystal-seal','arcane-wave']);
 mage.bossReleaseMaterial='spectralChain';
 add(mage,'crystal-seal','boss.ordersSealField',[{
  ...pressureImpact('seal',1.65,'arcane'),baseDamage:11,windup:1.22,lock:.85,bossFlatPose:'spell',
  zone:{duration:2.2,tickInterval:.75,tickBaseDamage:4,maxTicks:2,maxActivePerOwner:1,element:'arcane',blocksMovement:false},
 }],14,1.28,{cooldown:5.6,pose:'spell',interruptible:true});
 add(mage,'arcane-wave','boss.ordersWave',[
  step('wave',1.18,.82,10,{...ring(10,2),gapDirectionDegrees:70,gapAngleDegrees:80},'chains',{
   element:'arcane',active:.80,waveThicknessMetres:1.6,bossBrush:'chain',bossFlatPose:'staff_slam',
  }),
 ],10,1.35,{cooldown:5.4,pose:'spell',interruptible:true});
}

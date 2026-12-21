// Drives the production quest controller from the Web test checkpoint data.
// Each case owns an in-memory journey and the authored terrain/navigation.
// It does not change an existing browser save or grant rewards during the run.
import {GameSession} from '../assets/scripts/core/GameSession';
import {Automation} from '../assets/scripts/automation/common/Automation';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {startCheckpoint} from '../assets/scripts/debug/common/QuickJourney';
import {CHECKPOINTS} from '../assets/scripts/shared/QuickData';
import {nextCampaignStage,nextCampaignStageAction,campaignStageKey,campaignStageDone,CAMPAIGN_STAGES} from '../assets/scripts/data/journey/CampaignStages';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import type {CombatFamily} from '../assets/scripts/progression/common/CombatLoadouts';

interface AuditCase {
 family:CombatFamily;
 checkpoint:string;
 ledger?:boolean;
 oathBattle?:boolean;
 reload?:boolean;
}

const throughRiver=process.argv.includes('--through-river');
const checkedStages=CAMPAIGN_STAGES.filter(stage=>stage.chapter===2||throughRiver&&stage.chapter===3);
const finishKey=campaignStageKey(throughRiver?'c3-return':'c2-contact');
const defaultCheckpoint='highland-front@11';
const dt=.05;

function actionKey(game:GameSession){
 const stage=nextCampaignStage(game.state);
 const action=stage&&nextCampaignStageAction(game.state,stage);
 if(!stage)return 'complete';
 return [stage.id,action?.taskId??action?.eventId??action?.bossId??action?.objectId??action?.flag].filter(Boolean).join(' ');
}

function audit(spec:AuditCase){
 const node=CHECKPOINTS.find(candidate=>candidate.id===spec.checkpoint);
 if(!node)throw new Error('Missing Web test checkpoint: '+spec.checkpoint);
 let area=AREAS[node.area],terrain=getTerrain(area);
 let navigation=new Navigation(area.width,area.depth,[...area.obstacles,...terrain.barriers],true);
 const selectArea=(id:string)=>{
  navigation.dispose();
  area=AREAS[id];terrain=getTerrain(area);
  navigation=new Navigation(area.width,area.depth,[...area.obstacles,...terrain.barriers],true);
 };
 const world:WorldQuery={
  move:(from,delta,radius)=>{
   const point={x:from.x,z:from.z};
   const steps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.15));
   for(let i=0;i<steps;i++){
    const x=point.x+delta.x/steps,z=point.z+delta.z/steps;
    if(!navigation.blockedAt(x,point.z,radius))point.x=x;
    if(!navigation.blockedAt(point.x,z,radius))point.z=z;
   }
   return point;
  },
  visible:(from,to)=>navigation.visible(from,to),
  height:point=>terrain.height(point),
  path:(from,to)=>navigation.path(from,to),
  recoverPosition:(point,radius)=>{
   if(!navigation.blocked(point,radius))return point;
   const height=terrain.height(point);
   for(let distance=.5;distance<=6;distance+=.5){
    for(let i=0;i<24;i++){
     const angle=i*Math.PI/12;
     const candidate={x:point.x+Math.cos(angle)*distance,z:point.z+Math.sin(angle)*distance};
     if(!navigation.blocked(candidate,radius)&&Math.abs(terrain.height(candidate)-height)<.6&&navigation.path(area.spawn,candidate).length)return candidate;
    }
   }
  }
 };
 let game=startCheckpoint(node,spec.family,world);
 let automation=new Automation();
 game.setMovementSpeed(5);
 game.journey.select('task');
 automation.setMode('quest');

 function enter(fastTravel=false){
  const position={x:game.state.player.x,z:game.state.player.z};
  selectArea(game.state.area);
  game.enter(area,position,fastTravel);
  if(fastTravel)game.completeFastTravel(true);
  game.campaign.queueArrival();
  automation.refreshArea();
 }
 function diagnostic(){
  const s=game.state,p=s.player;
  return {
   objective:actionKey(game),area:s.area,level:s.progression.level,time:Math.round(s.time),xp:s.progression.totalXp,
   hp:Math.round(p.hp),maxHp:p.maxHp,potions:p.healthPotions,position:{x:p.x,z:p.z},
   status:automation.status,pause:automation.pauseReason,dialogue:s.dialogue?.id,
   enemies:s.enemies.filter(enemy=>enemy.hp>0).map(enemy=>({id:enemy.id,hp:enemy.hp,distance:Math.round(Math.hypot(enemy.x-p.x,enemy.z-p.z))}))
  };
 }
 function fail(reason:string):never{
  console.error(JSON.stringify({case:spec,fail:reason,...diagnostic()}));
  throw new Error(reason);
 }

 try{
  enter();
  console.log(JSON.stringify({case:spec,start:diagnostic()}));
  let action=actionKey(game),lastProgress=game.state.time,lastReport=game.state.time;
  let ledgerSelected=false,battleSelected=false,reloads=0,lastLoadedStage=nextCampaignStage(game.state)?.id;
  let stepsWalked=0,transfers=0,waypoints=0,interactions=0;
  const frameLimit=1100000;
  let previousTime=-1,stalled=0,lastLevel=0,previousXp=0;
  for(let frame=0;frame<frameLimit;frame++){
   const s=game.state,p=s.progression;
   if(previousTime===s.time){
    if(++stalled>60)fail('Automation kept changing objectives or areas without advancing game time');
   }else{previousTime=s.time;stalled=0;}
   if(p.level!==lastLevel){
    lastLevel=p.level;
    console.log(JSON.stringify({family:spec.family,level:p.level,seconds:s.time,xp:p.totalXp}));
   }
   if(p.totalXp!==previousXp){previousXp=p.totalXp;lastProgress=s.time;}
   if(s.status==='dead')fail('Player died during automatic battle');
   if(s.receipts[finishKey]===true){
    if(!checkedStages.every(stage=>campaignStageDone(s,stage))||s.receipts['journey:boss:2']!==true||!s.flags.m4_contact)
     fail('Final handover is missing a chapter or boss receipt');
    if(throughRiver&&(s.receipts['journey:boss:3']!==true||nextCampaignStage(s)))fail('River story did not finish');
    if(spec.ledger&&s.receipts['chapter2:quarry-rescue:choice']!=='ledger')fail('Ledger branch was not selected');
    if(spec.oathBattle&&s.receipts['chapter2:oath-array:resolved']!=='battle')fail('Oath battle branch was not completed');
    const restored=GameSession.restore(game.snapshot(),world);
    if(restored.state.receipts[finishKey]!==true)fail('Final handover did not survive save validation');
    console.log(JSON.stringify({
     pass:true,case:spec,stages:checkedStages.length,branch:s.receipts['chapter2:quarry-rescue:choice'],oath:s.receipts['chapter2:oath-array:resolved'],
     nextStage:nextCampaignStage(s)?.id,level:s.progression.level,seconds:Math.round(s.time),
     interactions,transfers,waypoints,reloads,stepsWalked,hp:pct(s.player.hp,s.player.maxHp)
    }));
    return;
   }
   const current=actionKey(game);
   if(current!==action){
    action=current;lastProgress=s.time;
    console.log(JSON.stringify({family:spec.family,advance:action,area:s.area,level:s.progression.level,time:Math.round(s.time)}));
   }
   if(s.time-lastProgress>600)fail('No main-story or XP progress for 600 simulated seconds');
   if(s.time-lastReport>90){
    lastReport=s.time;
    console.log(JSON.stringify({family:spec.family,progress:diagnostic()}));
   }
   if(s.dialogue){
    const dialogue=s.dialogue,choice=automation.dialogueChoice(game);
    if(!choice)fail('A dialogue requires manual input');
    game.choose(choice);
    if(choice==='roll-open'&&typeof s.receipts[dialogue.id+':opened']!=='string')fail('Quest chest did not settle');
    continue;
   }
   if(s.dice.active)fail('A dice check requires manual input');
   if(automation.skipsCampaignScenes)for(const scene of game.campaign.pending())game.campaign.finish(scene.id);
   const stage=nextCampaignStage(s)?.id;
   if(spec.reload&&stage!==lastLoadedStage&&!s.action&&game.canApproachInteraction()){
    game=GameSession.restore(game.snapshot(),world);
    game.setMovementSpeed(5);
    automation=new Automation();automation.setMode('quest');
    enter();
    lastLoadedStage=stage;reloads++;
    continue;
   }
   // Deliberately select the other authored rescue route via its normal
   // navigation and interaction. All following decisions belong to automation.
   if(spec.ledger&&!ledgerSelected&&s.receipts['chapter2:quarry-rescue:survey']&&!s.receipts['chapter2:quarry-rescue:choice']){
    const object=AREAS.H04.objects.find(o=>o.eventId==='c2-quarry-ledger')!;
    automation.navigate({area:'H04',point:object,label:object.label,objectId:object.id,sideQuest:true},true);
    ledgerSelected=true;
   }
   if(spec.oathBattle&&!battleSelected&&stage==='c2-oath'&&!s.receipts['chapter2:oath-array:resolved']){
    const object=AREAS['U1-06'].objects.find(o=>o.eventId==='c2-oath-battle')!;
    automation.navigate({area:'U1-06',point:object,label:object.label,objectId:object.id,sideQuest:true},true);
    battleSelected=true;
   }
   const step=automation.update(game,world,AREAS,dt);
   if(!automation.active)fail(step.notice??'Automatic quest stopped before the final handover');
   if(step.waypoint){
    if(!game.fastTravel(AREAS[step.waypoint]))fail('Fast travel rejected');
    waypoints++;enter(true);continue;
   }
   if(step.travel){
    const events=game.travel(step.travel);
    if(!events.some(event=>event.type==='travel'))fail('Exit rejected: '+JSON.stringify(events));
    transfers++;enter();continue;
   }
   if(step.pickup)automation.observeLoot(game.pickupLoot(step.pickup));
   if(step.prepare)game.allocateAutomaticProgression();
   if(step.equip)game.equip(step.equip.item,step.equip.slot);
   if(step.interact){
    const object=area.objects.find(o=>o.id===step.interact);
    if(!object)fail('Automatic interaction target is missing');
    interactions++;
    game.interact(object);
   }
   if(!s.dialogue&&!s.dice.active){
    if(Math.hypot(step.input.x,step.input.z)>.05)stepsWalked++;
    automation.observeLoot(game.advance(dt,step.input));
   }
  }
  fail('Frame limit reached');
 }finally{
  navigation.dispose();
 }
}

function pct(hp:number,maxHp:number){return Math.round(100*hp/maxHp);}
const params=process.argv.slice(2),values=params.filter(option=>!option.startsWith('--'));
const cases:AuditCase[]=values.length?[
 {family:values[0] as CombatFamily,checkpoint:values[1]??defaultCheckpoint,ledger:params.includes('--ledger'),oathBattle:params.includes('--oath-battle'),reload:params.includes('--reload')}
]:[
 {family:'WAR',checkpoint:defaultCheckpoint},
 {family:'BOW',checkpoint:defaultCheckpoint},
 {family:'FIR',checkpoint:defaultCheckpoint},
 {family:'THU',checkpoint:defaultCheckpoint,ledger:true},
 {family:'BOW',checkpoint:'highland-hunt@14',reload:true,oathBattle:true}
];
for(const spec of cases)audit(spec);

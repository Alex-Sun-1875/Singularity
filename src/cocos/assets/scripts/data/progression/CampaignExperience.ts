import type {AreaDef,EnemySpawn} from '../../core/Contracts';
import {CAMPAIGN_CHAPTER_BUDGETS,RELEASED_CHAPTER_XP_SOURCES,reducedStoryExperience,HIGHLAND_BOSS_BONUS} from './CampaignProgression';
import {PLAYABLE_CHAPTERS,JOURNEY_TASKS,chapterForArea,playableArea} from '../journey/ChapterJourney';
import {EGG_DELIVERY} from '../chapters/chapter-01/EggRoad';
import {NAILOS_KEY} from '../chapters/chapter-02/MainBossStory';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../campaign/Campaign';
import {CAMPAIGN_EVENTS,type CampaignEventDef} from '../campaign/CampaignEvents';
import {CAMPAIGN_BATTLES,campaignFighter} from '../campaign/CampaignBattles';
import {GROWING_SCENES} from '../equipment/GrowingEquipment';
import {FIELD_DISCOVERIES} from '../campaign/FieldQuests';
import {RIDGE_FIXED_IDS,OATH_FIXED_IDS} from '../chapters/chapter-02/ChapterTwoEncounters';
import {peacefulBossTarget} from '../../campaign/common/PeacefulBosses';
import {LEGACY_ESCORT_XP,CAMPAIGN_STAGES,campaignStageBudget,campaignStageKey} from '../journey/CampaignStages';
import {pacingFightEnemies} from '../campaign/EarlyChapterContent';
import {campaignPatrolMembers,patrolMemberDefeated} from '../chapters/chapter-02/ChapterPatrols';
import {isExpeditionEvent,isExpeditionGuard} from '../chapters/chapter-02/ChapterExpeditions';
import {BORDER_FOREMAN,mainStoryBoss,mainStoryBossExperience,MAIN_STORY_BOSSES,MAIN_STORY_BOSS_PACKS} from '../chapters/MainStoryBosses';

export interface CampaignExperienceSource {
 source:string;amount:number;chapter:number;category:'main'|'exploration';pool:'main'|'exploration';
 area?:string;label:string;objectId?:string;eventId?:string;enemyId?:string;proofKey?:string;huntCycle?:number;weight:number;stageId?:string;experienceOnly?:true;
}
export type CampaignExperienceQuote=CampaignExperienceSource&{registered:true}|{source:string;amount:number;category:'other';registered:false;chapter?:undefined;pool?:undefined};
export interface CampaignSourceReachability {areas:Set<string>;flags:Set<string>;events:Set<string>;rounds:number;}
export interface CampaignExperienceExtra {source:string;chapter:number;area:string;label:string;amount:number;reason:string;}
type WeightedSource=Omit<CampaignExperienceSource,'amount'|'pool'>&{xpWeight?:number};
type Receipts=Record<string,string|number|boolean>;
const sources=new Map<string,CampaignExperienceSource>();
const totalXp=(rows:Iterable<CampaignExperienceSource>)=>Array.from(rows).reduce((n,entry)=>n+entry.amount,0);
let unallocatedExtra:CampaignExperienceExtra[]=[],blockedFutureDependencies:{source:string;area:string;missingAll:string[];missingAny:string[]}[]=[];
let installed=false;

/** Integer shares use physical workload, rather than the old five-task XP
 * spikes. Each stage owns one finite node pool and a completion payment. */
function distribute(entries:WeightedSource[],budget:number,registry=sources):void {
 const ordered=[...entries].sort((a,b)=>a.source.localeCompare(b.source)),weights=ordered.map(e=>e.xpWeight??e.weight),total=weights.reduce((n,weight)=>n+weight,0);
 if(!ordered.length||total<=0)return;
 const amounts=weights.map(weight=>Math.floor(budget*weight/total));
 let remaining=budget-amounts.reduce((n,amount)=>n+amount,0);
 const remainders=weights.map((weight,i)=>({i,remainder:budget*weight%total})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 for(const {i}of remainders)if(remaining>0){amounts[i]++;remaining--;}
 ordered.forEach((entry,i)=>registry.set(entry.source,{...entry,amount:amounts[i],pool:entry.category}));
}
function installMainSources():void {
 const bossSources=new Set(Object.values(MAIN_STORY_BOSSES).map(mainStoryBossExperience));
 let previousTarget=0,previousChapter=0;
 const owned=new Set<string>();
 for(const stage of CAMPAIGN_STAGES){
  if(stage.chapter===1&&!stage.experience)continue;
  const {target,completion}=campaignStageBudget(stage);
  const chapter=stage.chapter;
  if(previousChapter!==chapter){
   previousChapter=chapter;
   previousTarget=chapter===2?CAMPAIGN_CHAPTER_BUDGETS[0].experience.mainXp:0;
  }
  const budget=target-previousTarget,entries:WeightedSource[]=[];previousTarget=target;
  const add=(entry:Omit<WeightedSource,'chapter'|'category'|'stageId'>)=>{
   if(entries.some(value=>value.source===entry.source))return;
   if(owned.has(entry.source))throw new Error('Main XP source belongs to two stages: '+entry.source);
   owned.add(entry.source);entries.push({...entry,chapter,category:'main',stageId:stage.id});
  };
  const fixed=(source:string,weight=1,xpWeight=weight)=>{const [,area,...id]=source.split(':'),enemyId=id.join(':');add({source,area,enemyId,label:enemyId,proofKey:`kill:${area}:${enemyId}`,weight,xpWeight});};
  const fight=(eventId:string,area:string)=>{
   for(const enemy of pacingFightEnemies(eventId))add({source:`enemy:${area}:${enemy.id}`,area,enemyId:enemy.id,label:CAMPAIGN_ENEMY_TEMPLATES[enemy.templateId??'']?.name??enemy.id,proofKey:`kill:${area}:${enemy.id}`,weight:1,xpWeight:10,experienceOnly:true});
   for(const member of campaignPatrolMembers(eventId))add({source:member.source,area:member.area,enemyId:member.enemyId,label:member.enemyId,proofKey:member.proofKey,huntCycle:member.cycle,weight:1,xpWeight:8,experienceOnly:true});
  };
  const fixedFirstClear=RELEASED_CHAPTER_XP_SOURCES[chapter].fixedFirstClear;
  for(const action of stage.actions){
   if(action.expedition)continue;
   if(action.kind==='task'){
    const task=JOURNEY_TASKS.find(value=>value.id===action.taskId);if(!task)throw new Error('Missing main task: '+action.taskId);
    add({source:'journey:task:'+task.id,area:task.area,label:task.name,proofKey:'journey:task:'+task.id,weight:task.goal==='observe'?4:8});
    if(task.encounterId==='quarry-rescue')fight('c2-quarry-survey',task.area);
   }
   if(action.kind==='task')for(const source of fixedFirstClear){
    if(source.split(':')[1]===action.area&&!bossSources.has(source))fixed(source,1,stage.id==='c2-workshop'?4:1);
   }
   const boss=action.kind==='boss'&&(action.bossId===BORDER_FOREMAN.id?BORDER_FOREMAN:mainStoryBoss(action.bossId));
   if(boss)fixed(mainStoryBossExperience(boss),6);
   if(action.kind==='event'&&action.eventId){
    const event=CAMPAIGN_EVENTS[action.eventId];if(!event)throw new Error('Missing main event: '+action.eventId);
    const source=event.experienceEvent??'campaign:'+event.id;
    add({source,area:event.area,label:event.label,eventId:event.id,...(!event.experienceEvent?{proofKey:source}:{}),weight:4,...(action.field?{xpWeight:1,experienceOnly:true}:{})});
    for(const enemyId of event.defeatIds??[])fixed(`enemy:${event.area}:${enemyId}`);
    fight(event.id,event.area);
    // A boss victory can leave its guards alive. Those kills become mandatory
    // at the following clearEncounter action, which owns their XP instead.
    if(event.clearEncounter)for(const fixedSource of fixedFirstClear.filter(source=>source.split(':')[1]===event.area&&!bossSources.has(source)))if(!owned.has(fixedSource))fixed(fixedSource);
   }
  }
  const nodeBudget=budget-completion;
  if(budget<=0||nodeBudget<0||!entries.length&&nodeBudget!==0)throw new Error('Invalid main stage XP budget: '+stage.id);
  distribute(entries,nodeBudget);
  const source=campaignStageKey(stage.id);sources.set(source,{source,chapter,category:'main',pool:'main',area:stage.area,label:stage.name,proofKey:source,weight:1,amount:completion,experienceOnly:chapter===1?true:undefined,stageId:stage.id});
 }
 for(const entry of sources.values()){
  if(entry.chapter===2&&!entry.enemyId)entry.amount=reducedStoryExperience(entry.amount);
  entry.amount+=HIGHLAND_BOSS_BONUS[entry.source]??0;
 }
 for(const {id:chapter} of PLAYABLE_CHAPTERS){
  const actual=totalXp(Array.from(sources.values()).filter(e=>e.chapter===chapter&&e.category==='main'));
  if(actual!==CAMPAIGN_CHAPTER_BUDGETS[chapter-1].experience.mainXp)throw new Error('Invalid main XP for chapter '+chapter+': '+actual);
 }
}
installMainSources();

/** Static producer closure bounds source feasibility. It neither moves a hero
 * nor completes any event. Branch outcomes are a union of possible routes;
 * geometry, victory and actual content duration still require play evidence. */
export function campaignSourceReachability(areas:readonly AreaDef[],probabilistic=false):CampaignSourceReachability {
 const released=areas.filter(area=>playableArea(area.id)),byId=new Map(released.map(area=>[area.id,area]));
 const storySpawnGates=new Map(MAIN_STORY_BOSS_PACKS.flatMap(pack=>pack.enemies.map(enemy=>[enemy.id,pack.requires] as const)));
 const reached=new Set<string>(byId.has('S01-T1')?['S01-T1']:byId.has('S01')?['S01']:[]),flags=new Set<string>(),events=new Set<string>();
 let rounds=0,changed=true;
 const add=(values:readonly (string|undefined)[])=>{for(const value of values)if(value&&!flags.has(value)){flags.add(value);changed=true;}};
 while(changed&&rounds++<100){
  changed=false;
  for(const id of Array.from(reached)){
   const area=byId.get(id)!;add(['visited:'+id]);
   for(const exit of area.exits){
    if(!byId.has(exit.to)||(exit.storyGate||exit.requiredLevel===undefined)&&exit.requires&&!flags.has(exit.requires))continue;
    if(!reached.has(exit.to)){reached.add(exit.to);changed=true;}add([exit.unlock]);
   }
   for(const enemy of area.enemies){
    if(storySpawnGates.get(enemy.id)?.some(flag=>!flags.has(flag)))continue;
    if(enemy.bossId)add(['boss_defeated:'+enemy.bossId]);
   }
   for(const object of area.objects){
    const action=object.action;
    if(action==='inspect')add([object.evidence]);
    if(object.id===EGG_DELIVERY)add([NAILOS_KEY]);
    if(action==='checkpoint')add(['checkpoint:'+id]);
    if(action==='journey_task'&&object.eventId)add(['journey:task:'+object.eventId]);
    if(probabilistic&&action==='dice_check'&&object.check){add(['check:'+object.check+':passed','check:'+object.check+':failed']);if(object.check==='undercity-disarm')add(['trap_disabled','trap_handled']);}
    if(action!=='campaign_event')continue;
    const event=CAMPAIGN_EVENTS[object.eventId??''];
    if(!event||(event.requires??[]).some(flag=>!flags.has(flag))||event.requiresAny?.length&&!event.requiresAny.some(flag=>flags.has(flag)))continue;
    if(!events.has(event.id)){events.add(event.id);changed=true;}
    add([...(event.sets??[]),...(event.choices??[]).flatMap(choice=>choice.sets)]);
   }
   for(const battle of CAMPAIGN_BATTLES.filter(battle=>battle.area===id))add(['campaign:battle:'+battle.id+':complete']);
   if(id==='U1-06')add(['u106_array_stopped']);
   if(probabilistic){
    for(const scene of GROWING_SCENES.filter(scene=>scene.area===id))add([scene.flag]);
    for(const discovery of FIELD_DISCOVERIES.filter(discovery=>discovery.chapter===chapterForArea(id)))add([discovery.flag]);
   }
  }
 }
 if(rounds>=100)throw new Error('Campaign prerequisite closure did not converge');
 return {areas:reached,flags,events,rounds};
}
export const sourceReachability=campaignSourceReachability;
const meaningfulEvent=(event:CampaignEventDef)=>!event.experienceEvent&&!event.chapterTwoAction&&!!(event.experience||event.gold||event.iron||event.runes||event.cores||event.items?.length||event.choiceItems?.length||event.clearEncounter||event.sets?.some(flag=>!flag.startsWith('cosmetic_')));
const enemyBaseExperience=(enemy:EnemySpawn)=>{
 const template=CAMPAIGN_ENEMY_TEMPLATES[enemy.bossId??enemy.templateId??''];
 return template?.firstClearExperience??(20+8*((enemy.level??1)-1))*(enemy.bossId?(template?.mandatory?8:3):1);
};

/** Called once after all production scene installers. No WorldData import: the
 * registry sees real objects/spawns without creating a module dependency loop. */
export function installCampaignExperience(areas:Record<string,AreaDef>):void {
 for(const [key,entry]of Array.from(sources.entries()))if(entry.category==='exploration')sources.delete(key);
 unallocatedExtra=[];blockedFutureDependencies=[];
 const list=Object.values(areas),guaranteed=campaignSourceReachability(list),possible=campaignSourceReachability(list,true),entries:WeightedSource[]=[];
 const seen=new Set<string>(),add=(entry:WeightedSource)=>{if(!seen.has(entry.source)&&!sources.has(entry.source)){seen.add(entry.source);entries.push(entry);}};
 for(const area of list){
  if(!playableArea(area.id)||!possible.areas.has(area.id))continue;
  const chapter=chapterForArea(area.id);
  for(const object of area.objects){
   if(chapter===1&&(object.id.startsWith('egg-road-')||object.action==='campaign_event'))continue;
   if(['inspect','secret_pass','cache'].includes(object.action)){
    if(!guaranteed.areas.has(area.id))continue;
    // Keep optional town finds small and independent of the escort's pay.
    const borderWeight=area.id.startsWith('S01')?1:area.recommendedLevel??(area.id.startsWith('U1-')?6:4);
    const weight=chapter===1?borderWeight:object.action==='inspect'?40:80;
    add({source:`explore:${area.id}:${object.id}`,chapter,category:'exploration',area:area.id,label:object.label,objectId:object.id,
     proofKey:`interaction:${area.id}:${object.id}`,weight,experienceOnly:chapter===1?true:undefined});
   }else if(object.action==='campaign_event'){
    const event=CAMPAIGN_EVENTS[object.eventId??''];if(!event)continue;
    const source=event.experienceEvent??'campaign:'+event.id;
    if(!possible.events.has(event.id)){
     blockedFutureDependencies.push({source,area:area.id,missingAll:(event.requires??[]).filter(flag=>!possible.flags.has(flag)),missingAny:event.requiresAny?.length&&!event.requiresAny.some(flag=>possible.flags.has(flag))?[...event.requiresAny]:[]});continue;
    }
    if(event.experienceEvent||event.chapterTwoAction||/^c[12]-/.test(event.id))continue;
    if(!guaranteed.events.has(event.id)){
     if(event.experience)unallocatedExtra.push({source,chapter,area:area.id,label:event.label,amount:event.experience,reason:'probabilistic-discovery-prerequisite'});continue;
    }
    if(!isExpeditionEvent(event.id)&&meaningfulEvent(event))add({source,chapter:event.id==='u108-exit-check'?3:chapter,category:'exploration',area:area.id,label:event.label,objectId:object.id,eventId:event.id,proofKey:source,weight:Math.max(80,event.experience??(event.clearEncounter?180:100))});
   }
  }
  if(chapter===1)continue;
  for(const enemy of area.enemies){
   if(enemy.respawnSeconds||enemy.trainingDummy||enemy.trainingEnemy||isExpeditionGuard(enemy.id)||campaignFighter(enemy)?.deferExperience)continue;
   const source=`enemy:${area.id}:${enemy.id}`;if(sources.has(source))continue;
   const base=enemyBaseExperience(enemy),routeExclusive=(RIDGE_FIXED_IDS as readonly string[]).includes(enemy.id)||(OATH_FIXED_IDS as readonly string[]).includes(enemy.id)||Object.values(CAMPAIGN_EVENTS).some(event=>event.peacefulResolution&&peacefulBossTarget(event.id,area.id,enemy));
   if(routeExclusive){unallocatedExtra.push({source,chapter,area:area.id,label:CAMPAIGN_ENEMY_TEMPLATES[enemy.bossId??enemy.templateId??'']?.name??enemy.id,amount:base,reason:'combat-route-exclusive'});continue;}
   if(guaranteed.areas.has(area.id))add({source,chapter,category:'exploration',area:area.id,label:CAMPAIGN_ENEMY_TEMPLATES[enemy.bossId??enemy.templateId??'']?.name??enemy.id,enemyId:enemy.id,proofKey:`kill:${area.id}:${enemy.id}`,weight:base});
  }
 }
 for(const battle of CAMPAIGN_BATTLES){
  if(!guaranteed.areas.has(battle.area))continue;
  for(const wave of battle.waves)for(const reward of wave.experience){
   const source=`enemy:${battle.area}:${reward.id}`;
   if(sources.has(source))continue;
   if((OATH_FIXED_IDS as readonly string[]).includes(reward.id)){unallocatedExtra.push({source,chapter:chapterForArea(battle.area),area:battle.area,label:battle.title,amount:reward.amount,reason:'combat-route-exclusive'});continue;}
   add({source,chapter:chapterForArea(battle.area),category:'exploration',area:battle.area,label:battle.title,enemyId:reward.id,proofKey:`kill:${battle.area}:${reward.id}`,weight:reward.amount});
  }
 }
 for(const {id:chapter} of PLAYABLE_CHAPTERS)distribute(entries.filter(entry=>entry.chapter===chapter),CAMPAIGN_CHAPTER_BUDGETS[chapter-1].experience.uniqueExplorationXp);
 installed=true;
}

/** Unknown sources retain their explicitly supplied base reward. An unregistered
 * zero-XP/future event therefore never acquires a new award from this policy. */
export function campaignExperienceQuote(source:string,baseAmount=0):CampaignExperienceQuote {
 const entry=sources.get(source);
 return entry?{...entry,registered:true}:{source,amount:baseAmount,category:'other',registered:false};
}
export function campaignExperienceSources(chapter?:number):CampaignExperienceSource[]{return Array.from(sources.values()).filter(entry=>chapter===undefined||entry.chapter===chapter).map(entry=>({...entry}));}
export function campaignStageExperienceView(stageId:string){
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id===stageId);if(!stage)return null;
 const entries=campaignExperienceSources(stage.chapter).filter(entry=>entry.stageId===stageId),completion=entries.find(entry=>entry.source===campaignStageKey(stageId));
 const preceding=new Set(CAMPAIGN_STAGES.slice(0,CAMPAIGN_STAGES.indexOf(stage)+1).map(previous=>previous.id));
 const targetTotalXp=CAMPAIGN_CHAPTER_BUDGETS[stage.chapter-1].experience.entryTotalXp+totalXp(Array.from(sources.values()).filter(entry=>entry.chapter===stage.chapter&&entry.category==='main'&&entry.stageId&&preceding.has(entry.stageId)));
 return {stageId,chapter:stage.chapter,targetTotalXp,budgetXp:totalXp(entries),completionXp:completion?.amount??0,nodeXp:totalXp(entries.filter(entry=>entry!==completion)),sources:entries};
}
export function campaignExperienceView(chapter:number,xpReceipts:Record<string,number>={}){
 const budget=CAMPAIGN_CHAPTER_BUDGETS.find(entry=>entry.chapter===chapter);if(!budget)return null;
 const entries=campaignExperienceSources(chapter),main=entries.filter(entry=>entry.category==='main'),exploration=entries.filter(entry=>entry.category==='exploration');
 const earned=(rows:CampaignExperienceSource[])=>rows.reduce((n,entry)=>n+(xpReceipts[entry.source]??0),0),extras=unallocatedExtra.filter(entry=>entry.chapter===chapter);
 return {chapter,released:budget.released,installed,status:budget.released?'source-budget-not-duration-proof':'unallocated-future-content',pacing:budget.pacing,
  requiredXp:budget.experience.requiredXp,main:{targetXp:budget.experience.mainXp,availableXp:totalXp(main),earnedXp:earned(main),sourceCount:main.length},
  exploration:{typicalTargetXp:budget.experience.typicalExplorationXp,targetXp:budget.experience.uniqueExplorationXp,availableXp:totalXp(exploration),earnedXp:earned(exploration),sourceCount:exploration.length},
  freeCombat:{targetXp:budget.experience.freeCombatXp,requiredXp:0},unallocatedExtra:extras.map(entry=>({...entry})),unallocatedExtraMaximumXp:extras.reduce((n,entry)=>n+entry.amount,0),
  blockedFutureDependencies:blockedFutureDependencies.filter(entry=>chapterForArea(entry.area)===chapter).map(entry=>({...entry})),
  contentMinutesMeasured:false};
}
export function validateCampaignExperienceReceipts(xpReceipts:Record<string,number>,completionReceipts:Record<string,string|number|boolean>,proof?:(entry:CampaignExperienceSource)=>boolean,monsterMultiplier=1):void {
 for(const [source,earned] of Object.entries(xpReceipts)){
  const entry=sources.get(source);
  if(!entry){
   if(source.startsWith('explore:'))throw new Error('无效的探索经验来源');
   if(source.startsWith('patrol:'))throw new Error('无效的章节巡猎经验来源');
   continue;
  }
  const hasProof=!entry.proofKey||(entry.huntCycle?patrolMemberDefeated(completionReceipts,{proofKey:entry.proofKey,cycle:entry.huntCycle}):completionReceipts[entry.proofKey]===true);
  if(earned===LEGACY_ESCORT_XP&&source===campaignStageKey(EGG_DELIVERY)&&hasProof&&!completionReceipts[campaignStageKey('egg-road-birch')])continue;
  if(entry.chapter===1&&entry.category==='main'&&source.startsWith('enemy:')&&xpReceipts[campaignStageKey(EGG_DELIVERY)]===LEGACY_ESCORT_XP)throw new Error('旧护送首胜重复结算');
  const expected=entry.amount*(entry.source.startsWith('enemy:')?monsterMultiplier:1);
  if(expected<=0||earned!==expected||!hasProof||proof&&!proof(entry))throw new Error('无效的章节经验奖励凭证');
 }
 for(const entry of unallocatedExtra){
  const earned=xpReceipts[entry.source];if(earned===undefined)continue;
  const enemy=entry.source.startsWith('enemy:'),proofKey=enemy?'kill:'+entry.source.slice(6):entry.source;
  if(earned!==entry.amount*(enemy?monsterMultiplier:1)||completionReceipts[proofKey]!==true)throw new Error('无效的可选经验奖励凭证');
 }
}

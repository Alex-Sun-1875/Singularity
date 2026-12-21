import {STAGE_RECOMMENDED_LEVELS,PLAYER_MAX_LEVEL,cumulativeXp} from '../../data/progression/CampaignProgression';
import {EGG_DELIVERY,eggRoadTarget,escortSteps} from '../../data/chapters/chapter-01/EggRoad';
import type {AreaDef,Point,WorldQuery} from '../../core/Contracts';
import type {EnemyState,GameSession} from '../../core/GameSession';
import type {NavigationTarget} from '../../automation/common/Automation';
import {availableRoutes,enemyApproachPath,exitBlockage,routeBlockage,pathBlockage,type NavigationBlockage} from '../../automation/common/AutomationRoute';
import {chapterForArea,PLAYABLE_CHAPTERS,JOURNEY_TASKS,type JourneyTask} from '../../data/journey/ChapterJourney';
import {authoredWaypoint} from '../../navigation/common/FastTravel';
import {HUNTING_GROUNDS,HUNT_ENCOUNTERS,HUNT_RESPAWN_DISTANCE} from '../../data/world/MonsterEcology';
import {journeyText as tr} from '../locales';
import {chapterTwoEncounterView,chapterTwoEnemyRetired} from '../../chapters/chapter-02/common/ChapterTwoEncounters';
import {OATH_SEQUENCE} from '../../data/chapters/chapter-02/ChapterTwoEncounters';
import {CHAPTER_TWO_SIDE_QUEST_EVENTS,CHAPTER_TWO_SIDE_QUESTS} from '../../data/chapters/chapter-02/ChapterTwoSideQuests';
import {FIELD_QUEST_EVENTS,FIELD_QUESTS} from '../../data/campaign/FieldQuests';
import {campaignPrerequisiteTargets} from '../../campaign/common/CampaignNavigation';
import {campaignExperienceSources,type CampaignExperienceSource} from '../../data/progression/CampaignExperience';
import {campaignStageKey,CAMPAIGN_STAGES,nextCampaignStage,nextCampaignStageAction,campaignChapterReady,campaignStageDone} from '../../data/journey/CampaignStages';
import {CAMPAIGN_EVENTS} from '../../data/campaign/CampaignEvents';
import {earlyEnemyActive,pacingFightEnemies} from '../../data/campaign/EarlyChapterContent';
import {campaignPatrolMembers,remainingPatrol} from '../../data/chapters/chapter-02/ChapterPatrols';
import {peacefulBossRetired} from '../../campaign/common/PeacefulBosses';
import {sideBossById} from '../../data/chapters/chapter-02/SideBosses';
import {campaignBattle,countsForCampaignClear} from '../../data/campaign/CampaignBattles';
import {interactionApproachPath} from '../../navigation/common/InteractionApproach';
import {bossText} from '../../combat/locales/bosses';
import {chestById} from '../../data/treasure/TreasureCatalog';
import {chestSiteRevealed} from '../../treasure/common/TreasureRules';

export interface JourneyGuidance {
 destination:NavigationTarget;point:Point;bearing:Point;distance:number;hops:number;nextArea?:string;
 instruction:string;detail:string;safe:boolean;blocked:boolean;kind:'task'|'hunt'|'boss';
 progress?:string;reminder?:string;blockage?:NavigationBlockage;
 targetId?:string;targetType:'exit'|'object'|'enemy'|'position';
}
export interface JourneyGuidanceOptions {skip?:ReadonlySet<string>;allKnown?:boolean;finite?:boolean;automatic?:boolean}
export const journeyTargetKey=(target:NavigationTarget)=>target.stageId?'stage:'+target.stageId:target.taskId?'task:'+target.taskId:target.explorationSource?'source:'+target.explorationSource:target.objectId?'object:'+target.objectId:target.enemyId?'enemy:'+target.area+':'+target.enemyId:'area:'+target.area;
const sideQuests=()=>[...FIELD_QUESTS,...CHAPTER_TWO_SIDE_QUESTS];
const sideEvents=()=>[...FIELD_QUEST_EVENTS,...CHAPTER_TWO_SIDE_QUEST_EVENTS];
const areaKnown=(game:GameSession,id:string)=>game.state.area===id||!!game.state.flags['visited:'+id]||id==='S01'&&Object.keys(game.state.flags).some(flag=>flag.startsWith('visited:S01-')&&game.state.flags[flag]);
function sideKnown(game:GameSession,quest:ReturnType<typeof sideQuests>[number]){
 if(quest.chapter===2&&!game.state.progression.secondChapter)return false;
 if('hidden'in quest)return !!game.state.flags[quest.hidden];
 // Public quest-board entries are already known, even before visiting their
 // first NPC. Their real acceptance, route and action prerequisites still apply.
 return true;
}
function explorationKnown(game:GameSession,eventId:string|undefined,area:string){
 const quest=eventId&&sideQuests().find(quest=>quest.steps.some(id=>id===eventId));
 return quest?sideKnown(game,quest):areaKnown(game,area);
}
function explorationStillPossible(game:GameSession,eventId:string|undefined){
 const event=eventId?CAMPAIGN_EVENTS[eventId]:undefined;
 const required=(event as typeof event&{requiresReceipts?:Record<string,string|number|boolean>})?.requiresReceipts;
 return Object.entries(required??{}).every(([key,value])=>game.state.receipts[key]===undefined||game.state.receipts[key]===value);
}
function explorationDormantOrResolved(game:GameSession,areas:Record<string,AreaDef>,entry:CampaignExperienceSource){
 const s=game.state,area=entry.area?areas[entry.area]:undefined,object=entry.objectId?area?.objects.find(object=>object.id===entry.objectId):undefined;
 if(object?.evidence&&s.flags[object.evidence])return true;
 if(object?.action==='campaign_event'&&game.campaignEventAvailability(object.eventId??'',true).completed)return true;
 return !!entry.enemyId&&(!earlyEnemyActive(entry.enemyId,s.flags)||chapterTwoEnemyRetired(s,entry.enemyId)||peacefulBossRetired(s,entry.enemyId));
}
/** Completion uses authored task receipts, never XP remaining. Hidden quests
 * and unexplored sites do not become known by running the controller. */
export function journeyQueueStatus(game:GameSession,areas:Record<string,AreaDef>){
 const s=game.state,quests=sideQuests().filter(quest=>sideKnown(game,quest)&&quest.steps.every(id=>areas[CAMPAIGN_EVENTS[id]?.area]?.objects.some(o=>o.eventId===id)));
 const main=CAMPAIGN_STAGES.filter(stage=>campaignChapterReady(s,stage.chapter)&&!campaignStageDone(s,stage)).length;
 const bosses=PLAYABLE_CHAPTERS.filter(chapter=>chapter.boss&&campaignChapterReady(s,chapter.id)&&!s.receipts['journey:boss:'+chapter.id]).length;
 const side=quests.filter(quest=>quest.steps.some(id=>s.receipts['campaign:'+id]!==true)).length;
 const exploration=campaignExperienceSources().filter(entry=>entry.category==='exploration'&&entry.area&&areas[entry.area]&&s.progression.xpReceipts[entry.source]===undefined&&(!entry.proofKey||!s.receipts[entry.proofKey])&&explorationKnown(game,entry.eventId,entry.area)&&explorationStillPossible(game,entry.eventId)&&!explorationDormantOrResolved(game,areas,entry)&&!entry.eventId?.startsWith('chapter2-action:')&&!sideQuests().some(quest=>quest.steps.some(id=>id===entry.eventId))).length;
 return {remaining:main+side+exploration,main,bosses,side,exploration};
}
/** Completion conditions share the real task receipts and selected destination.
 * Keep this separate from route/reward prose so compact HUDs cannot hide it. */
function objectiveReminder(game:GameSession,areas:Record<string,AreaDef>,target:NavigationTarget,kind:JourneyGuidance['kind']){
 const s=game.state,local=target.area===s.area,task=JOURNEY_TASKS.find(task=>task.id===target.taskId);
 const hint=(progress:string,reminder:string)=>({progress,reminder});
 if(target.patrolEventId){
  const pending=remainingPatrol(target.patrolEventId,s.receipts),total=campaignPatrolMembers(target.patrolEventId).length;
  const waiting=local&&!s.enemies.some(enemy=>enemy.hp>0&&pending.some(member=>member.area===s.area&&member.enemyId===enemy.id));
  const count=total-pending.length;
  return hint(tr('tracker.kills',{count,total}),waiting?tr('tracker.waitHunt',{count,total}):tr('tracker.patrol',{area:areas[target.area].name}));
 }
 if(task?.goal==='hunt'){
  const count=game.journey.progress(task),total=task.kills??0;
  const waiting=local&&!s.enemies.some(enemy=>enemy.hp>0&&enemy.respawnSeconds);
  return hint(tr('tracker.kills',{count,total}),tr(count>=total?'tracker.settle':waiting?'tracker.waitHunt':'tracker.hunt',{count,total,area:areas[task.area].name}));
 }
 const view=task?.goal==='encounter'?chapterTwoEncounterView(s,task.encounterId??task.id):undefined;
 if(view?.resolved)return hint(tr('tracker.settling'),tr('tracker.settle'));
 if(view?.id==='oath-array'&&!view.combatStarted&&s.receipts['chapter2:oath-array:read']){
  const count=Number(s.receipts['chapter2:oath-array:progress']??0),total=OATH_SEQUENCE.length;
  return hint(tr('tracker.mechanismCount',{count,total}),tr('tracker.mechanism',{count,total,target:target.label}));
 }
 const object=target.objectId?areas[target.area]?.objects.find(object=>object.id===target.objectId):undefined;
 const stage=CAMPAIGN_STAGES.find(stage=>stage.id===target.stageId),action=stage&&nextCampaignStageAction(s,stage);
 const eventId=object?.action==='campaign_event'?object.eventId:action?.kind==='event'&&action.area===target.area?action.eventId:view?.id==='quarry-rescue'?'c2-quarry-survey':undefined,event=CAMPAIGN_EVENTS[eventId??''];
 const defeatIds=[...event?.defeatIds??[],...pacingFightEnemies(eventId??'').map(enemy=>enemy.id)];
 if(target.enemyId&&defeatIds.includes(target.enemyId)){
  const count=defeatIds.filter(id=>s.receipts[`kill:${target.area}:${id}`]===true).length;
  return hint(tr('tracker.kills',{count,total:defeatIds.length}),tr('tracker.prerequisite'));
 }
 if(task?.goal==='clear'||view?.combatStarted||event?.clearEncounter){
  if(!local)return hint(tr('tracker.clear'),tr('tracker.clearArea',{area:areas[target.area].name}));
  const fixed=s.enemies.filter(enemy=>countsForCampaignClear(enemy)&&!enemy.trainingEnemy&&!sideBossById(enemy.id)&&(task?.goal!=='clear'||!enemy.id.startsWith('early-'))),alive=fixed.filter(enemy=>enemy.hp>0).length;
  const battle=campaignBattle(s.area),pending=battle&&!s.flags[`campaign:battle:${battle.id}:complete`]?battle.waves.filter((_,i)=>!s.receipts[`campaign:wave:${battle.id}:${i}`]).flatMap(wave=>wave.enemies).filter(enemy=>!s.enemies.some(existing=>existing.id===enemy.id)).length:0;
  const count=alive+pending;
  if(!count)return hint(tr('tracker.settling'),tr('tracker.settle'));
  return hint(tr('tracker.remaining',{count}),tr(alive?'tracker.defenders':'tracker.reinforcements',{count}));
 }
 const defeat=target.label.startsWith(tr('action.defeat'))?target.label:tr('tracker.defeat',{target:target.label});
 if(kind==='boss')return hint(tr('tracker.boss'),defeat);
 if(kind==='hunt')return hint(tr('tracker.free'),tr('tracker.freeHunt'));
 if(target.enemyId)return hint(tr('action.defeat'),defeat);
 if(target.exitId)return hint(tr('tracker.travel'),tr('tracker.exit',{target:target.label}));
 if(task?.goal==='observe')return hint(tr('tracker.investigate'),tr('tracker.observe',{target:target.label}));
 if(object)return hint(tr('tracker.interact'),event?.objectiveHint??tr('tracker.object',{target:object.label}));
 return {};
}
/** Guidance for a deliberately selected destination, sharing normal route gates. */
export function navigationGuidance(game:GameSession,areas:Record<string,AreaDef>,world:WorldQuery|undefined,target:NavigationTarget):JourneyGuidance|null {
 const local=areas[game.state.area];if(!local||!areas[target.area])return null;
 if(target.entranceHint!==undefined&&local.id===target.area)return null;
 const route=availableRoutes(game,areas,target.area).get(target.area);
 const enemy=local.id===target.area&&(target.bossLife!==undefined||target.guildSiteId&&target.enemyId)?game.state.enemies.find(e=>e.id===target.enemyId&&e.hp>0):undefined;
 const point=route?.[0]??enemy??target.point;
 const object=!route?.length&&target.objectId?local.objects.find(object=>object.id===target.objectId):undefined;
 const path=route===undefined?[]:guidancePath(game,local,world,object??point),exit=!route?.length&&target.exitId?local.exits.find(exit=>exit.id===target.exitId):undefined;
 const gate=exit?exitBlockage(game,areas,local.id,exit):undefined,blocked=!path.length||!!gate;
 const blockage=route===undefined?routeBlockage(game,areas,target.area):gate??(!path.length?pathBlockage(target.label,!!target.enemyId):undefined);
 return {destination:target,point,bearing:path.find(q=>distance(q,game.state.player)>1.5)??point,
  distance:path.slice(1).reduce((n,q,i)=>n+distance(q,path[i]),0),hops:route?.length??0,nextArea:route?.[0]?.to,
  instruction:target.label,detail:route?.length?`下一站 ${areas[route[0].to].name} · ${route.length}次过图`:target.bossKey?bossText(target.objectId?'entrance':enemy?'approach':'waitDetail',{place:local.name}):target.objectId?'抵达后自动打开交互':'抵达目标位置',
  safe:!game.state.enemies.some(e=>e.hp>0),blocked,blockage,kind:target.bossKey?'boss':'task',...objectiveReminder(game,areas,target,target.bossKey?'boss':'task'),targetType:route?.length||target.exitId?'exit':target.objectId?'object':enemy?'enemy':'position',targetId:route?.[0]?.id??target.exitId??target.objectId??enemy?.id};
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// A scene's walk geometry is immutable. Unchanged endpoints can reuse the full
// route, including reachability, without repeating connector and collision work.
const guidancePaths=new WeakMap<GameSession,{world:WorldQuery;area:AreaDef;routes:Map<string,Point[]>}>();
export function resetJourneyGuidance(game:GameSession){guidancePaths.delete(game);}
function guidancePath(game:GameSession,area:AreaDef,world:WorldQuery|undefined,target:Point):Point[]{
 const p=game.state.player;if(!world?.path)return [p,target];
 let cache=guidancePaths.get(game);
 if(!cache||cache.world!==world||cache.area!==area){cache={world,area,routes:new Map()};guidancePaths.set(game,cache);}
 const id=(target as Point&{id?:string}).id;
 const enemy=game.state.enemies.find(e=>(e===target||!!id&&e.id===id)&&e.hp>0),object=id?area.objects.find(object=>object.id===id):undefined;
 const key=`${enemy?`${enemy.id}:${game.state.equipment.weapon}`:object?`object:${object.id}:${object.radius}`:'walk'}:${p.x},${p.z}>${target.x},${target.z}`,cached=cache.routes.get(key);
 if(cached!==undefined)return cached;
 const path=(enemy?enemyApproachPath(game,world,enemy):object?interactionApproachPath(world,p,object):world.path(p,target)).map(q=>({x:q.x,z:q.z}));
 if(cache.routes.size>=64)cache.routes.delete(cache.routes.keys().next().value!);
 cache.routes.set(key,path);return path;
}
// Only revisit an empty field if a whole pack can actually appear on
// arrival. An expired timer on one member does not make a pack ready.
function patrolReady(area:AreaDef,roster:readonly EnemyState[],now:number){
 const landing=authoredWaypoint(area)?.point??area.spawn;
 const slots=HUNT_ENCOUNTERS[area.id];
 const checked=new Set<string>();
 for(const enemy of roster){
  const pack=enemy.packId;
  if(!pack||enemy.hp>0||(enemy.respawnAt??Infinity)>now||checked.has(pack))continue;
  checked.add(pack);
  if(roster.every(other=>{
   if(other.packId!==pack||other.hp>0)return true;
   if((other.respawnAt??Infinity)>now)return false;
   const slot=slots.find(spawn=>spawn.id===other.id&&spawn.packId===pack);
   return slot&&distance(slot,landing)>=HUNT_RESPAWN_DISTANCE&&!roster.some(e=>e.hp>0&&distance(e,slot)<1.3);
  }))return true;
 }
 return false;
}
let surveySites:CampaignExperienceSource[]|undefined;
function patrolGuidance(game:GameSession,areas:Record<string,AreaDef>,world:WorldQuery|undefined,options:JourneyGuidanceOptions){
 const s=game.state,p=s.progression;
 if(!options.automatic&&s.opening.step!=='complete')return;
 const stage=nextCampaignStage(s),goal=stage?STAGE_RECOMMENDED_LEVELS[stage.id]:PLAYER_MAX_LEVEL;
 if(!goal||p.level>=goal||!game.huntingExperience().remaining)return;
 // Take a one-time public investigation along the way. Hidden chests,
 // story choices and optional opponents remain the player's decision.
 surveySites??=campaignExperienceSources().filter(e=>e.category==='exploration'&&e.source.startsWith('explore:'));
 for(const site of surveySites){
  if(site.area!==s.area||p.xpReceipts[site.source]||options.skip?.has('source:'+site.source)||options.skip?.has('object:'+site.objectId))continue;
  const object=areas[s.area].objects.find(o=>o.id===site.objectId&&o.action==='inspect');
  if(!object||!game.interactionVisible(object)||object.evidence&&s.flags[object.evidence]||game.interactionAvailability(object).completed)continue;
  const guide=navigationGuidance(game,areas,world,{area:s.area,point:object,label:site.label,objectId:object.id,explorationSource:site.source,journey:true});
  if(guide&&!guide.blocked)return guide;
 }
 // A patrol never waits for a respawn. Re-evaluate real remaining enemies
 // and reachable roads, including the way back to earlier hunting grounds.
 const routes=availableRoutes(game,areas);
 const fields=Object.entries(HUNTING_GROUNDS).flatMap(([id,ground])=>{
  if(!areas[id]||!routes.has(id)||!HUNT_ENCOUNTERS[id]?.length||ground.level>p.level)return [];
  const local=id===s.area,roster=local?s.enemies:s.encounters[id];
  if(roster&&!roster.some(e=>e.respawnSeconds&&e.hp>0)&&(local||!patrolReady(areas[id],roster,s.time)))return [];
  const score=(p.level-ground.level)*3+routes.get(id)!.length-(local?6:0);
  return [{id,live:local?s.enemies.filter(e=>e.respawnSeconds&&e.hp>0):undefined,score}];
 }).sort((a,b)=>a.score-b.score);
 for(const {id,live} of fields){
  const point=live?live.sort((a,b)=>distance(s.player,a)-distance(s.player,b)).find(e=>guidancePath(game,areas[id],world,e).length):HUNT_ENCOUNTERS[id][0];
  if(!point)continue;
  const label=tr('patrol.field',{level:goal,area:areas[id].name});
  const guide=navigationGuidance(game,areas,world,{area:id,point,label,journey:true});
  if(guide&&!guide.blocked)return {...guide,kind:'hunt' as const,progress:tr('patrol.remaining',{xp:cumulativeXp(goal)-p.totalXp}),reminder:tr('patrol.hint'),detail:tr('patrol.hint')};
 }
}
export function journeyGuidance(game:GameSession,areas:Record<string,AreaDef>,world?:WorldQuery,taskId?:string,preference=game.journey.tracking(),chapterId=chapterForArea(game.state.area),options:JourneyGuidanceOptions={}):JourneyGuidance|null {
 const s=game.state,p=s.player,local=areas[s.area];if(!local)return null;
 if(preference!=='hunt'&&(!taskId||options.automatic)){
  const patrol=patrolGuidance(game,areas,world,options);
  if(patrol)return patrol;
 }
 if(preference!=='hunt'&&(!taskId||escortSteps.some(step=>step.id===taskId))&&!s.receipts[campaignStageKey(EGG_DELIVERY)]){
  const target=eggRoadTarget(s,areas);
  if(!target?.enemyId)return target?navigationGuidance(game,areas,world,target):null;
  // Boss steps use the same combat/navigation logic as later chapters.
 }
 // Share one fresh regional search across all candidate hunting grounds.
 let routes:ReturnType<typeof availableRoutes>|undefined;
 const routeTo=(id:string)=>{if(id===s.area)return [];routes??=availableRoutes(game,areas);return routes.get(id)??null;};
 const nextStage=preference!=='hunt'?nextCampaignStage(s):undefined,stage=nextStage&&campaignChapterReady(s,nextStage.chapter)?nextStage:undefined;
 const mainChapter=options.automatic||!taskId&&preference!=='hunt'?stage?.chapter:undefined;
 const chapter=PLAYABLE_CHAPTERS.find(c=>c.id===(mainChapter??chapterId));if(!chapter)return null;
 const selected=JOURNEY_TASKS.find(t=>t.id===taskId&&(mainChapter===undefined||t.chapter===mainChapter)&&game.journey.currentTask(t.chapter)?.id===t.id);
 let task=selected??game.journey.currentTask(chapter.id),kind:JourneyGuidance['kind']='task';
 let target:NavigationTarget|undefined,instruction='',detail='';
 let missingPrerequisite:{target:NavigationTarget;blockage:NavigationBlockage}|undefined;
 const stageAction=stage&&nextCampaignStageAction(s,stage);
 if(stageAction?.kind==='task')task=JOURNEY_TASKS.find(candidate=>candidate.id===stageAction.taskId);
 else if(stage)task=undefined;
 const skipped=(candidate:NavigationTarget)=>!!options.skip&&(options.skip.has(journeyTargetKey(candidate))||!!candidate.objectId&&options.skip.has('object:'+candidate.objectId));
 // A blocked nearest enemy must not hide the rest of a reachable encounter.
 // Preserve the true blocked result when none of the living targets can be met.
 const reachableEnemy=(enemies:EnemyState[])=>enemies.find(e=>guidancePath(game,local,world,e).length)??enemies[0];
 const encounterTarget=(current:JourneyTask)=>{
  const view=chapterTwoEncounterView(s,current.encounterId??current.id),generic=areas[current.area]?.objects.find(o=>o.action==='journey_task'&&o.eventId===current.id);
  if(view?.resolved)return {target:{area:current.area,point:generic??areas[current.area].spawn,label:current.name,objectId:generic?.id} as NavigationTarget,detail:tr('growth.encounterResolved')};
  if(view&&'combatStarted'in view&&view.combatStarted===true){
   const enemies=s.area===current.area?s.enemies.filter(e=>e.hp>0&&!e.respawnSeconds&&!e.trainingEnemy).sort((a,b)=>distance(a,p)-distance(b,p)):[],enemy=reachableEnemy(enemies);
   return {target:{area:current.area,point:enemy??areas[current.area].spawn,label:current.name} as NavigationTarget,detail:tr(enemy?'growth.encounterBattle':'growth.encounterWave')};
  }
  const available=view?.routes.filter(route=>route.available)??[],interactions=available.filter(route=>route.method!=='battle'),choices=interactions.length?interactions:available;
  // Automatic tasks follow the first authored route and the inspected control
  // sequence. Explicit navigation retains the selected physical destination.
  const origin=s.area===current.area?p:areas[current.area].spawn;
  const defaultId=view?.id==='oath-array'?(s.receipts['chapter2:oath-array:read']?OATH_SEQUENCE[Number(s.receipts['chapter2:oath-array:progress']??0)]:'oath-read'):undefined;
  const defaultRoute=options.automatic?(defaultId?choices.find(route=>route.id===defaultId):choices[0]):undefined;
  const ranked=defaultRoute?[defaultRoute]:choices.slice().sort((a,b)=>distance(origin,a.point)-distance(origin,b.point));
  const route=ranked.find(candidate=>candidate.area!==s.area||guidancePath(game,local,world,candidate.point).length)??ranked[0]??view?.routes.find(candidate=>candidate.id==='quarry-survey'&&!candidate.completed);
  if(!route)return {target:{area:current.area,point:generic??areas[current.area].spawn,label:current.name} as NavigationTarget,detail:tr('growth.encounterUnavailable')};
  const prerequisite=campaignPrerequisiteTargets(game,areas,route.eventId).find(value=>!value.blocked);
  if(prerequisite)return {target:prerequisite.destination,detail:tr('tracker.prerequisite')};
  const object=areas[route.area]?.objects.find(o=>o.eventId===route.eventId&&o.action==='campaign_event');
  return {target:{area:route.area,point:object??route.point,label:route.label,objectId:object?.id} as NavigationTarget,detail:tr(current.encounterId==='oath-array'?'growth.mechanismRoute':'growth.encounter')};
 };
 const sideQuestTarget=()=>{
  const candidates=sideQuests().filter(quest=>(mainChapter===undefined||quest.chapter===mainChapter)&&sideKnown(game,quest)).flatMap(quest=>{
   const id=quest.steps.find(step=>s.receipts['campaign:'+step]!==true),event=sideEvents().find(def=>def.id===id);
   if(!event)return [];
   const object=areas[event.area]?.objects.find(o=>o.action==='campaign_event'&&o.eventId===event.id);
   if(!object||options.skip?.has('object:'+object.id))return [];
   let destination:NavigationTarget|undefined;
   if(game.campaignEventAvailability(event.id,true).available){
    const fixed=event.clearEncounter&&s.area===event.area?s.enemies.filter(enemy=>enemy.hp>0&&!enemy.respawnSeconds&&!enemy.trainingEnemy).sort((a,b)=>distance(p,a)-distance(p,b)):[];
    const enemy=reachableEnemy(fixed);
    destination=enemy?{area:event.area,point:enemy,label:event.label,enemyId:enemy.id,sideQuest:true}:{area:event.area,point:object,label:event.label,objectId:object.id,sideQuest:true};
   }else destination=campaignPrerequisiteTargets(game,areas,event.id).find(prerequisite=>!prerequisite.blocked)?.destination;
   if(!destination||skipped(destination))return [];
   const route=routeTo(destination.area);if(route===null)return [];
   const started=quest.steps.some(step=>s.receipts['campaign:'+step]===true);
   return [{quest,destination:{...destination,sideQuest:true},score:(started?0:10000)+route.length*1000+distance(destination.area===s.area?p:areas[destination.area].spawn,destination.point)}];
  }).sort((a,b)=>a.score-b.score||a.quest.id.localeCompare(b.quest.id));
  const next=candidates.find(candidate=>candidate.destination.area!==s.area||guidancePath(game,local,world,candidate.destination.point).length);
  if(!next)return false;
  task=undefined;target=next.destination;kind='task';instruction=next.quest.name;detail=tr('growth.sideQuest',{quest:next.quest.name});return true;
 };
 // Repeat combat is optional preparation. The authored one-time sources remain
 // available after the daily cap and must be used before seeking more prey.
 const exploration=()=>{
  const sourceChapter=mainChapter??(options.allKnown?undefined:chapter.id);
  const candidates=campaignExperienceSources(sourceChapter).filter(entry=>entry.category==='exploration'&&entry.area&&areas[entry.area]&&s.progression.xpReceipts[entry.source]===undefined&&(!entry.proofKey||!s.receipts[entry.proofKey])&&explorationKnown(game,entry.eventId,entry.area)&&explorationStillPossible(game,entry.eventId)&&!explorationDormantOrResolved(game,areas,entry)&&!options.skip?.has('source:'+entry.source)).flatMap(entry=>{
   const area=areas[entry.area!],route=routeTo(area.id);if(route===null)return [];
   const object=entry.objectId?area.objects.find(o=>o.id===entry.objectId):undefined;
   if(object){
    if(!['inspect','secret_pass','cache','campaign_event'].includes(object.action)||options.skip?.has('object:'+object.id))return [];
    if(object.action==='campaign_event'&&!game.campaignEventAvailability(object.eventId??'',true).available)return [];
    if(object.evidence&&s.flags[object.evidence])return [];
    if(area.id===s.area&&(!game.interactionVisible(object)||game.interactionAvailability(object).completed))return [];
   }
   const enemy=entry.enemyId?(area.id===s.area?s.enemies:s.encounters[area.id]??area.enemies).find(e=>e.id===entry.enemyId):undefined;
   if(!object&&(!enemy||enemy.hp<=0||enemy.respawnSeconds))return [];
   const point=object??enemy!,origin=area.id===s.area?p:area.spawn;
   return [{entry,object,point,score:route.length*1000+distance(origin,point)}];
  }).sort((a,b)=>a.score-b.score||a.entry.source.localeCompare(b.entry.source));
  const candidate=candidates.find(({entry,point})=>entry.area!==s.area||guidancePath(game,local,world,point).length);
  if(!candidate)return false;
  const {entry,object,point}=candidate;kind='task';task=undefined;
  const event=object?.action==='campaign_event'?CAMPAIGN_EVENTS[object.eventId??'']:undefined;
  const fixed=event?.clearEncounter&&entry.area===s.area?s.enemies.filter(enemy=>enemy.hp>0&&!enemy.respawnSeconds&&!enemy.trainingEnemy&&!sideBossById(enemy.id)).sort((a,b)=>distance(p,a)-distance(p,b)):[];
  const enemy=reachableEnemy(fixed);
  target=enemy?{area:entry.area!,point:enemy,label:entry.label,enemyId:enemy.id,explorationSource:entry.source}:{area:entry.area!,point,label:entry.label,objectId:object?.id,enemyId:!object?'id'in point?String(point.id):undefined:undefined,explorationSource:entry.source,sideQuest:object?.action==='campaign_event'};
  instruction=tr('growth.exploration',{target:entry.label});detail=tr('growth.explorationReward',{experience:entry.amount});return true;
 };
 const preparation=(requiredLevel?:number)=>{
  if(!exploration()&&game.huntingExperience().remaining>0&&(!options.finite||requiredLevel!==undefined&&s.progression.level<requiredLevel))hunting();
 };
 const hunting=(preferredArea?:string)=>{
  const grounds=Object.entries(HUNTING_GROUNDS).filter(([,def])=>def.level<=s.progression.level+1).map(([id,def])=>({id,def,route:routeTo(id)})).filter(v=>v.route!==null);
  grounds.sort((a,b)=>Math.abs(a.def.level-s.progression.level)-Math.abs(b.def.level-s.progression.level)||a.route!.length-b.route!.length);
  const ground=grounds.find(g=>g.id===preferredArea)??grounds[0];if(!ground)return;
  kind='hunt';
  const alive=ground.id===s.area?s.enemies.filter(e=>e.hp>0&&e.respawnSeconds).sort((a,b)=>distance(a,p)-distance(b,p)):[];
  const slots=HUNT_ENCOUNTERS[ground.id],point=reachableEnemy(alive)??slots?.[0]??areas[ground.id].spawn;
  target={area:ground.id,point,label:'Lv'+ground.def.level+' '+areas[ground.id].name+'狩猎'};
  instruction='狩猎 · '+areas[ground.id].name;
  detail=ground.id===s.area?`游荡怪 ${alive.length}只 · 击败后自动计数`:`Lv${ground.def.level}猎区 · 任务外也可成长`;
  if(ground.id===s.area&&!alive.length){
   const wait=Math.max(0,Math.ceil(Math.min(...s.enemies.filter(e=>e.respawnSeconds).map(e=>(e.respawnAt??s.time)-s.time))));
   const rest=[local.spawn,...local.exits].find(q=>slots.every(e=>distance(e,q)>21)&&(!world?.path||guidancePath(game,local,world,q).length));
   target.point=rest??local.spawn;instruction='猎区休整 · 等待补充';detail=wait>0?`${wait}秒后补充 · 离出生点20米`:'离出生点20米，让怪群重新出没';
  }
 };
 if(stage&&stageAction&&stageAction.kind!=='task'){
  const area=areas[stageAction.area];
  if(area){
   if(stageAction.kind==='event'){
    const event=CAMPAIGN_EVENTS[stageAction.eventId??''],object=area.objects.find(object=>object.action==='campaign_event'&&object.eventId===stageAction.eventId);
    const availability=game.campaignEventAvailability(stageAction.eventId??'',true);
    if(object&&!availability.available&&!availability.completed)missingPrerequisite={target:{area:area.id,point:object,label:stage.name,objectId:object.id,stageId:stage.id,sideQuest:true},blockage:{code:'prerequisite',summary:tr('block.actionPrerequisite'),reason:availability.reason,hint:tr('block.prerequisiteHint')}};
    if(event&&availability.available&&object){
     const fixed=event.clearEncounter&&s.area===area.id?s.enemies.filter(enemy=>enemy.hp>0&&countsForCampaignClear(enemy)&&!enemy.trainingEnemy&&!sideBossById(enemy.id)).sort((a,b)=>distance(p,a)-distance(p,b)):[];
     const enemy=reachableEnemy(fixed);
     target=enemy?{area:area.id,point:enemy,label:stage.name,enemyId:enemy.id}:{area:area.id,point:object,label:object.label,objectId:object.id,sideQuest:true};
    }else {
     target=campaignPrerequisiteTargets(game,areas,stageAction.eventId??'').find(prerequisite=>!prerequisite.blocked)?.destination;
     detail=availability.reason;
    }
   }else if(stageAction.kind==='treasure'){
    const object=area.objects.find(object=>object.id===stageAction.objectId);
    // The final clue reveals a main-story chest before the player reaches it.
    // Its interaction is only visible at close range, so use the saved clue
    // progress when planning the trip and check interaction access on arrival.
    const chest=object?.action==='treasure_chest'?chestById(object.eventId??''):undefined;
    if(object&&(chest?chestSiteRevealed(s,chest):game.interactionVisible(object)))target={area:area.id,point:object,label:object.label,objectId:object.id,explorationSource:stageAction.treasureReceipt};
   }else if(stageAction.kind==='action'){
    const object=area.objects.find(object=>object.action===stageAction.action||stageAction.action==='recover'&&object.action==='rescue_cart');
    if(object){
     const enemies=s.area===area.id&&!game.interactionAvailability(object).available?s.enemies.filter(enemy=>enemy.hp>0&&!enemy.respawnSeconds&&!enemy.trainingEnemy).sort((a,b)=>distance(p,a)-distance(p,b)):[];
     const enemy=reachableEnemy(enemies);
     target=enemy?{area:area.id,point:enemy,label:stage.name,enemyId:enemy.id}:{area:area.id,point:object,label:object.label,objectId:object.id,sideQuest:true};
    }
   }else if(stageAction.kind==='exit'){
    const exit=area.exits.find(exit=>!game.exitRequirement(exit));
    if(exit)target={area:area.id,point:exit,label:exit.label,exitId:exit.id};
   }else if(stageAction.kind==='boss'){
    const enemy=(s.area===area.id?s.enemies:area.enemies).find(enemy=>enemy.bossId===stageAction.bossId);
    if(enemy){kind='boss';target={area:area.id,point:enemy,label:stage.name,enemyId:enemy.id};}
   }
   if(target){target.stageId=stage.id;instruction=target.label;detail||=stage.story;}
  }
 }
 const nextChapter=PLAYABLE_CHAPTERS.find(c=>c.id===chapter.id+1&&campaignChapterReady(s,c.id)&&(!s.receipts[`journey:boss:${c.id}`]||game.journey.currentTask(c.id)));
 if(target){/* The current stage already supplied its real action. */}
 else if(stage&&stageAction?.kind!=='task'){
  // A missing stage prerequisite is not permission to run later story stages.
  sideQuestTarget()||exploration();
 }
 else if(!selected&&preference==='hunt')hunting();
 else if(task){
  const object=areas[task.area]?.objects.find(o=>o.action==='journey_task'&&o.eventId===task!.id);
  target={area:task.area,point:object??areas[task.area].spawn,label:task.name,objectId:task.goal==='observe'?object?.id:undefined};instruction=task.name;
  if(task.goal==='encounter'){const encounter=encounterTarget(task);target=encounter.target;detail=encounter.detail;}
  else if(s.area===task.area){
   if(task.goal==='observe')detail='靠近金色标记 · 交互观察';
   else if(game.journey.ready(task))detail='目标达成 · 奖励自动结算';
   else {
    const enemies=s.enemies.filter(e=>e.hp>0&&(task!.goal==='hunt'?!!e.respawnSeconds:countsForCampaignClear(e))).sort((a,b)=>distance(a,p)-distance(b,p));
    if(enemies.length)target.point=reachableEnemy(enemies);
    detail=task.goal==='hunt'?`游荡怪 ${game.journey.progress(task)}/${task.kills} · 击败后自动计数`:`固定守军 ${enemies.length} · 清完自动结算`;
    if(task.goal==='hunt'&&!enemies.length){hunting(task.area);instruction=task.name;detail=`狩猎 ${game.journey.progress(task)}/${task.kills} · 离出生点20米等待补充`;}
   }
  }else detail='前往'+areas[task.area].name;
 }else if(chapter.boss&&!s.receipts[`journey:boss:${chapter.id}`]){
  {kind='boss';const boss=s.area===chapter.arena?s.enemies.find(e=>e.hp>0&&e.bossId===chapter.boss):undefined;
   target={area:chapter.arena,point:boss??areas[chapter.arena].enemies.find(e=>e.bossId===chapter.boss)??areas[chapter.arena].spawn,label:chapter.bossName};instruction='挑战'+chapter.bossName;detail=s.progression.level<chapter.endLevel?tr('growth.boss',{level:chapter.endLevel,current:s.progression.level}):'共同关底 · 胜利即可通关';}
 }else if(nextChapter){
  task=game.journey.currentTask(nextChapter.id);const area=areas[task?.area??nextChapter.arena],object=task&&area?.objects.find(o=>o.eventId===task!.id);
  if(area){target={area:area.id,point:object??area.spawn,label:task?.name??nextChapter.bossName,objectId:task?.goal==='observe'?object?.id:undefined};instruction=nextChapter.name+' · '+target.label;detail=tr('growth.continueMain');}
  if(task?.goal==='encounter'&&area){const encounter=encounterTarget(task);target=encounter.target;detail=encounter.detail;}
 }else if(chapter.id===1){if(s.progression.level<11)preparation(11);else sideQuestTarget();}
 else sideQuestTarget();
 if(target&&stage&&stageAction?.kind==='task'&&task?.id===stageAction.taskId&&!target.sideQuest&&!target.explorationSource){target.stageId=stage.id;instruction=stage.name;}
 if(target&&skipped(target)){target=undefined;task=undefined;}
 if(preference!=='hunt'&&target&&routeTo(target.area)===null){
  const blockedTarget=target;target=undefined;
  if(routeBlockage(game,areas,blockedTarget.area)?.code==='level'){
   // Use one-time rewards first. If the remaining barrier is a required level,
   // ordinary hunting can bridge that gap while the shared XP allowance lasts.
   if(!exploration()&&!sideQuestTarget()&&game.huntingExperience().remaining>0)hunting();
  }else preparation();
  target??=blockedTarget;
 }
 if(preference!=='hunt'&&!target)sideQuestTarget()||exploration();
 if(!target&&missingPrerequisite&&!skipped(missingPrerequisite.target)){target=missingPrerequisite.target;instruction=target.label;detail=missingPrerequisite.blockage.reason;}
 if(!target)return null;
 target.journey=true;
 if(stage&&stageAction?.kind==='task'&&task?.id===stageAction.taskId&&!target.sideQuest&&!target.explorationSource){target.stageId=stage.id;instruction=stage.name;}
 if(task&&!target.explorationSource&&(selected||preference!=='hunt')&&(kind==='task'||task.goal==='hunt'&&target.area===task.area))target.taskId=task.id;
 if(target.patrolEventId&&target.area===s.area){
  const pending=new Set(remainingPatrol(target.patrolEventId,s.receipts).filter(member=>member.area===s.area).map(member=>member.enemyId));
  const enemies=s.enemies.filter(enemy=>enemy.hp>0&&pending.has(enemy.id)).sort((a,b)=>distance(a,p)-distance(b,p));
  target.point=reachableEnemy(enemies)??p;
 }
 const route=routeTo(target.area),point=route?.[0]??target.point;
 const targetExitId=target.exitId;
 const path=route===null?[]:guidancePath(game,local,world,point),exit=!route?.length&&targetExitId?local.exits.find(exit=>exit.id===targetExitId):undefined;
 const gate=exit?exitBlockage(game,areas,local.id,exit):undefined,prerequisite=target===missingPrerequisite?.target?missingPrerequisite.blockage:undefined,blocked=route===null||!path.length||!!gate||!!prerequisite;
 const bearing=path.find(q=>distance(q,p)>1.5)??point;
 if(route?.length)detail=`下一站 ${areas[route[0].to].name} · ${route.length}次过图`;
 if(task&&target.taskId){const reward=game.journey.rewardView(task);detail+=' · '+tr('growth.taskReward',{experience:reward.experience,level:reward.afterLevel});}
 const targetId=(point as Point&{id?:string}).id,targetType:JourneyGuidance['targetType']=route?.length?'exit':targetId&&s.enemies.some(e=>e.id===targetId)?'enemy':targetId&&local.objects.some(o=>o.id===targetId)?'object':'position';
 const blockage=route===null?routeBlockage(game,areas,target.area):gate??prerequisite??(!path.length?pathBlockage(target.label,targetType==='enemy'):undefined);
 const metres=path.slice(1).reduce((n,q,i)=>n+distance(q,path[i]),0)+(targetType==='enemy'&&path.length?distance(path[path.length-1],point):0);
 return {destination:target,point,bearing,distance:metres,hops:route?.length??0,nextArea:route?.[0]?.to,instruction,detail,...objectiveReminder(game,areas,target,kind),safe:!local.enemies.length,blocked,blockage,kind,targetId,targetType};
}

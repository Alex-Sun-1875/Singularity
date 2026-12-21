import {CAMPAIGN_ENEMY_TEMPLATES} from '../../data/campaign/Campaign';
import {peacefulBossRetired} from '../../campaign/common/PeacefulBosses';
import {chapterTwoBattleStopped} from '../../chapters/chapter-02/common/ChapterTwoEncounters';
import {escortSteps,ESCORT_PAY,EGG_ORDER,EGG_DELIVERY} from '../../data/chapters/chapter-01/EggRoad';
import {specialTreasureQuests,treasureJournal} from '../../treasure/common/TreasureJournal';
import {legacyEscortComplete,CAMPAIGN_STAGES,campaignStageDone,campaignStageActions,campaignStageActionDone,campaignStageExperience,campaignChapterReady,campaignStageKey,nextCampaignStage,type CampaignStage} from '../../data/journey/CampaignStages';
import {creditedXp,remainingPlayerXp} from '../../progression/common/Progression';
import {GUILD,guildDestination,guildName,guildGoal,contractDestination} from './MercenaryContracts';
import {isGuildJob,GUILD_POSTINGS} from '../../data/automation/GuildPostings';
import {guildSteps} from '../locales/MercenaryText';
import {bountyCategory,bountyReady,bountyWanted} from '../../automation/common/Bounty';
import {mercenaryText as merc} from '../locales/MercenaryText';
import {highlandErrandText} from '../../chapters/chapter-02/locales/HighlandErrandText';
import type {AreaDef,Point} from '../../core/Contracts';
import type {GameSession} from '../../core/GameSession';
import {AREAS} from '../../data/world/WorldData';
import {JOURNEY_CHAPTERS,JOURNEY_TASKS,chapterForArea,journeyBossKey,journeyChapterDisplay,playableArea,type JourneyTask} from '../../data/journey/ChapterJourney';
import {FIELD_QUESTS} from '../../data/campaign/FieldQuests';
import {CLOCK_QUEST,GROWING_QUESTS} from '../../data/equipment/GrowingEquipment';
import {CHAPTER_TWO_SIDE_QUESTS,CHAPTER_TWO_SIDE_QUEST_EVENTS,chapterTwoSideQuestOutcome,chapterTwoSideQuestResponse} from '../../data/chapters/chapter-02/ChapterTwoSideQuests';
import {CAMPAIGN_EVENTS,type CampaignEventDef} from '../../data/campaign/CampaignEvents';
import {chapterTwoEncounterView,type ChapterTwoEncounterView} from '../../chapters/chapter-02/common/ChapterTwoEncounters';
import {campaignPrerequisiteTargets} from '../../campaign/common/CampaignNavigation';
import {availableRoutes} from '../../automation/common/AutomationRoute';
import {INN,authoredWaypoint,waypointUnlocked} from '../../navigation/common/FastTravel';
import {CAMPAIGN_SCENES} from '../../data/cinematics/CampaignScenes';
import {cinematicText} from '../../cinematics/locales';
import {adventureJournalText as text} from '../locales/AdventureJournalText';
import {pacingText,pacingRewardText,pacingQuestRewardText} from '../locales/PacingText';
import {questRewardView} from './QuestRewardView';

export type JournalEntryKind='mercenary'|'chapter'|'main'|'side'|'area'|'replay'|'treasure';
export type JournalStatus='active'|'available'|'completed'|'locked'|'upcoming';
export interface JournalSection {id:string;title:string;text:string}
export interface JournalUpdate {id:string;title:string;text:string;status:'completed'|'current'|'locked';choice?:string;targetIds:string[]}
export interface JournalAction {id:string;label:string;action:string;disabled?:boolean;reason?:string;primary?:boolean}
export interface JournalTarget {id:string;entryId:string;area:string;point?:Point;label:string;objectId?:string;eventId?:string;kind:JournalEntryKind;status:JournalStatus;known:boolean;current?:boolean;regionOnly?:true}
export interface JournalEntry {
 id:string;kind:JournalEntryKind;chapter:number;title:string;status:JournalStatus;statusText:string;summary:string;
 sections:JournalSection[];updates:JournalUpdate[];targets:JournalTarget[];actions:JournalAction[];
 parentId?:string;waypoint?:boolean;
 commission?:{art:string;category:string;place:string;goal:string;amount?:string;payment?:string;bountyRewards?:{box:string;drill:string;gold:string}};
 artifactSearch?:{area:string;hint:string;found:number;total:number};
}
type Context={game:GameSession;known:Set<string>;routes:ReturnType<typeof availableRoutes>};
const SIDE_QUESTS=[...FIELD_QUESTS,...CHAPTER_TWO_SIDE_QUESTS,CLOCK_QUEST];
const SIDE_EVENTS=[...GROWING_QUESTS,...CHAPTER_TWO_SIDE_QUEST_EVENTS];
const section=(id:string,key:Parameters<typeof text>[0],body:string):JournalSection=>({id,title:text(key),text:body});
const statusText=(status:JournalStatus)=>text(`status.${status}`);
const point=(value:Point):Point=>({x:value.x,z:value.z});
const liveChapter=(id:number)=>JOURNEY_CHAPTERS.some(chapter=>chapter.id===id&&chapter.available);
const chapterUnlocked=(game:GameSession,id:number)=>liveChapter(id)&&campaignChapterReady(game.state,id);
const areaKnown=(context:Context,id:string)=>context.known.has(id);

// A discovery may outlive its map content. Only advertise quests with a real journal destination.
function sideQuestAvailable(quest:typeof SIDE_QUESTS[number]){
 return liveChapter(quest.chapter)&&quest.steps.every(id=>{
  const event=SIDE_EVENTS.find(event=>event.id===id);
  return !!event&&playableArea(event.area)&&AREAS[event.area]?.objects.some(o=>o.eventId===id);
 });
}

export interface SpecialQuestNotice {id:string;title:string;artifact:boolean}
export function specialQuestNotices(game:GameSession):SpecialQuestNotice[]{
 const s=game.state,notices:SpecialQuestNotice[]=specialTreasureQuests(s);
 const forge=game.highlandErrands.patrol.forgeView();
 if(forge&&!forge.done)notices.unshift({id:'side:highland-patrol-forge',title:highlandErrandText('patrolArtifact'),artifact:true});
 for(const quest of SIDE_QUESTS){
  if('hidden'in quest&&s.flags[quest.hidden]&&sideQuestAvailable(quest)&&quest.steps.some(id=>s.receipts['campaign:'+id]!==true)){
   notices.push({id:'side:'+quest.id,title:quest.name,artifact:false});
  }
 }
 return notices.sort((a,b)=>Number(b.artifact)-Number(a.artifact));
}

function context(game:GameSession):Context {
 const known=new Set<string>([game.state.area]);
 for(const [flag,value]of Object.entries(game.state.flags))if(value&&flag.startsWith('visited:'))known.add(flag.slice(8));
 for(const id of Array.from(known))if(/^S\d\d-/.test(id))known.add(id.slice(0,3));
 return {game,known,routes:availableRoutes(game,AREAS)};
}
function entry(id:string,kind:JournalEntryKind,chapter:number,title:string,status:JournalStatus,summary:string):JournalEntry {
 return {id,kind,chapter,title,status,statusText:statusText(status),summary,sections:[],updates:[],targets:[],actions:[],...(kind!=='chapter'?{parentId:`chapter:${chapter}`}:{})};
}
function target(context:Context,owner:JournalEntry,id:string,area:string,label:string,at?:Point,extra:Pick<JournalTarget,'objectId'|'eventId'>={}):JournalTarget|null {
 if(!AREAS[area]||!playableArea(area)||!liveChapter(chapterForArea(area)))return null;
 const known=areaKnown(context,area);
 return {id,entryId:owner.id,area,label,kind:owner.kind,status:owner.status,known,...(known&&at?{point:point(at)}:{}),...extra};
}
function eventTarget(context:Context,owner:JournalEntry,event:CampaignEventDef,suffix=event.id):JournalTarget|null {
 const area=AREAS[event.area],object=area?.objects.find(object=>object.action==='campaign_event'&&object.eventId===event.id);
 return target(context,owner,`${owner.id}:${suffix}`,event.area,event.label,object??event.at??area?.spawn,{objectId:object?.id,eventId:event.id});
}
function addTarget(owner:JournalEntry,value:JournalTarget|null):void {if(value&&!owner.targets.some(item=>item.id===value.id))owner.targets.push(value);}
function mapAction(owner:JournalEntry):void {if(owner.targets.length)owner.actions.push({id:`${owner.id}:map`,label:text('action.map'),action:'journal:mode:map'});}
function addPrerequisites(context:Context,owner:JournalEntry,eventId:string):void {
 for(const prerequisite of campaignPrerequisiteTargets(context.game,AREAS,eventId)){
  const destination=prerequisite.destination,id=`${owner.id}:prerequisite:${eventId}:${prerequisite.id}`;
  addTarget(owner,target(context,owner,id,destination.area,destination.label,destination.point,{objectId:destination.objectId}));
  if(!owner.actions.some(action=>action.id===id))owner.actions.push({id,label:text('action.prerequisite',{name:destination.label}),action:`campaign-prerequisite-go:${eventId}:${prerequisite.id}`,disabled:prerequisite.blocked,reason:prerequisite.blocked?text('gate.route'):'',primary:!prerequisite.blocked});
 }
}
function taskGoal(context:Context,task:JourneyTask):string {
 return task.goal==='hunt'?text('goal.hunt',{done:context.game.journey.progress(task),total:task.kills??0}):text(`goal.${task.goal}`);
}
/** Encounter route availability also closes unused alternatives. Only physical
 * receipts identify actions that actually happened, so closed != completed. */
function routeRecorded(context:Context,view:ChapterTwoEncounterView,id:string):boolean {
 const r=context.game.state.receipts,prefix=`chapter2:${view.id}:`;
 if(id==='quarry-survey')return r[prefix+'survey']===true;
 if(id==='quarry-witness'||id==='quarry-ledger')return r[prefix+'choice']===id.slice(7);
 if(id==='ridge-parley')return view.method==='parley';
 if(id==='ridge-alarm')return r[prefix+'alarm']===true;
 if(id==='ridge-battle'||id==='oath-battle')return view.method==='battle';
 if(id==='oath-read')return r[prefix+'read']===true;
 const ordinal=['oath-north','oath-west','oath-east'].indexOf(id);
 return ordinal>=0&&Number(r[prefix+'progress']??0)>ordinal;
}
function mainEntry(context:Context,task:JourneyTask):JournalEntry {
 const game=context.game,done=game.journey.taskDone(task),current=game.journey.currentTask(task.chapter)?.id===task.id,unlocked=chapterUnlocked(game,task.chapter);
 const status:JournalStatus=done?'completed':!unlocked||!current?'locked':'active';
 const result=entry(`main:${task.id}`,'main',task.chapter,task.name,status,task.story),area=AREAS[task.area];
 const object=area?.objects.find(object=>object.action==='journey_task'&&object.eventId===task.id),view=chapterTwoEncounterView(game.state,task.encounterId??task.id);
 const base=target(context,result,result.id+':site',task.area,task.name,object??area?.spawn,{objectId:object?.id});
 result.sections.push(section('current','section.current',done?text('reward.received'):!unlocked?text(task.chapter===3?'gate.river':'gate.chapter'):!current?text('gate.previous'):taskGoal(context,task)));
 result.sections.push(section('reward','section.reward',pacingRewardText(game.journey.rewardView(task))+'\n'+text(done?'reward.received':'reward.once')));
 if(current&&!done&&unlocked)result.actions.push({id:result.id+':go',label:text('action.go'),action:`journey-go:${task.id}`,disabled:!context.routes.has(task.area),reason:context.routes.has(task.area)?'':text('gate.route'),primary:true});
 if(view){
  const known=view.clues.filter(clue=>clue.known);
  result.sections.push(section('clues','section.clues',known.length?known.map(clue=>clue.label).join('\n'):text('record.cluesNone')));
  result.sections.push(section('outcome','section.outcome',view.outcome));
  // Map points do not encode the correct mechanism order or select a branch.
  for(const route of view.routes.slice().sort((a,b)=>a.label.localeCompare(b.label))){
   const recorded=routeRecorded(context,view,route.id),event=CAMPAIGN_EVENTS[route.eventId];
   if(view.resolved&&!recorded)continue;
   const routeTarget=event&&(recorded||current&&unlocked&&route.available)?eventTarget(context,result,event):null;
   if(routeTarget){routeTarget.status=recorded?'completed':'active';routeTarget.current=!recorded&&current&&unlocked;}
   addTarget(result,routeTarget);
   result.updates.push({id:route.id,title:route.label,text:recorded?view.outcome:view.resolved?text('record.unused'):route.reason,status:recorded?'completed':current&&unlocked&&route.available?'current':'locked',targetIds:routeTarget?[routeTarget.id]:[]});
   if(!current||done||!unlocked||view.resolved||!event)continue;
   if(route.available)result.actions.push({id:result.id+':route:'+route.id,label:text('action.route',{name:route.label}),action:`journey-field-go:${route.eventId}`,disabled:!context.routes.has(route.area),reason:context.routes.has(route.area)?'':text('gate.route')});
   else if(!route.completed)addPrerequisites(context,result,route.eventId);
  }
 }
 if(!result.targets.length||view?.resolved&&current&&!done)addTarget(result,base);
 if(base&&current&&unlocked&&!done&&result.targets.includes(base))base.current=true;
 result.targets.sort((a,b)=>Number(!!b.current)-Number(!!a.current));
 if(!view)result.updates.push({id:task.id,title:task.name,text:done?task.story:current?taskGoal(context,task):text('record.later'),status:done?'completed':current&&unlocked?'current':'locked',targetIds:base?[base.id]:[]});
 mapAction(result);return result;
}
function sideEntry(context:Context,quest:typeof SIDE_QUESTS[number]):JournalEntry|null {
 const game=context.game,s=game.state;if('hidden'in quest&&!s.flags[quest.hidden])return null;
 const definitions=quest.steps.map(id=>SIDE_EVENTS.find(event=>event.id===id)).filter((event):event is CampaignEventDef=>!!event),next=definitions.find(event=>s.receipts['campaign:'+event.id]!==true),started=definitions.some(event=>s.receipts['campaign:'+event.id]===true),done=!next,unlocked=chapterUnlocked(game,quest.chapter);
 const status:JournalStatus=done?'completed':!unlocked?'locked':started?'active':'available';
 const result=entry(`side:${quest.id}`,'side',quest.chapter,quest.name,status,definitions[0]?.description??'');
 result.sections.push(section('current','section.current',done?text('reward.received'):!unlocked?text(quest.chapter===3?'gate.river':'gate.chapter'):next?next.label:text('record.pending')));
 result.sections.push(section('reward','section.reward',pacingQuestRewardText(questRewardView(definitions,s))+'\n'+pacingText('stepRewards')));
 const response=chapterTwoSideQuestResponse(s,quest.id),outcome=chapterTwoSideQuestOutcome(s,quest.id);
 if(response)result.sections.push(section('response','section.response',response));
 if(outcome)result.sections.push(section('outcome','section.outcome',outcome));
 for(const event of definitions){
  const completed=s.receipts['campaign:'+event.id]===true,current=event.id===next?.id,availability=game.campaignEventAvailability(event.id,true),choice=completed?event.choices?.find(choice=>choice.id===s.receipts['campaign:choice:'+event.id]):undefined;
  const site=(completed||current&&unlocked)?eventTarget(context,result,event):null;
  if(site){site.status=completed?'completed':'active';site.current=current&&unlocked;}
  addTarget(result,site);
  const stepReward=pacingQuestRewardText(questRewardView([event],s));
  result.updates.push({id:event.id,title:event.label,text:(completed?choice?.text??availability.reason:current?(!unlocked?text(quest.chapter===3?'gate.river':'gate.chapter'):availability.reason):text('record.later'))+'\n'+stepReward,status:completed?'completed':current&&unlocked?'current':'locked',...(choice&&(event.choices?.length??0)>1?{choice:text('record.choice',{choice:choice.label})}:{}),targetIds:site?[site.id]:[]});
  if(!current||done||!unlocked)continue;
  if(availability.available)result.actions.push({id:result.id+':go',label:text('action.go'),action:`journey-field-go:${event.id}`,disabled:!context.routes.has(event.area),reason:context.routes.has(event.area)?'':text('gate.route'),primary:true});
  else addPrerequisites(context,result,event.id);
 }
 result.targets.sort((a,b)=>Number(!!b.current)-Number(!!a.current));
 mapAction(result);
 return result;
}
// Optional opponents belong to the nearby story beat. Keep peaceful
// resolutions valid and leave the primary automatic objective unchanged.
const encounterLeads:Record<string,readonly [area:string,boss:string,hint:string]>={
 'c2-workshop':['H05','SIDE_C2_FORGE','封炉矿井里还有一批被扣下的工料。'],
 'c2-evidence':['U1-09','SIDE_C2_ORDERS','沿绞盘井追查失踪的军令。'],
 'c2-post':['H07','SIDE_C2_BRIDGE','查看石梁旁的截路记录。'],
 'c2-command':['H14','ELITE_02','可迎战督猎，也可带湿林庄园的猎径副图去登记台缴销猎契。'],
 'c2-gareth':['H17','BEAST_RIDGEBREAKER','沿废窑的兽迹追查军械去向。'],
 'c2-oath':['U1-06','ELITE_06','可挑战锁卫，或按顺序解除三誓阵。'],
 'c2-pressure':['U1-07','ELITE_05','可正面迎战，也可先沿检修路泄压停炉。'],
 'c2-bridge':['H08','BOSS_R2','过桥前可挑战守桥铠卫。'],
 'c3-gate':['U2-03','ELITE_07','可先击退镇守，再开闸。沿侧面泄压也能安全通过。'],
 'c3-mirrors':['U2-07','ELITE_08','可先挑战守秘者，或绕到侧廊关闭镜阵。'],
 'c3-reeds':['B14','ELITE_03','可先迎战打捞王，或核对归帆镇的返还凭据。'],
};
function addEncounterLead(context:Context,owner:JournalEntry,stage:CampaignStage){
 const lead=encounterLeads[stage.id];if(!lead)return;
 const [id,boss,hint]=lead,area=AREAS[id],s=context.game.state;
 const spawn=area?.enemies.find(e=>e.bossId===boss);
 if(!spawn||s.flags['boss_defeated:'+boss]||peacefulBossRetired(s,spawn.id)||chapterTwoBattleStopped(s,id))return;
 const name=CAMPAIGN_ENEMY_TEMPLATES[boss].name;
 owner.sections.push(section('encounter','section.current',`可选挑战 · ${area.name} · ${name}\n${hint}`));
 const site=target(context,owner,owner.id+':encounter',id,name,spawn);
 if(site){site.status='available';addTarget(owner,site);}
}
function stageEntry(context:Context,stage:CampaignStage):JournalEntry {
 const game=context.game,s=game.state,done=campaignStageDone(s,stage),current=nextCampaignStage(s)?.id===stage.id,unlocked=chapterUnlocked(game,stage.chapter);
 const stop=stage.chapter===1?escortSteps.find(step=>step.id===stage.id):undefined;
 const title=stop?.guard&&(done||s.flags['boss_defeated:'+stop.guard.id])?stop.label:stage.name;
 const result=entry('stage:'+stage.id,'main',stage.chapter,title,done?'completed':current&&unlocked?'active':'locked',stage.story);
 const actions=campaignStageActions(s,stage),next=done?undefined:actions.find(value=>!campaignStageActionDone(s,value));
 result.sections.push(section('current','section.current',done?text('reward.received'):!unlocked?text(stage.chapter===3?'gate.river':'gate.chapter'):current?stage.story:text('gate.previous')));
 const gold=stage.id===EGG_ORDER?ESCORT_PAY.advance:stage.id===EGG_DELIVERY?ESCORT_PAY.balance:0;
 const rewards:string[]=[];
 const remaining=remainingPlayerXp(s.progression);
 const firstClear=stop?.guard&&!done&&!s.flags['boss_defeated:'+stop.guard.id]?Math.min(remaining,stop.guard.xp):0;
 const experience=done?(creditedXp(s.progression,campaignStageKey(stage.id))??0):Math.min(remaining-firstClear,campaignStageExperience(stage));
 if(stage.chapter>1){
  rewards.push(text('reward.stage',{experience,tier:stage.chapter}),text('reward.once'));
 }else{
  if(firstClear)rewards.push(text('reward.firstClear',{experience:firstClear}));
  if(stage.id===EGG_DELIVERY)rewards.push(text('reward.key'));
  if(experience)rewards.push(text('reward.action',{experience}));
  if(gold)rewards.push(text('reward.coins',{gold}));
 }
 if(rewards.length)result.sections.push(section('reward','section.reward',rewards.join('\n')));
 for(let i=0;i<actions.length;i++){
  const action=actions[i],completed=campaignStageActionDone(s,action),active=current&&next===action,area=AREAS[action.area];
  const event=action.eventId?CAMPAIGN_EVENTS[action.eventId]:undefined,task=action.taskId?JOURNEY_TASKS.find(task=>task.id===action.taskId):undefined;
  const object=area?.objects.find(object=>action.objectId?object.id===action.objectId:event?object.eventId===event.id&&object.action==='campaign_event':task?object.action==='journey_task'&&object.eventId===task.id:object.action===action.action);
  const enemy=action.bossId?area?.enemies.find(enemy=>enemy.bossId===action.bossId):undefined;
  const label=event?.label??task?.name??object?.label??(action.kind==='exit'?text('goal.leave'):stage.name);
  const site=(completed||active&&unlocked)?target(context,result,result.id+':action:'+i,action.area,label,object??enemy??area?.spawn,{objectId:object?.id,eventId:event?.id}):null;
  if(site){site.current=active;site.status=completed?'completed':'active';addTarget(result,site);}
  const availability=event?game.campaignEventAvailability(event.id,true):undefined,choice=event?.choices?.find(choice=>choice.id===s.receipts['campaign:choice:'+event.id]);
  result.updates.push({id:result.id+':'+i,title:label,text:completed?choice?.text??event?.completionText??text('reward.received'):active?availability?.reason??stage.story:text('record.later'),status:completed?'completed':active?'current':'locked',targetIds:site?[site.id]:[],...(choice&&event&&event.choices!.length>1?{choice:text('record.choice',{choice:choice.label})}:{})});
  if(active&&event&&!availability?.available)addPrerequisites(context,result,event.id);
  if(active&&task?.goal==='encounter'){
   const encounter=mainEntry(context,task);
   result.sections.push(...encounter.sections.filter(section=>section.id!=='current'&&section.id!=='reward'));
   result.updates.push(...encounter.updates);
   result.actions.push(...encounter.actions.filter(action=>!action.primary&&action.action!=='journal:mode:map'));
   for(const site of encounter.targets)addTarget(result,{...site,entryId:result.id});
  }
 }
 if(current&&!done&&unlocked)addEncounterLead(context,result,stage);
 if(current&&!done&&unlocked)result.actions.unshift({id:result.id+':go',label:text('action.go'),action:'journey-go',primary:true});
 mapAction(result);return result;
}
function chapterEntry(context:Context,chapter:typeof JOURNEY_CHAPTERS[number],children:JournalEntry[]):JournalEntry {
 const display=journeyChapterDisplay(chapter),unlocked=chapterUnlocked(context.game,chapter.id),stages=CAMPAIGN_STAGES.filter(stage=>stage.chapter===chapter.id),done=stages.filter(stage=>campaignStageDone(context.game.state,stage)).length,status:JournalStatus=!chapter.available?'upcoming':done===stages.length?'completed':unlocked?'active':'locked';
 const result=entry(`chapter:${chapter.id}`,'chapter',chapter.id,display.title,status,display.story);if(!chapter.available)return result;
 const current=children.find(child=>child.chapter===chapter.id&&child.kind==='main'&&child.status==='active');
 if(chapter.id>1){
 const won=!!context.game.state.receipts[journeyBossKey(chapter.id)];
 result.sections.push(section('progress','section.progress',text('progress.chapter',{done,total:stages.length,boss:text(won?'boss.complete':'boss.pending')})+'\n'+text('boss.rule')));
 result.sections.push(section('current','section.current',!unlocked?text(chapter.id===3?'gate.river':'gate.chapter'):current?.title??text('empty.current')));
 result.sections.push(section('reward','section.reward',pacingText('gearSummary')));
 }else{
 if(legacyEscortComplete(context.game.state)){
  const remaining=escortSteps.filter(step=>step.guard&&!context.game.state.flags['boss_defeated:'+step.guard.id]);
  if(remaining.length)result.sections.push(section('revisit','section.current','可回访挑战\n'+remaining.map(step=>AREAS[step.area].name+' · '+step.guard!.name).join('\n')));
 }
 result.sections.push(section('progress','section.progress',`护送进度 ${done} / ${stages.length}`));
 result.sections.push(section('current','section.current',current?.title??'已取得急信，可前往断岳山驿'));
 result.sections.push(section('reward','section.reward',`订金 ${ESCORT_PAY.advance} 枚金币，交差后再付 ${ESCORT_PAY.balance} 枚。`));
 }
 for(const stage of stages){const child=children.find(child=>child.id==='stage:'+stage.id)!;result.updates.push({id:child.id,title:child.title,text:child.statusText,status:child.status==='completed'?'completed':child.status==='active'?'current':'locked',targetIds:child.targets.map(target=>target.id)});}
 const relevant=children.filter(child=>child.chapter===chapter.id&&(child.kind==='main'||child.kind==='side'));relevant.sort((a,b)=>Number(b.status==='active')-Number(a.status==='active'));for(const child of relevant)for(const site of child.targets)addTarget(result,site);
 if(current)result.actions.push(...current.actions.filter(action=>action.primary));
 mapAction(result);return result;
}

function areaEntry(context:Context,area:AreaDef,stories:JournalEntry[]):JournalEntry {
 const current=context.game.state.area===area.id,result=entry(`area:${area.id}`,'area',chapterForArea(area.id),area.name,current?'active':'available',area.subtitle),waypoint=authoredWaypoint(area),unlocked=waypointUnlocked(context.game.state.flags,area);
 result.waypoint=unlocked;addTarget(result,target(context,result,result.id+':site',area.id,area.name,waypoint?.point??area.spawn));
 result.sections.push(section('location','section.location',text(current?'location.current':'location.visited')));
 const related=stories.filter(story=>(story.kind==='main'||story.kind==='side')&&story.targets.some(target=>target.area===area.id));
 if(related.length)result.sections.push(section('related','section.related',related.map(story=>`${story.title} · ${story.statusText}`).join('\n')));
 if(waypoint){
  const availability=context.game.fastTravelAvailability(area);result.sections.push(section('waypoint','section.waypoint',text(unlocked?'waypoint.unlocked':'waypoint.locked')+(unlocked?'\n'+availability.reason:'')));
  if(unlocked)result.actions.push({id:result.id+':travel',label:text('action.travel',{name:area.name}),action:'map-travel:'+area.id,disabled:!availability.available,reason:availability.reason,primary:true});
 }
 mapAction(result);return result;
}
function commissionEntry(c:ReturnType<GameSession['mercenaries']['entries']>[number],signed:boolean){
 const item=entry(signed?c.id:'posting:'+c.token,'mercenary',chapterForArea(c.area),c.name,c.paid?'completed':signed?'active':'available',c.story);
 item.statusText=merc(c.paid?'paid':c.ready?'ready':signed?'taken':'available');
 const goal=c.ready?merc('return'):signed?c.progress:c.terms,payment=merc(c.paid?'complete':'pay',{gold:c.gold});
 item.commission={art:'contract-'+c.job.id+'-v1',category:merc(`${c.job.id}Type`),place:c.place,goal,payment,amount:merc('amount',{gold:c.gold})};
 item.sections.push(section('current','section.current',goal),section('reward','section.reward',payment));
 return item;
}
// The physical board shares the journal reader, never its portable index.
export function boardEntries(game:GameSession):JournalEntry[]{
 return game.mercenaries.postings().map(c=>{
  const item=commissionEntry(c,c.signed);
  item.actions.push({id:item.id+':choose',label:merc(c.signed?'log':'take'),action:'choice:'+c.choice,primary:true});
  return item;
 });
}
/** Read-only presentation snapshots. No selection, navigation, rewards or
 * progress writes live here; explicit action strings use existing controllers. */
export function journalEntries(game:GameSession):JournalEntry[] {
 const c=context(game),stories:JournalEntry[]=CAMPAIGN_STAGES.filter(stage=>liveChapter(stage.chapter)).map(stage=>stageEntry(c,stage));
 for(const quest of SIDE_QUESTS){if(!sideQuestAvailable(quest))continue;const item=sideEntry(c,quest);if(item)stories.push(item);}
 // The board owns unsigned postings. The journal only sees signed receipts.
 const signed=game.mercenaries.entries().map(contract=>({item:commissionEntry(contract,true),ready:contract.ready,dest:contractDestination(game.state,contract)}));
 const order=game.state.bounty;
 if(order){
  const ready=bountyReady(order),wanted=bountyWanted(order),place=AREAS[order.area].name;
  const job=isGuildJob(order.kind)?order.kind:undefined;
  const summary=job?merc('jobBrief',{client:merc(`${job}Client`),story:merc(`${job}Story`)}):merc(wanted?'outlawHint':'wolfHint');
  const item=entry(GUILD,'mercenary',chapterForArea(order.area),guildName(order),'active',summary);
  item.statusText=merc(ready?'ready':'taken');
  const goal=guildGoal(order)+(job&&!ready?'\n'+guildSteps(job,order.variant!).join(' → '):'');
  const bountyRewards={box:merc(bountyCategory(order))+'×1',drill:merc('orderDrill'),gold:merc('orderGold')};
  item.commission={art:job?GUILD_POSTINGS[job].art:wanted?'contract-sweep-v1':'contract-trail-v1',category:job?merc(`${job}Type`):merc(wanted?'wanted':'hunt'),place,goal,bountyRewards};
  item.sections.push(section('current','section.current',goal),section('reward','section.reward',Object.values(bountyRewards).join(' · ')));
  signed.unshift({item,ready,dest:guildDestination(game.state)});
 }
 for(const {item,ready,dest} of signed){
  const id=item.id;
  if(dest){
   const targetId=id+':destination';
   addTarget(item,target(c,item,targetId,dest.area,dest.label,dest.point,{objectId:dest.objectId}));
   const returning=ready&&game.state.area!==INN;
   if(returning){
    const status=game.fastTravelAvailability(AREAS[INN]);
    item.actions.push({id:id+':travel',label:merc('travel'),action:'map-travel:'+INN,disabled:!status.available,reason:status.available?'':status.reason});
   }
   item.actions.push({id:targetId,label:returning?merc('walk'):ready?merc('returnGo'):merc('go',{area:AREAS[dest.area].name}),
    action:'mercenary-go:'+id,primary:true,disabled:!c.routes.has(dest.area),reason:c.routes.has(dest.area)?'':text('gate.route')});
   mapAction(item);
  }
  stories.push(item);
 }
 const daily=game.highlandErrands.view();
 if(daily){
  const area=AREAS[daily.target.area],object=area?.objects.find(object=>object.id===daily.target.id);
  const item=entry('side:highland-errand','side',2,highlandErrandText('board'),daily.done?'completed':daily.active?'active':'available',daily.text);
  if(object&&!daily.done){
   addTarget(item,target(c,item,item.id+':target',area.id,object.label,object,{objectId:object.id}));
   item.actions.push({id:item.id+':go',label:highlandErrandText('go'),action:'highland-errand-go',primary:true,disabled:!c.routes.has(area.id)});
  }
  stories.push(item);
 }
 const patrol=game.highlandErrands.patrol,hunt=patrol.view(),huntTarget=patrol.target();
 if(hunt&&huntTarget){
  const item=entry('side:highland-patrol','side',2,highlandErrandText('patrolTitle'),'active',hunt.text);
  addTarget(item,target(c,item,item.id+':target',huntTarget.area,huntTarget.label,huntTarget.point,{objectId:huntTarget.objectId}));
  item.actions.push({id:item.id+':go',label:highlandErrandText('go'),action:'highland-patrol-go',primary:true,disabled:!c.routes.has(huntTarget.area)});
  stories.push(item);
 }
 const forge=patrol.forgeView();
 if(forge){
  const item=entry('side:highland-patrol-forge','side',2,forge.object.label,forge.done?'completed':'active',forge.text);
  addTarget(item,target(c,item,item.id+':target',forge.area,forge.object.label,forge.object,{objectId:forge.object.id}));
  if(!forge.done)item.actions.push({id:item.id+':go',label:highlandErrandText('go'),action:'highland-patrol-forge-go',primary:true,disabled:!c.routes.has(forge.area)});
  stories.push(item);
 }
 for(const scene of CAMPAIGN_SCENES){
  if(!liveChapter(scene.chapter)||game.state.receipts[`campaign:seen:${scene.id}`]!==true)continue;
  const item=entry(`replay:${scene.id}`,'replay',scene.chapter,cinematicText(scene.title,{},'zh-CN'),'completed',AREAS[scene.area]?.name??'');
  const lines=scene.beats.map(beat=>`${game.heroText(cinematicText(beat.speaker,{},'zh-CN'))}：${game.heroText(cinematicText(beat.text,{},'zh-CN'))}`);
  item.sections.push(section('replay','section.replay',lines.join('\n\n')));
  addTarget(item,target(c,item,item.id+':site',scene.area,AREAS[scene.area]?.name??item.title,scene.at??AREAS[scene.area]?.spawn));stories.push(item);
 }
 stories.push(...treasureJournal(game,AREAS,c.known));
 const chapters=JOURNEY_CHAPTERS.map(chapter=>chapterEntry(c,chapter,stories));
 const areas=Object.values(AREAS).filter(area=>playableArea(area.id)&&liveChapter(chapterForArea(area.id))&&areaKnown(c,area.id)&&!/^T[1-6]$/.test(area.id)).map(area=>areaEntry(c,area,stories));
 return [...chapters,...stories,...areas];
}
function areaPreview(game:GameSession,id:string,entries:JournalEntry[]):JournalEntry|null {
 const area=AREAS[id];if(!area||!playableArea(id)||!liveChapter(chapterForArea(id)))return null;
 const known=entries.find(entry=>entry.id===`area:${id}`);if(known)return known;
 // Compatibility focus for a deliberately requested destination, not a new
 // discovery: no subtitle, POIs, exact coordinate or travel capability leaks.
 const preview=entry(`area:${id}`,'area',chapterForArea(id),area.name,'available',text('location.unexplored'));
 preview.waypoint=false;preview.sections.push(section('location','section.location',text('location.unexplored')));
 preview.targets.push({id:preview.id+':site',entryId:preview.id,area:id,label:area.name,kind:'area',status:'available',known:false});
 return preview;
}
/** Explicit legacy map focus may name an unexplored but released area. These
 * previews never join the ordinary directory and never unlock a waypoint. */
export function journalAreaPreview(game:GameSession,id:string):JournalEntry|null {return areaPreview(game,id,journalEntries(game));}
export function journalEntry(game:GameSession,id:string):JournalEntry|null {
 return journalEntries(game).find(entry=>entry.id===id)??(id.startsWith('area:')?areaPreview(game,id.slice(5),journalEntries(game)):null);
}
export function defaultJournalEntry(game:GameSession):string {
 const current=nextCampaignStage(game.state);return current&&campaignChapterReady(game.state,current.chapter)?'stage:'+current.id:'chapter:'+chapterForArea(game.state.area);
}

/** Selected chapter markers retain the child entry ID for map -> log linking.
 * Global markers show current stories, never hidden discoveries or future maps. */
export function journalMarkers(game:GameSession,entryId?:string,area?:string):JournalTarget[] {
 const entries=journalEntries(game),selected=entryId?(entries.find(entry=>entry.id===entryId)??(entryId.startsWith('area:')?areaPreview(game,entryId.slice(5),entries):null)):undefined;
 if(entryId&&!selected)return [];
 const sites=selected?selected.targets:entries.filter(entry=>(entry.kind==='main'||entry.kind==='side'||entry.kind==='mercenary'||entry.kind==='treasure')&&(entry.status==='active'||entry.status==='available')).flatMap(entry=>entry.targets);
 return Array.from(new Map(sites.filter(target=>!target.regionOnly&&(!area||target.area===area)).map(target=>[target.id,target])).values());
}

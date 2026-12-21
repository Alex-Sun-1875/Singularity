import {VAULT_ROLL,VAULT_LOOT,guildMapTarget,searchGuildMap,vaultAction} from '../../treasure/common/GuildClaims';
import {CHEST_TYPES,postingChest,type ChestType} from '../../data/treasure/BountyChests';
import {WEEKLY_ORDERS,GUILD_MAP_LEVEL} from '../../data/automation/GuildRewards';
import {INN} from '../../navigation/common/FastTravel';
import {BOUNTY_KINDS,BOUNTY_POLICIES,BOUNTY_LEVEL,BOUNTY_LIMIT,bountyReady,bountyTarget,bountyWanted,type BountyKind,type BountyPolicy} from '../../automation/common/Bounty';
import {automationText as A,bountyRewardText} from '../../automation/locales';
import {equipmentRandomWord} from '../../equipment/common/EquipmentRandom';
import {hasLuckyRing} from '../../data/equipment/FieldQuestEquipment';
import {shopChapter} from '../../data/trading/Shops';
import type {EnemySpawn} from '../../core/Contracts';
import type {GameSession,GameState} from '../../core/GameSession';
import {huntingExperienceView} from '../../progression/common/HuntingExperience';
import {availableRoutes} from '../../automation/common/AutomationRoute';
import {creditGold} from '../../economy/common/GoldWallet';
import {AREAS} from '../../data/world/WorldData';
import {HUNT_ENCOUNTERS,HUNTING_GROUNDS} from '../../data/world/MonsterEcology';
import {campaignChapterReady,campaignStageKey} from '../../data/journey/CampaignStages';
import {chapterForArea} from '../../data/journey/ChapterJourney';
import {guildSteps,mercenaryText as T} from '../locales/MercenaryText';
import {boardFor,legendary,type GuildBoard,GUILD_BOARDS,GUILD_JOBS,GUILD_POSTINGS,isGuildJob} from '../../data/automation/GuildPostings';
import {guildStop,guildTerms,guildVariant,guildSiteId,requiresCapture,type BountyOrder,type BountyTerms,type BountyReceipt} from '../../automation/common/Bounty';

export {INN};
export const BOARD='journey-board:S01-T1',MIRA='t1-mira';
export const GUILD='mercenary:guild',ROLL='mercenary:roll',RESULT='mercenary:result';
export function boardOpen(s:GameState,g:GuildBoard){
 if(s.progression.level<g.level||!campaignChapterReady(s,g.chapter))return false;
 return !g.legend||s.receipts[campaignStageKey('c2-contact')]===true&&s.receipts['journey:boss:2']===true;
}
export function guildName(b:BountyTerms){
 return isGuildJob(b.kind)?T(b.kind):T(bountyWanted(b)?'outlaw':'wolf');
}
export function guildGoal(b:BountyOrder){
 if(bountyReady(b))return T('return');
 if(b.phase==='pursuit')return T('chasing',{time:Math.ceil(b.remaining)});
 if(b.phase==='fight'&&requiresCapture(b))return T('capture');
 if(isGuildJob(b.kind))return T('jobStep',{n:b.site+1,step:guildSteps(b.kind,b.variant!)[b.site]});
 return b.phase==='track'?T('target',{area:AREAS[b.area].name}):T('slay');
}
export type BountyTravel='idle'|'running'|'paused';
export interface BountyNotice {title:string;status:string;action:string;ready:boolean;travel:BountyTravel}
export function bountyNotice(game:GameSession,travel:BountyTravel='idle'):BountyNotice|undefined {
 const s=game.state,b=s.bounty;
 if(s.progression.level<BOUNTY_LEVEL)return;
 const ready=!!b&&bountyReady(b);
 const action=T(travel==='running'?'hudStop':travel==='paused'?'hudResume':ready?'hudTurnIn':b?'hudGo':'hudBoard');
 if(!b){
  const {records,legendUsed}=game.bountyLedger();
  if(records.length>=BOUNTY_LIMIT)return;
  const legend=!legendUsed&&GUILD_BOARDS.some(g=>g.legend&&boardOpen(s,g));
  return {title:(legend?'★ ':'')+T('guild'),status:T('hudDaily',{n:records.length,max:BOUNTY_LIMIT}),action,ready,travel};
 }
 const title=(legendary(b.kind)?'★ ':'')+guildName(b);
 const verb=T(b.phase==='fight'?'hudFight':'hudTrack');
 const status=ready?T('hudDone'):b.phase==='pursuit'?T('hudChase',{n:Math.ceil(b.remaining)}):
  isGuildJob(b.kind)?T('hudStage',{verb,n:b.site+1,max:GUILD_POSTINGS[b.kind].routes[b.variant!].length}):verb;
 return {title,status,action,ready,travel};
}
export function bountyDestination(s:GameState){
 const board=AREAS[INN].objects.find(o=>o.id===BOARD)!;
 return {...(guildDestination(s)??{area:INN,objectId:BOARD,point:board,label:board.label}),sideQuest:true,bountyRoute:true};
}
export function guildDestination(s:GameState){
 const b=s.bounty;if(!b)return;
 if(bountyReady(b))return {area:INN,point:AREAS[INN].objects.find(o=>o.id===MIRA)!,objectId:MIRA,label:T('mira')};
 const site=guildStop(b)??HUNT_ENCOUNTERS[b.area][b.site],target=(s.area===b.area?s.enemies:s.encounters[b.area])?.find(e=>e.id===bountyTarget(b));
 const point=target??site;
 const label=b.phase==='pursuit'?T('pursuit'):target?.phase==='dead'&&requiresCapture(b)?T('arrest'):
  isGuildJob(b.kind)?guildSteps(b.kind,b.variant!)[b.site]:guildName(b);
 return {area:b.area,point:{x:point.x,z:point.z},label,guildSiteId:guildSiteId(b),enemyId:target&&target.hp>0?target.id:undefined};
}
interface GuildOffer {kind:BountyKind;area:string;site:number;variant?:number;token:string}
export const LAST_SLOT='mercenary:last';
export const POSTINGS='mercenary:board',DELIVER='mercenary:mira';
const jobs=[
 {id:'trail',enemy:'any',min:3},
 {id:'watch',enemy:'ranged',min:2},
 {id:'sweep',enemy:'melee',min:5},
] as const;
type Job=typeof jobs[number];
type RecordOfJob={day:number;area:string;count:number;paid:boolean};
const key=(job:Job)=>'mercenary:'+job.id;
const quota=(job:Job,day:number)=>job.min+(day%2);
const matches=(job:Job,e:EnemySpawn)=>job.enemy==='any'||(job.enemy==='ranged')===(e.kind==='archer');
const read=(s:GameState,job:Job):RecordOfJob|undefined=>{
 const raw=s.receipts[key(job)];
 return typeof raw==='string'?JSON.parse(raw) as RecordOfJob:undefined;
};

// One bounded receipt per posting. No new top-level save keys or copies of
// reward values. Progress survives midnight, paid slips rotate the next day.
export function validateMercenaryContracts(s:GameState){
 for(const job of jobs){
  if(s.receipts[key(job)]===undefined)continue;
  const r=read(s,job);
  if(!r||typeof r.area!=='string'||!Object.prototype.hasOwnProperty.call(HUNTING_GROUNDS,r.area)
    ||HUNTING_GROUNDS[r.area].level>s.progression.level||!campaignChapterReady(s,chapterForArea(r.area))||!Number.isInteger(r.day)||r.day<0||r.day>huntingExperienceView(s.receipts,0).day
    ||!Number.isInteger(r.count)||r.count<0||r.count>quota(job,r.day)||typeof r.paid!=='boolean'||r.paid&&r.count!==quota(job,r.day))
   throw new Error('Invalid mercenary contract');
 }
}

function describe(job:Job,r:RecordOfJob){
 const {area,count,paid,day}=r,total=quota(job,day),ready=!paid&&count===total;
 const name=T(job.id),enemy=T(job.enemy),place=AREAS[area].name;
 const gold=total*(job.enemy==='ranged'?6:3)+HUNTING_GROUNDS[area].level*2;
 const progress=T('progress',{area:place,enemy,count,quota:total});
 return {id:key(job),token:[job.id,day,area].join(':'),job,record:r,name,ready,paid,gold,area,place,progress,
  title:T('posting',{name,area:place}),story:T(`${job.id}Story`),terms:T('terms',{area:place,enemy,quota:total})};
}
type Contract=ReturnType<typeof describe>;

export function contractDestination(s:GameState,c:Contract){
 if(c.paid)return;
 if(c.ready){
  const mira=AREAS[INN].objects.find(o=>o.id===MIRA)!;
  return {area:INN,point:mira,objectId:MIRA,label:T('mira')};
 }
 const sites=HUNT_ENCOUNTERS[c.area].filter(e=>matches(c.job,e));
 const local=s.area===c.area;
 const living=local?s.enemies.filter(e=>e.hp>0&&sites.some(site=>site.id===e.id)):[];
 const distance=(p:{x:number;z:number})=>Math.hypot(s.player.x-p.x,s.player.z-p.z);
 const at=living.sort((a,b)=>distance(a)-distance(b))[0]??sites[0];
 if(at)return {area:c.area,point:{x:at.x,z:at.z},label:c.title};
}

type Host={
 game:GameSession;grant(item:string,source:string):void;near:(id:string)=>boolean;day:(commit?:boolean)=>number;
 show:(id:string,title:string,body:string,options:[string,string][])=>void;
 changed:()=>void;emit:(type:string,text?:string,extra?:Record<string,unknown>)=>void;offer:()=>void;
};
export class MercenaryContracts {
 constructor(private host:Host){}
 private get s(){return this.host.game.state;}
 entries(){
  const day=this.host.day();
  return jobs.flatMap(job=>{
   const r=read(this.s,job);
   return r&&(!r.paid||r.day>=day)?[describe(job,r)]:[];
  });
 }
 // Only the physical board enumerates unsigned work. Refresh on confirmation
 // so yesterday's open dialogue cannot sign a different posting.
 private offers(){
  // Apprentice jobs stay available until the first regional board opens.
  if(this.s.progression.level>=boardFor('seal').level)return [];
  const day=this.host.day(),routes=availableRoutes(this.host.game,AREAS),level=this.s.progression.level;
  const grounds=Object.keys(HUNT_ENCOUNTERS).filter(id=>routes.has(id)&&HUNTING_GROUNDS[id].level<=level
    &&campaignChapterReady(this.s,chapterForArea(id)))
   .sort((a,b)=>HUNTING_GROUNDS[b].level-HUNTING_GROUNDS[a].level||a.localeCompare(b)).slice(0,4);
  const signed=this.entries();
  return jobs.flatMap((job,i)=>{
   const c=signed.find(c=>c.job===job);
   if(c)return [{...c,signed:true,choice:'log:'+c.token}];
   const sites=grounds.filter(id=>HUNT_ENCOUNTERS[id].some(e=>matches(job,e)));
   if(!sites.length)return [];
   const area=sites[(day+i)%sites.length];
   const offer=describe(job,{area,day,count:0,paid:false});
   return [{...offer,signed:false,choice:'take:'+offer.token}];
  });
 }
 postings(){
  if(this.s.dialogue?.id!==POSTINGS||!this.host.near(BOARD))return [];
  return this.offers();
 }
 atMira(){return this.host.near(MIRA);}
 guildOffers():GuildOffer[]{
  if(!this.host.near(BOARD))return [];
  const game=this.host.game,s=this.s,{serial,day,completed,legendUsed}=game.bountyLedger(),level=s.progression.level;
  const routes=availableRoutes(game,AREAS);
  const cost=(id:string)=>routes.get(id)!.length*3+Math.abs(level-HUNTING_GROUNDS[id].level);
  const grounds=Array.from(routes.keys()).filter(id=>HUNTING_GROUNDS[id]?.level<=level&&HUNT_ENCOUNTERS[id]?.some(slot=>(slot.level??1)<=level)
    &&campaignChapterReady(s,chapterForArea(id))).sort((a,b)=>cost(a)-cost(b)||a.localeCompare(b));
  const offers:GuildOffer[]=BOUNTY_KINDS.flatMap((kind,i)=>{
   if(!grounds.length)return [];
   const area=grounds[i%grounds.length];
   const sites=HUNT_ENCOUNTERS[area].flatMap((slot,j)=>(slot.level??1)<=level?[j]:[]);
   const site=sites[equipmentRandomWord(s.seed,'guild:'+day+':'+serial+':'+kind)%sites.length];
   const token=[kind,day,serial,area,site].join(':');
   return [{kind,area,site,token}];
  });
  for(const kind of GUILD_JOBS){
   const {area}=GUILD_POSTINGS[kind],variant=guildVariant(completed[kind]);
   if(routes.has(area)&&boardOpen(s,boardFor(kind))&&(!legendary(kind)||!legendUsed))
    offers.push({kind,area,site:0,variant,token:[kind,day,serial,area,variant].join(':')});
  }
  return offers;
 }
 mapTarget(){return guildMapTarget(this.host.game);}
 backpack(action:string){
  if(/^(track|find):m\d+-[012]$|^open:(b\d+|m\d+-[012])$/.test(action))vaultAction(this.host,action);
 }
 searchMap(id:string){if(this.host.game.dockAction()?.id==='guild-map:'+id)searchGuildMap(this.host,id);}
 permits(id:string){
  const d=this.s.dialogue;
  return d?.id===POSTINGS&&/^run:[^/]+\/(rotate|first|both)$/.test(id)&&d.options.some(o=>o.id===id.split('/')[0]);
 }
 private sign(kind:BountyKind,policy:BountyPolicy,continuous:boolean,token?:string,rotate=false,first=false,reward?:ChestType){
  const s=this.s,game=this.host.game,{serial,records}=game.bountyLedger();
  if(legendary(kind)&&game.bountyLedger().legendUsed||s.bounty||s.progression.level<BOUNTY_LEVEL||records.length>=BOUNTY_LIMIT||!this.host.near(BOARD))return false;
  const offers=this.guildOffers();
  let offer=offers.find(o=>o.kind===kind&&(!token||o.token===token));if(!offer)return false;
  let fallback:BountyKind|undefined;
  if(continuous){
   if(legendary(kind))fallback=[...offers].reverse().find(o=>!legendary(o.kind))?.kind;
   else if(first){
    const special=[...offers].reverse().find(o=>legendary(o.kind));
    if(special){fallback=kind;offer=special;kind=special.kind;}
   }
  }
  this.host.day(true);
  const terms=isGuildJob(kind)?{...guildTerms(s.progression.level,kind),variant:offer.variant}:{level:s.progression.level,chapter:shopChapter(s)};
  const spirit=(legendary(kind)&&reward?reward:postingChest(kind))==='spiritBox';
  s.bounty={kind,policy,continuous,...(spirit?{spiritRule:2 as const}:{}),...(legendary(kind)&&reward?{reward}:{}),...(rotate?{rotate:true}:{}),...(fallback?{fallback}:{}),area:offer.area,site:offer.site,serial:serial+1,...terms,
   lucky:hasLuckyRing(s.equipment),phase:'track',remaining:60};
  this.host.changed();return true;
 }
 nextBounty(kind:BountyKind,policy:BountyPolicy,day:number,rotate=false){
  return day===this.host.game.bountyLedger().day&&this.sign(kind,policy,true,undefined,rotate);
 }
 repeatKind(b:BountyOrder){
  if(b.fallback)return b.fallback;
  const kind=b.kind;
  if(legendary(kind))return;
  if(!b.rotate||!kind)return kind;
  const group:readonly BountyKind[]=isGuildJob(kind)?boardFor(kind).jobs:BOUNTY_KINDS;
  const routes=availableRoutes(this.host.game,AREAS);
  for(let i=1;i<=group.length;i++){
   const next=group[(group.indexOf(kind)+i)%group.length];
   if(!isGuildJob(next)||routes.has(GUILD_POSTINGS[next].area))return next;
  }
  return kind;
 }
 progressBounty(dt:number,inspect=false){
  const s=this.s,b=s.bounty,game=this.host.game;
  if(!b||b.area!==s.area||bountyReady(b))return;
  if(b.phase==='pursuit'&&b.remaining>0)b.remaining=Math.max(0,b.remaining-dt);
  if(s.action&&b.remaining>0)return;
  if(b.phase==='track'&&isGuildJob(b.kind)&&!guildStop(b)?.enemy&&(!inspect||!game.dockAction()))return;
  const previous=b.site;
  if(!(b.phase==='track'?game.investigateBounty():game.finishBountyFight()))return;
  let message=guildGoal(b);
  if(b.phase==='pursuit')message=A('bounty.chase');
  else if(isGuildJob(b.kind)){
   const done=guildSteps(b.kind,b.variant!)[previous];
   if(bountyReady(b))message=T('jobDone',{step:done});
   else if(b.site!==previous)message=T('jobNext',{done,next:message});
  }else if(b.phase==='fight')message=A(bountyWanted(b)?'bounty.intercept':'bounty.found');
  this.host.emit('mercenary_progress',message,{id:GUILD});
 }
 rewardText(record:BountyReceipt){
  const kind=record.kind,ledger=this.host.game.bountyLedger();
  const reward=bountyRewardText(this.s.seed,record)+
   (!legendary(kind)&&ledger.ordinary===WEEKLY_ORDERS?'\n'+(this.s.progression.level<GUILD_MAP_LEVEL?T('mapPending',{level:GUILD_MAP_LEVEL}):T('mapGift')):'');
  return isGuildJob(kind)&&this.host.game.bountyLedger().completed[kind]===3
   ?reward+'\n'+T('newLetter',{client:T(`${kind}Client`)}):reward;
 }
 board(){
  if(!this.host.near(BOARD))return;
  const rows:[string,string][]=this.offers().map(c=>[c.choice,c.title]);
  for(const o of this.guildOffers()){
   rows.push(['sign:'+o.token,isGuildJob(o.kind)?T(o.kind):T(o.kind==='wanted'?'takeWanted':'takeHunt')]);
   for(const policy of BOUNTY_POLICIES)rows.push(['run:'+policy+':'+o.token,T('run')]);
  }
  this.host.show(POSTINGS,T('board'),T(this.s.progression.level>=boardFor('seal').level?'dockHelp':'boardHelp'),[...rows,['journal',T('log')],['leave',T('leave')]]);
 }
 /** Called once after the normal hunt-cycle receipt commits, never for
  * training enemies, summons, story guards or automatic bounty targets. */
 hunt(e:EnemySpawn){
  const s=this.s;
  for(const job of jobs){
   const r=read(s,job);
   if(!r||r.paid||r.area!==s.area||r.count>=quota(job,r.day)||!matches(job,e)
     ||!HUNT_ENCOUNTERS[r.area].some(site=>site.id===e.id))continue;
   r.count++;s.receipts[key(job)]=JSON.stringify(r);this.host.changed();
   const c=describe(job,r);
   this.host.emit('mercenary_progress',c.ready?T('readyNotice',{name:c.name}):c.progress,{id:c.id});
  }
 }
 mira(){
  const ready=this.entries().filter(c=>c.ready);
  if(!this.atMira())return false;
  const b=this.s.bounty;
  if(b&&bountyReady(b)){
   this.host.show(DELIVER,T('mira'),T('turnIn',{name:guildName(b)}),[
    ['roll',T('claim')],['other',T('other')],['leave',T('leave')]]);
   return true;
  }
  if(!ready.length)return false;
  const gold=ready.reduce((n,c)=>n+c.gold,0);
  this.host.show(DELIVER,T('mira'),T('review',{names:ready.map(c=>c.name).join(T('join'))}),[
   ['deliver',T('submit',{gold})],['other',T('other')],['leave',T('leave')]]);
  return true;
 }
 choose(action:string){
  const s=this.s,d=s.dialogue;
  if(!d||!d.options.some(o=>o.id===action)&&!this.permits(action)||![POSTINGS,DELIVER,ROLL,RESULT,LAST_SLOT,VAULT_ROLL,VAULT_LOOT].includes(d.id))return;
  s.dialogue=null;this.host.changed();
  if(action==='leave')return;
  if(d.id===VAULT_ROLL||d.id===VAULT_LOOT){
   vaultAction(this.host,action);
   return;
  }
  if(!this.host.near(d.id===POSTINGS||d.id===LAST_SLOT?BOARD:MIRA)){this.host.emit('notice',T('near'));return;}
  if(d.id===ROLL&&action==='claim'){
   const record=this.host.game.gems.settleBounty(this.host.day(true));
   if(!record){this.host.emit('notice',A('bounty.full'));return;}
   this.host.show(RESULT,T('settled'),this.rewardText(record),[['leave',T('done')]]);
   return;
  }
  if(d.id===DELIVER){
   if(action==='roll'&&s.bounty&&bountyReady(s.bounty)){
    this.host.show(ROLL,T('settle'),'',[['claim',T('claim')]]);return;
   }
   if(action==='other'){this.host.offer();return;}
   const ready=this.entries().filter(c=>c.ready);
   if(action!=='deliver'||!ready.length)return;
   const gold=ready.reduce((n,c)=>n+c.gold,0);
   creditGold(s,gold);
   for(const c of ready)s.receipts[c.id]=JSON.stringify({...c.record,paid:true});
   this.host.emit('reward',T('result',{gold,count:ready.length}),{id:DELIVER,value:gold});
   return;
  }
  if(action.startsWith('sign:')||action.startsWith('run:')){
   const [base,mode,reward]=action.split('/'),auto=base.startsWith('run:'),parts=base.split(':'),policy=auto?parts[1] as BountyPolicy:'safe';
   const kind=parts[auto?2:1] as BountyKind;
   const first=mode==='first'||mode==='both';
   if(d.id===POSTINGS&&!first&&!legendary(kind)&&this.host.game.bountyLedger().records.length===BOUNTY_LIMIT-1&&this.guildOffers().some(o=>legendary(o.kind))){
    this.host.show(LAST_SLOT,T('legend'),T('lastSlot'),[[action,T('confirm')],['leave',T('leave')]]);return;
   }
   if(!reward&&(legendary(kind)||first&&this.guildOffers().some(o=>legendary(o.kind)))){
    const choices:[string,string][]=CHEST_TYPES.map(type=>[base+'/'+(mode??'')+'/'+type,T(type)]);
    this.host.show(LAST_SLOT,T('selectBox'),T('pickBox'),[...choices,['leave',T('leave')]]);return;
   }
   if(!this.sign(kind,policy,auto,parts.slice(auto?2:1).join(':'),mode==='rotate'||mode==='both',first,reward as ChestType|undefined)){
    this.board();this.host.emit('notice',T('changed'));return;
   }
   this.host.emit(auto?'guild_run':'mercenary_log',T('accepted',{name:guildName(s.bounty!)}),{id:GUILD});
   return;
  }
  if(action==='journal'){
   if(s.bounty){this.host.emit('mercenary_log',undefined,{id:GUILD});return;}
   const signed=this.entries(),job=signed.find(c=>c.ready)??signed.find(c=>!c.paid)??signed[0];
   if(job)this.host.emit('mercenary_log',undefined,{id:job.id});
   else this.host.emit('journey_open');
   return;
  }
  const c=this.offers().find(c=>action===c.choice);
  if(!c){this.board();this.host.emit('notice',T('changed'));return;}
  if(c.signed){this.host.emit('mercenary_log',undefined,{id:c.id});return;}
  if(this.host.day(true)!==c.record.day){this.board();this.host.emit('notice',T('changed'));return;}
  s.receipts[c.id]=JSON.stringify(c.record);
  this.host.emit('mercenary_log',T('accepted',{name:c.name}),{id:c.id});
 }
}

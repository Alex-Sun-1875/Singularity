import {INN} from '../../navigation/common/FastTravel';
import {BOUNTY_KINDS,BOUNTY_POLICIES,BOUNTY_LEVEL,BOUNTY_LIMIT,bountyReady,bountyRoll,bountyTarget,bountyWanted,type BountyKind,type BountyPolicy} from '../../automation/common/Bounty';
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
import {campaignChapterReady} from '../../data/journey/CampaignStages';
import {chapterForArea} from '../../data/journey/ChapterJourney';
import {mercenaryText as T} from '../locales/MercenaryText';

export {INN};
export const BOARD='journey-board:S01-T1',MIRA='t1-mira';
export const GUILD='mercenary:guild',ROLL='mercenary:roll',RESULT='mercenary:result';
export function guildDestination(s:GameState){
 const b=s.bounty;if(!b)return;
 if(bountyReady(b))return {area:INN,point:AREAS[INN].objects.find(o=>o.id===MIRA)!,objectId:MIRA,label:T('mira')};
 const site=HUNT_ENCOUNTERS[b.area][b.site],target=(s.area===b.area?s.enemies:s.encounters[b.area])?.find(e=>e.id===bountyTarget(b));
 const point=target??site;
 return {area:b.area,point:{x:point.x,z:point.z},label:T(bountyWanted(b)?'outlaw':'wolf')};
}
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
 game:GameSession;near:(id:string)=>boolean;day:(commit?:boolean)=>number;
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
  if(this.s.progression.level>=BOUNTY_LEVEL)return [];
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
 guildOffers(){
  if(!this.host.near(BOARD))return [];
  const game=this.host.game,s=this.s,{serial,day}=game.bountyLedger(),level=s.progression.level;
  const routes=availableRoutes(game,AREAS);
  const cost=(id:string)=>routes.get(id)!.length*3+Math.abs(level-HUNTING_GROUNDS[id].level);
  const grounds=Array.from(routes.keys()).filter(id=>HUNTING_GROUNDS[id]?.level<=level&&HUNT_ENCOUNTERS[id]?.some(slot=>(slot.level??1)<=level)
    &&campaignChapterReady(s,chapterForArea(id))).sort((a,b)=>cost(a)-cost(b)||a.localeCompare(b));
  return BOUNTY_KINDS.flatMap((kind,i)=>{
   if(!grounds.length)return [];
   const area=grounds[i%grounds.length];
   const sites=HUNT_ENCOUNTERS[area].flatMap((slot,j)=>(slot.level??1)<=level?[j]:[]);
   const site=sites[equipmentRandomWord(s.seed,'guild:'+day+':'+serial+':'+kind)%sites.length];
   const token=[kind,day,serial,area,site].join(':');
   return [{kind,area,site,token}];
  });
 }
 private sign(kind:BountyKind,policy:BountyPolicy,continuous:boolean,token?:string){
  const s=this.s,game=this.host.game,{serial,records}=game.bountyLedger();
  if(s.bounty||s.progression.level<BOUNTY_LEVEL||records.length>=BOUNTY_LIMIT||!this.host.near(BOARD))return false;
  const offer=this.guildOffers().find(o=>o.kind===kind&&(!token||o.token===token));if(!offer)return false;
  this.host.day(true);
  s.bounty={kind,policy,continuous,area:offer.area,site:offer.site,serial:serial+1,level:s.progression.level,chapter:shopChapter(s),
   lucky:hasLuckyRing(s.equipment),phase:'track',remaining:60};
  this.host.changed();return true;
 }
 nextBounty(kind:BountyKind,policy:BountyPolicy,day:number){
  return day===this.host.game.bountyLedger().day&&this.sign(kind,policy,true);
 }
 progressBounty(dt:number){
  const s=this.s,b=s.bounty,game=this.host.game;
  if(!b||b.area!==s.area||bountyReady(b))return;
  if(b.phase==='pursuit'&&b.remaining>0)b.remaining=Math.max(0,b.remaining-dt);
  if(s.action&&b.remaining>0)return;
  if(b.phase==='track'){
   if(game.investigateBounty())this.host.emit('mercenary_progress',A(bountyWanted(b)?'bounty.intercept':'bounty.found'));
  }else if(game.finishBountyFight()){
   this.host.emit('mercenary_progress',b.phase==='pursuit'?A('bounty.chase',{roll:bountyRoll(s.seed,b).first.join('/')}):T('return'));
  }
 }
 board(){
  if(!this.host.near(BOARD))return;
  const rows:[string,string][]=this.offers().map(c=>[c.choice,c.title]);
  for(const o of this.guildOffers()){
   rows.push(['sign:'+o.token,T(o.kind==='wanted'?'takeWanted':'takeHunt')]);
   for(const policy of BOUNTY_POLICIES)rows.push(['run:'+policy+':'+o.token,T('run')]);
  }
  this.host.show(POSTINGS,T('board'),T('boardHelp'),[...rows,['journal',T('log')],['leave',T('leave')]]);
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
   this.host.show(DELIVER,T('mira'),T('turnIn',{name:T(bountyWanted(b)?'outlaw':'wolf')}),[
    ['roll',T('roll')],['other',T('other')],['leave',T('leave')]]);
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
  if(!d||!d.options.some(o=>o.id===action)||![POSTINGS,DELIVER,ROLL,RESULT].includes(d.id))return;
  s.dialogue=null;this.host.changed();
  if(action==='leave')return;
  if(!this.host.near(d.id===POSTINGS?BOARD:MIRA)){this.host.emit('notice',T('near'));return;}
  if(d.id===ROLL&&action==='claim'){
   const record=this.host.game.gems.settleBounty(this.host.day(true));
   if(!record){this.host.emit('notice',A('bounty.full'));return;}
   this.host.show(RESULT,T('settled'),bountyRewardText(s.seed,record),[['leave',T('done')]]);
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
   const auto=action.startsWith('run:'),parts=action.split(':'),policy=auto?parts[1] as BountyPolicy:'safe';
   const kind=parts[auto?2:1] as BountyKind;
   if(!this.sign(kind,policy,auto,parts.slice(auto?2:1).join(':'))){
    this.board();this.host.emit('notice',T('changed'));return;
   }
   this.host.emit(auto?'guild_run':'mercenary_log',T('accepted',{name:T(kind==='wanted'?'outlaw':'wolf')}),{id:GUILD});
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

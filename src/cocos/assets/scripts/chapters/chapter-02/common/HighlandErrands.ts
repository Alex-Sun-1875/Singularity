import type {AreaDef,InteractionDef,Point} from '../../../core/Contracts';
import type {GameState} from '../../../core/GameSession';
import {HUNT_ENCOUNTERS} from '../../../data/world/MonsterEcology';
import {CAMPAIGN_PHASES,HIGHLAND_ERRAND_XP} from '../../../data/progression/CampaignProgression';
import {remainingPlayerXp} from '../../../progression/common/Progression';
import {highlandErrandText as T,type HighlandErrandTextKey} from '../locales/HighlandErrandText';
import {HighlandPatrol,HIGHLAND_PATROL_DAILY,installHighlandPatrol,validateHighlandPatrol} from './HighlandPatrol';

type SiteLabel=HighlandErrandTextKey&`${'road'|'salvage'|'watch'}${0|1}`;
type Site={area:string;at:Point;label:SiteLabel};
type Errand={id:'road'|'salvage'|'watch';sites:readonly [Site,Site];hunt?:{quota:number;areas:readonly string[]}};
const ERRANDS:readonly Errand[]=[
 {id:'road',sites:[{area:'H02',at:{x:18,z:-23},label:'road0'},{area:'H06',at:{x:19,z:-21},label:'road1'}]},
 {id:'salvage',sites:[{area:'H04',at:{x:-33,z:-12},label:'salvage0'},{area:'H05',at:{x:22,z:-17},label:'salvage1'}]},
 {id:'watch',sites:[{area:'H04',at:{x:-21,z:-16},label:'watch0'},{area:'H04',at:{x:-32,z:18},label:'watch1'}],hunt:{quota:4,areas:['H04','H05']}},
];
export {HIGHLAND_ERRAND_XP};
export const HIGHLAND_ERRAND_BOARD={id:'highland-errand-board',area:'H01'};
export const HIGHLAND_ERRAND_DIALOGUE='highland-errand:board';
const ACTIVE='highland-errand:active',CLAIM='highland-errand:claim:',XP='highland-errand:xp:';
type Progress={id:Errand['id'];visited:number;kills:string[]};
const findErrand=(id:string)=>ERRANDS.find(errand=>errand.id===id);
const siteId=(id:string,index:number)=>`highland-errand-${id}-${index}`;
const parse=(value:unknown):Progress|null=>{
 if(typeof value!=='string')return null;
 try{return JSON.parse(value) as Progress;}catch{return null;}
};
const eligible=(s:GameState)=>s.progression.secondChapter&&s.progression.level>=11;
const isEarned=(s:GameState,day:number)=>s.receipts[CLAIM+day]!==undefined;
export const isHighlandErrand=(action:string)=>action==='highland_errand_board'||action==='highland_errand_site';

export function installHighlandErrands(areas:Record<string,AreaDef>){
 const put=(area:AreaDef,o:InteractionDef)=>{
  const clear=(p:Point)=>Math.abs(p.x)<area.width/2-4&&Math.abs(p.z)<area.depth/2-4
   &&![...area.obstacles,...area.buildings].some(b=>Math.abs(b.x-p.x)<b.width/2+1.4&&Math.abs(b.z-p.z)<b.depth/2+1.4)
   &&[...area.objects,...area.exits].every(other=>Math.hypot(p.x-other.x,p.z-other.z)>3.2);
  if(!clear(o)){
   const points=Array.from({length:96},(_,i)=>{
    const angle=i%16*Math.PI/8,radius=(Math.floor(i/16)+1)*3;
    return {x:o.x+Math.cos(angle)*radius,z:o.z+Math.sin(angle)*radius};
   });
   const position=points.find(clear);
   if(!position)throw new Error('No safe errand position '+o.id);
   Object.assign(o,position);
  }
  area.objects.push(o);
 };
 put(areas.H01,{id:HIGHLAND_ERRAND_BOARD.id,action:'highland_errand_board',label:T('board'),description:T('offers',{xp:HIGHLAND_ERRAND_XP}),x:-9,z:-21,radius:1.5});
 for(const errand of ERRANDS)for(const [index,site] of errand.sites.entries()){
  put(areas[site.area],{id:siteId(errand.id,index),action:'highland_errand_site',label:T(site.label),description:T(`${site.label}Detail`),radius:1.65,...site.at});
 }
 installHighlandPatrol(areas,put);
}

interface Host {
 state():GameState;day(commit?:boolean):number;safe():boolean;
 dialogue(id:string,title:string,body:string,options:[string,string][]):void;
 changed():void;experience(source:string,amount:number):boolean;
 treasure():void;forge(item:string,source:string):void;
 emit(type:string,text?:string,extra?:Record<string,unknown>):void;
}
export class HighlandErrands {
 constructor(private readonly host:Host){}
 readonly patrol=new HighlandPatrol({
  state:()=>this.s,safe:()=>this.host.safe(),changed:()=>this.host.changed(),
  dialogue:(id,title,text,options)=>this.host.dialogue(id,title,text,options),
  dailyReward:round=>this.claimPatrol(round),treasure:()=>this.host.treasure(),forge:(item,source)=>this.host.forge(item,source),
  emit:(type,text,extra)=>this.host.emit(type,text,extra),
 });
 private get s(){return this.host.state();}
 private get progress(){return parse(this.s.receipts[ACTIVE]);}
 private get day(){return this.host.day();}
 private get xp(){return Math.min(HIGHLAND_ERRAND_XP,remainingPlayerXp(this.s.progression));}
 private get offerText(){return this.xp?T('offers',{xp:this.xp}):T('offersCapped');}
 view(){
  if(!eligible(this.s))return null;
  const progress=this.progress,errand=progress&&findErrand(progress.id),done=isEarned(this.s,this.day);
  if(!progress||!errand)return {done,active:false,claimable:false,title:T('board'),text:done?T('done'):this.offerText,target:HIGHLAND_ERRAND_BOARD,hunt:false};
  if(progress.visited===2)return {done,active:true,claimable:!done,title:T(errand.id),text:this.xp?T('return',{xp:this.xp}):T('returnCapped'),target:HIGHLAND_ERRAND_BOARD,hunt:false};
  const hunt=!!errand.hunt&&progress.visited===1&&progress.kills.length<errand.hunt.quota;
  const site=errand.sites[progress.visited];
  return {
   done,active:true,claimable:false,title:T(errand.id),hunt,
   text:hunt?T('hunt',{count:progress.kills.length,total:errand.hunt!.quota}):T(site.label),
   target:{id:siteId(errand.id,progress.visited),area:site.area},
  };
 }
 visible(o:InteractionDef){
  const v=this.view();
  return !!v&&(o.id===HIGHLAND_ERRAND_BOARD.id||v.active&&v.target.id===o.id);
 }
 availability(o:InteractionDef){
  const v=this.view(),hunt=o.action==='highland_errand_site'&&v?.hunt,safe=this.host.safe();
  return {available:this.visible(o)&&safe&&!hunt,completed:false,readOnly:false,reason:!safe?T('unsafe'):v?.text??T('inactive'),confirmLabel:T(o.action==='highland_errand_board'?'board':'go')};
 }
 interact(o:InteractionDef){
  const v=this.view();
  if(!v||!this.availability(o).available)return;
  if(o.id===HIGHLAND_ERRAND_BOARD.id){this.showBoard();return;}
  const progress=this.progress!;
  this.s.receipts[ACTIVE]=JSON.stringify({...progress,visited:progress.visited+1});
  this.host.changed();this.host.emit('quest',T('visited'),{id:o.id});
 }
 private showBoard(select=false){
  const v=this.view();if(!v)return;
  const options:[string,string][]=[];
  if(v.claimable)options.push(['claim',T('claim')]);
  else if(select||!v.active&&!v.done){for(const errand of ERRANDS)if(errand.id!=='watch')options.push(['accept:'+errand.id,T('invite',{name:T(errand.id)})]);}
  else if(v.active&&!v.done){options.push(['go',T('go')],['change',T('change')]);}
  if(v.done||select||!v.active)options.push(['patrol',T(this.patrol.view()?'patrolContinue':'patrolAccept')]);
  options.push(['leave',T('leave')]);
  this.host.dialogue(HIGHLAND_ERRAND_DIALOGUE,T('board'),select?this.offerText:v.text,options);
 }
 choose(action:string){
  const v=this.view();
  if(!v||this.s.area!==HIGHLAND_ERRAND_BOARD.area||!this.host.safe()||!this.s.dialogue?.options.some(option=>option.id===action))return;
  this.s.dialogue=null;this.host.changed();
  if(action==='leave')return;
  if(action==='patrol'){
   if(v.active&&!v.done)delete this.s.receipts[ACTIVE];
   this.patrol.start();this.host.emit('highland_patrol_go');return;
  }
  if(v.done){this.showBoard();return;}
  if(action==='change'){this.showBoard(true);return;}
  if(action.startsWith('accept:')){
   const errand=findErrand(action.slice(7));if(!errand)return;
   this.s.receipts[ACTIVE]=JSON.stringify({id:errand.id,visited:0,kills:[]} satisfies Progress);
   this.host.changed();this.host.emit('quest',T('ready',{name:T(errand.id)}));this.showBoard();return;
  }
  if(action==='go'){this.host.emit('highland_errand_go');return;}
  if(action==='claim'&&v.claimable){
   const progress=this.progress!,day=this.host.day(true);
   const xp=this.xp;
   if(xp&&!this.host.experience(XP+day,xp)){this.showBoard();return;}
   this.s.receipts[CLAIM+day]=JSON.stringify({...progress,xp});
   delete this.s.receipts[ACTIVE];this.host.changed();this.host.emit('quest',xp?T('earned',{xp}):T('earnedCapped'));
  }
 }
 private claimPatrol(round:number){
  if(this.progress||isEarned(this.s,this.day))return 0;
  const day=this.host.day(true),xp=this.xp;
  if(xp&&!this.host.experience(XP+day,xp))return 0;
  this.s.receipts[HIGHLAND_PATROL_DAILY+day]=round;
  this.s.receipts[CLAIM+day]=JSON.stringify({patrol:true,xp});this.host.changed();return xp;
 }
 hunt(area:string,enemyId:string,cycle:number){
  this.patrol.hunt(area,enemyId,cycle);
  const progress=this.progress;
  if(!progress||progress.visited!==1)return;
  const errand=findErrand(progress.id),hunt=errand?.hunt;
  if(!hunt||progress.kills.length>=hunt.quota||!hunt.areas.includes(area))return;
  const proof=`${area}:${enemyId}:${cycle}`;
  if(progress.kills.includes(proof))return;
  progress.kills.push(proof);this.s.receipts[ACTIVE]=JSON.stringify(progress);this.host.changed();
  this.host.emit('quest',T('hunt',{count:progress.kills.length,total:hunt.quota}));
 }
}

export function validateHighlandErrands(s:GameState){
 validateHighlandPatrol(s);
 const fail=()=>{throw new Error('无效的山驿日常委托记录');};
 const spentKills=new Set<string>();
 const progressValid=(value:unknown,claimed:boolean)=>{
  const p=parse(value),errand=p&&findErrand(p.id);
  if(!eligible(s)||!p||!errand||!Number.isInteger(p.visited)||p.visited<0||p.visited>2||claimed&&p.visited!==2||!Array.isArray(p.kills))return false;
  if(errand.sites.slice(0,p.visited).some(site=>s.flags['visited:'+site.area]!==true))return false;
  const quota=errand.hunt?.quota??0;
  if(p.kills.length>quota||p.visited===0&&p.kills.length||p.visited===2&&p.kills.length!==quota||new Set(p.kills).size!==p.kills.length)return false;
  return p.kills.every(proof=>{
   const match=typeof proof==='string'&&proof.match(/^(H\d\d):(hunt-[^:]+):([1-9]\d{0,6})$/);
   if(!match)return false;
   const [,area,id,cycle]=match;
   return !!errand.hunt?.areas.includes(area)&&!!HUNT_ENCOUNTERS[area]?.some(slot=>slot.id===id)
    &&Number(s.receipts[`hunt-cycle:${area}:${id}`]??0)>=Number(cycle);
  });
 };
 for(const [key,value]of Object.entries(s.receipts)){
  if(key===ACTIVE){if(!progressValid(value,false))return fail();}
  else if(key.startsWith(CLAIM)){
   const day=key.slice(CLAIM.length),record=parse(value) as (Progress&{xp:number;patrol?:true})|null;
   if(!/^\d{1,7}$/.test(day)||String(Number(day))!==day||Number(day)>Number(s.receipts['battle:daily:day']??-1)
    ||!record||!Number.isInteger(record.xp)||record.xp<0||record.xp>HIGHLAND_ERRAND_XP||(s.progression.xpReceipts[XP+day]??0)!==record.xp
    ||record.xp<HIGHLAND_ERRAND_XP&&s.progression.level<CAMPAIGN_PHASES[1].endLevel)return fail();
   if(record.patrol===true){if(!s.receipts[HIGHLAND_PATROL_DAILY+day])return fail();continue;}
   if(!progressValid(value,true)||s.receipts[HIGHLAND_PATROL_DAILY+day]!==undefined)return fail();
   for(const proof of record.kills){if(spentKills.has(proof))return fail();spentKills.add(proof);}
  }
 }
 if(parse(s.receipts[ACTIVE])?.kills.some(proof=>spentKills.has(proof)))return fail();
 for(const key of Object.keys(s.progression.xpReceipts))if(key.startsWith(XP)&&s.receipts[CLAIM+key.slice(XP.length)]===undefined)return fail();
}

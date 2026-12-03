import type {AreaDef,InteractionDef,Point} from '../../../core/Contracts';
import type {GameState} from '../../../core/GameSession';
import {HUNT_ENCOUNTERS,HUNT_PACK_SIZE} from '../../../world/data/MonsterEcology';
import {highlandErrandText as T} from '../locales/HighlandErrandText';
import {HIGHLAND_PATROL_RING} from '../../../equipment/data/FieldQuestEquipment';
import {HIGHLAND_BLUEPRINT_CACHES,HIGHLAND_BLUEPRINT_PIECES,HIGHLAND_PATROL_RECORD} from '../data/HighlandBlueprints';
import {highlandBlueprintCount,nextHighlandBlueprintTrail} from '../../../treasure/common/TreasureRules';

// Connected surface hunting grounds, all reachable before the bridge boss.
export const HIGHLAND_PATROL_AREAS=['H04','H05','H14','H13','H12','H07','H15','H03','H11'] as const;
export const HIGHLAND_PATROL_STOPS=4;
export const HIGHLAND_PATROL_REPORT='highland-patrol:report';
export const HIGHLAND_PATROL_DAILY='highland-patrol:daily:';
export const HIGHLAND_PATROL_FORGE='highland-patrol:forge';
export const HIGHLAND_PATROL_BLUEPRINT_FORGE='highland-patrol:forge:blueprint';
export const HIGHLAND_PATROL_RECIPE_ROUNDS=64;
const LEGACY_RECIPE_ROUNDS=72;
const forgePost={id:'highland-patrol-forge-post',area:'S01-T3'};
const smithyForgeSource='highland-patrol:forge:stonebridge';
const forgeSources=[HIGHLAND_PATROL_FORGE,HIGHLAND_PATROL_BLUEPRINT_FORGE,smithyForgeSource];
type Leg={area:string;kills:Record<string,number>};
type Patrol={rounds:number;areas:string[];leg:Leg;cache:0|1|2};
type Put=(area:AreaDef,object:InteractionDef)=>void;
const postId=(area:string)=>'highland-patrol-post:'+area;
const cacheId=(area:string)=>'highland-patrol-cache:'+area;
const bonusRound=(rounds:number)=>(rounds+1)%4===0;
const inCircuit=(area:string)=>HIGHLAND_PATROL_AREAS.some(candidate=>candidate===area);
const parse=(value:unknown):Patrol|null=>{
 if(typeof value!=='string')return null;
 try{return JSON.parse(value) as Patrol;}catch{return null;}
};
let patrolAreas:Record<string,AreaDef>={};

export function installHighlandPatrol(areas:Record<string,AreaDef>,put:Put){
 patrolAreas=areas;
 for(const id of HIGHLAND_PATROL_AREAS){
  const area=areas[id],anchor=HUNT_ENCOUNTERS[id][0];
  const post:InteractionDef={id:postId(id),action:'highland_patrol_post',label:T('patrolPost'),description:T('patrolPostDetail'),x:anchor.x*.68,z:anchor.z*.68,radius:1.65};
  put(area,post);
  put(area,{id:cacheId(id),action:'highland_patrol_cache',label:T('patrolCache'),description:T('patrolCacheDetail'),x:post.x+Math.sign(-post.x||1)*19,z:post.z+Math.sign(-post.z||1)*14,radius:1.6});
 }
 areas[forgePost.area].objects.push({id:forgePost.id,action:'highland_patrol_forge',label:T('patrolForge'),description:T('patrolForgeDetail'),x:-2.3,z:-3.6,radius:1.65});
}

interface Host {
 state():GameState;safe():boolean;changed():void;
 dialogue(id:string,title:string,text:string,options:[string,string][]):void;
 dailyReward(round:number):number;treasure():void;forge(item:string,source:string):void;
 emit(type:string,text?:string,extra?:Record<string,unknown>):void;
}

export class HighlandPatrol {
 constructor(private readonly host:Host){}
 private get s(){return this.host.state();}
 private get record(){return parse(this.s.receipts[HIGHLAND_PATROL_RECORD]);}
 private write(record:Patrol){this.s.receipts[HIGHLAND_PATROL_RECORD]=JSON.stringify(record);this.host.changed();}
 private nextArea(from:string,used:readonly string[]){
  const at=HIGHLAND_PATROL_AREAS.findIndex(id=>id===from);
  const candidates=HIGHLAND_PATROL_AREAS.map((_,i)=>HIGHLAND_PATROL_AREAS[(at+1+i)%HIGHLAND_PATROL_AREAS.length]).filter(id=>id!==from&&!used.includes(id));
  const ready=(area:string)=>{
   const seen=area===this.s.area?this.s.enemies:this.s.encounters[area];
   if(!seen)return true;
   const soon=new Map<string,boolean>();
   for(const enemy of seen)if(enemy.packId&&enemy.hp<=0)soon.set(enemy.packId,(soon.get(enemy.packId)??true)&&(enemy.respawnAt??Infinity)<=this.s.time);
   return HUNT_ENCOUNTERS[area].filter(slot=>{
    const enemy=seen.find(value=>value.id===slot.id);
    return !enemy||enemy.hp>0||!!slot.packId&&soon.get(slot.packId)===true;
   }).length>=HUNT_PACK_SIZE;
  };
  return candidates.find(ready)??candidates[0];
 }
 start(){
  if(this.record)return;
  this.write({rounds:0,areas:[],leg:{area:this.nextArea('',[]),kills:{}},cache:0});
 }
 view(){
  const record=this.record;if(!record)return null;
  const {area,kills}=record.leg,done=Object.keys(kills).length,report=done===HUNT_PACK_SIZE;
  const treasure=report&&record.areas.length===HIGHLAND_PATROL_STOPS-1&&bonusRound(record.rounds)&&record.cache===1;
  const map=patrolAreas[area],point=map?.objects.find(object=>object.id===(treasure?cacheId(area):postId(area)));
  if(!point)return null;
  const params={round:record.rounds+1,leg:record.areas.length+1,stops:HIGHLAND_PATROL_STOPS,place:map.name,count:done,total:HUNT_PACK_SIZE};
  return {completed:record.rounds,area,report,treasure,text:T(treasure?'patrolSeek':report?'patrolReport':'patrolProgress',params),point};
 }
 target():{area:string;point:Point;label:string;objectId?:string;enemyId?:string}|null{
  const v=this.view(),record=this.record;if(!v||!record)return null;
  if(v.report)return {area:v.area,point:v.point,label:v.point.label,objectId:v.point.id};
  const slots=HUNT_ENCOUNTERS[v.area].filter(slot=>record.leg.kills[this.slot(slot.id,v.area)]===undefined);
  const p=this.s.player;
  const enemy=(v.area===this.s.area?this.s.enemies:[]).filter(e=>e.hp>0&&slots.some(slot=>slot.id===e.id)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  return {area:v.area,point:enemy??slots[0]??v.point,label:patrolAreas[v.area].name,enemyId:enemy?.id};
 }
 forgeView(){
  const record=this.record,object=patrolAreas[forgePost.area]?.objects.find(value=>value.id===forgePost.id);
  if(!record||!object)return null;
  const done=forgeSources.some(key=>this.s.receipts[key]===HIGHLAND_PATROL_RING),need=HIGHLAND_PATROL_RECIPE_ROUNDS;
  const count=(leg:number)=>Math.min(need,record.rounds+Number(record.areas.length>leg));
  const counts=done?[0,0,0]:[count(0),count(1),count(HIGHLAND_PATROL_STOPS-1)];
  const blueprints=highlandBlueprintCount(this.s),total=HIGHLAND_BLUEPRINT_PIECES.length;
  return {done,ready:!done&&record.rounds>=need&&blueprints===total,area:forgePost.area,object,counts,blueprints,text:done?T('patrolForged'):T('patrolMaterials',{iron:counts[0],etching:counts[1],core:counts[2],need,blueprints,total})};
 }
 visible(o:InteractionDef){
  if(o.id===forgePost.id)return !!this.record;
  const v=this.view();if(!v?.report)return false;
  return o.id===postId(v.area)||v.treasure&&o.id===cacheId(v.area);
 }
 availability(o:InteractionDef){
  const safe=this.host.safe();
  return {available:safe&&this.visible(o),completed:false,readOnly:false,reason:safe?this.view()?.text??T('inactive'):T('unsafe'),confirmLabel:o.label};
 }
 interact(o:InteractionDef){
  const record=this.record;if(!record||!this.availability(o).available)return;
  if(o.id===forgePost.id){
   const forge=this.forgeView()!,options:[string,string][]=[];
   if(forge.ready)options.push(['craft',T('patrolCraft')]);
   else if(!forge.done&&nextHighlandBlueprintTrail(this.s))options.push(['blueprint',T('patrolBlueprintJournal')]);
   options.push(['leave',T('leave')]);
   this.host.dialogue(HIGHLAND_PATROL_FORGE,T('patrolForge'),forge.text,options);return;
  }
  if(o.action==='highland_patrol_cache'){
   record.cache=2;this.write(record);this.host.treasure();this.host.emit('quest',T('patrolFound'));return;
  }
  const final=record.areas.length===HIGHLAND_PATROL_STOPS-1,options:[string,string][]=[];
  if(final&&bonusRound(record.rounds)&&record.cache<2)options.push([record.cache?'cache':'trace',T(record.cache?'patrolGoCache':'patrolTrace')]);
  options.push(['report',T(final?'patrolFinish':'patrolNext')],['leave',T('leave')]);
  this.host.dialogue(HIGHLAND_PATROL_REPORT,T('patrolPost'),this.view()!.text,options);
 }
 choose(action:string){
  if(this.s.dialogue?.id===HIGHLAND_PATROL_FORGE){
   const forge=this.forgeView();
   if(action==='leave'){this.s.dialogue=null;this.host.changed();return;}
   if(!forge||this.s.area!==forge.area||Math.hypot(this.s.player.x-forge.object.x,this.s.player.z-forge.object.z)>1.35||!this.host.safe()||!this.s.dialogue.options.some(option=>option.id===action))return;
   this.s.dialogue=null;this.host.changed();
   if(action==='blueprint'){
    const trail=nextHighlandBlueprintTrail(this.s);
    if(trail)this.host.emit('highland_blueprint_journal',undefined,{id:trail.id});
    return;
   }
   if(action==='craft'&&forge.ready){
    this.s.receipts[smithyForgeSource]=HIGHLAND_PATROL_RING;
    this.host.forge(HIGHLAND_PATROL_RING,smithyForgeSource);this.host.changed();
   }
   return;
  }
  const record=this.record,v=this.view(),dialogue=this.s.dialogue;
  if(!record||!v?.report||this.s.area!==v.area||!this.host.safe()||!dialogue?.options.some(option=>option.id===action))return;
  this.s.dialogue=null;this.host.changed();
  if(action==='trace'){record.cache=1;this.write(record);this.host.emit('quest',T('patrolSeek',{round:record.rounds+1,place:patrolAreas[v.area].name}));return;}
  if(action==='cache'){this.host.emit('highland_patrol_go');return;}
  if(action!=='report')return;
  const areas=[...record.areas,v.area],final=areas.length===HIGHLAND_PATROL_STOPS;
  const nextArea=this.nextArea(v.area,final?[]:areas),rounds=record.rounds+Number(final);
  this.write({rounds,areas:final?[]:areas,leg:{area:nextArea,kills:{}},cache:0});
  const xp=final?this.host.dailyReward(rounds):0;
  this.host.emit('quest',T(final?'patrolRoundDone':'patrolLegDone',{round:rounds,place:patrolAreas[nextArea].name}));
  if(xp)this.host.emit('quest',T('earned',{xp}));
  this.host.emit('highland_patrol_go');
  if(final&&HIGHLAND_BLUEPRINT_CACHES.some(cache=>cache.round===rounds))this.host.emit('quest',T('patrolBlueprintLead'));
 }
 private slot(enemyId:string,area:string){return enemyId.slice(`hunt-${area}-`.length);}
 hunt(area:string,enemyId:string,cycle:number){
  const record=this.record;if(!record||area!==record.leg.area||Object.keys(record.leg.kills).length>=HUNT_PACK_SIZE)return;
  if(!HUNT_ENCOUNTERS[area].some(enemy=>enemy.id===enemyId))return;
  const slot=this.slot(enemyId,area);
  if(record.leg.kills[slot]!==undefined)return;
  record.leg.kills[slot]=cycle;this.write(record);
  this.host.emit('quest',this.view()!.text);
 }
}

export const isHighlandPatrol=(action:string)=>action==='highland_patrol_post'||action==='highland_patrol_cache'||action==='highland_patrol_forge';
export const isHighlandPatrolDialogue=(id:string)=>id===HIGHLAND_PATROL_REPORT||id===HIGHLAND_PATROL_FORGE;
export const isHighlandForgeSource=(source:string)=>forgeSources.includes(source);
export const validHighlandForgeSource=(s:GameState,id:string,source:string)=>isHighlandForgeSource(source)&&id===HIGHLAND_PATROL_RING&&s.receipts[source]===id;

export function validateHighlandPatrol(s:GameState){
 const invalid=()=>{throw new Error('无效的高地巡猎记录');};
 const stored=s.receipts[HIGHLAND_PATROL_RECORD],record=parse(stored);
 if(stored!==undefined){
  if(!record||!s.progression.secondChapter||!Number.isSafeInteger(record.rounds)||record.rounds<0||!Array.isArray(record.areas)||record.areas.length>=HIGHLAND_PATROL_STOPS
   ||new Set(record.areas).size!==record.areas.length||record.areas.some(area=>!inCircuit(area)||s.flags['visited:'+area]!==true)
   ||!record.leg||!inCircuit(record.leg.area)||record.areas.includes(record.leg.area)||!record.leg.kills||typeof record.leg.kills!=='object'||Array.isArray(record.leg.kills)
   ||![0,1,2].includes(record.cache))return invalid();
  const kills=Object.entries(record.leg.kills),area=record.leg.area;
  if(kills.length>HUNT_PACK_SIZE||kills.length&&s.flags['visited:'+area]!==true||record.cache>0&&(!bonusRound(record.rounds)||kills.length!==HUNT_PACK_SIZE||record.areas.length!==HIGHLAND_PATROL_STOPS-1))return invalid();
  for(const [slot,cycle]of kills){
   const id=`hunt-${area}-${slot}`;
   if(!Number.isSafeInteger(cycle)||cycle<1||!HUNT_ENCOUNTERS[area].some(enemy=>enemy.id===id)||Number(s.receipts[`hunt-cycle:${area}:${id}`]??0)<cycle)return invalid();
  }
 }
 for(const [key,value]of Object.entries(s.receipts))if(key.startsWith(HIGHLAND_PATROL_DAILY)){
  const day=key.slice(HIGHLAND_PATROL_DAILY.length);
  if(!record||!/^(0|[1-9]\d{0,6})$/.test(day)||Number(day)>Number(s.receipts['battle:daily:day']??-1)||typeof value!=='number'||!Number.isSafeInteger(value)||value<1||value>record.rounds||s.receipts['highland-errand:claim:'+day]===undefined)return invalid();
 }
 const claimed=forgeSources.filter(source=>s.receipts[source]!==undefined);
 if(claimed.length>1)return invalid();
 for(const source of claimed){
  const needsBlueprint=source!==HIGHLAND_PATROL_FORGE,rounds=needsBlueprint?HIGHLAND_PATROL_RECIPE_ROUNDS:LEGACY_RECIPE_ROUNDS;
  const craftingArea=source===smithyForgeSource?forgePost.area:'H03';
  if(!record||record.rounds<rounds||s.flags['visited:'+craftingArea]!==true||s.receipts[source]!==HIGHLAND_PATROL_RING||s.receipts[`grant:${source}:${HIGHLAND_PATROL_RING}`]!==true||needsBlueprint&&highlandBlueprintCount(s)!==HIGHLAND_BLUEPRINT_PIECES.length)return invalid();
 }
}

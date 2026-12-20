import {MERCHANTS} from '../../data/equipment/Equipment';
import {SHOP_SERVICES} from '../../data/trading/Shops';
import {isChainwellGuard} from '../../data/chapters/chapter-02/bosses/chainwell-warden/ChainwellTriad';
import {freshEnemyState,type EnemyState,type GameState} from '../../core/GameSession';
import type {EnemySpawn} from '../../core/Contracts';
import {AREAS} from '../../data/world/WorldData';
import {HUNT_ENCOUNTERS,HUNT_RESPAWN_DISTANCE} from '../../data/world/MonsterEcology';

interface OrdinaryEnemyRecord {
 id:string;
 spawn?:EnemySpawn;
 defeated?:true;
 diedAt?:number;
 respawnCount?:number;
}

const durableEnemy=(enemy:EnemyState)=>!!enemy.bossId||isChainwellGuard(enemy.id);
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype;
const definition=(area:string,id:string)=>AREAS[area]?.enemies.find(enemy=>enemy.id===id)??HUNT_ENCOUNTERS[area]?.find(enemy=>enemy.id===id);
const spawnFields=['kind','contentId','templateId','level','respawnSeconds','packId','trainingDummy','trainingAttacks','trainingEnemy'] as const;

function ordinaryRecord(area:string,enemy:EnemyState):OrdinaryEnemyRecord{
 const authored=definition(area,enemy.id),record:OrdinaryEnemyRecord={id:enemy.id};
 if(!authored||authored.bossId||spawnFields.some(field=>authored[field]!==enemy[field])){
  // Dynamic squads retain their last safe position and authored spawn details.
  const {id,kind,level,templateId,contentId,respawnSeconds,packId,trainingDummy,trainingAttacks,trainingEnemy}=enemy;
  record.spawn={id,kind,level,templateId,contentId,respawnSeconds,packId,trainingDummy,trainingAttacks,trainingEnemy,x:authored?.x??enemy.x,z:authored?.z??enemy.z,hp:enemy.maxHp};
 }
 if(enemy.hp<=0){record.defeated=true;record.diedAt=enemy.diedAt;}
 if(enemy.respawnCount)record.respawnCount=enemy.respawnCount;
 return record;
}

function restoreEnemy(area:string,value:unknown):EnemyState{
 if(!object(value))throw new Error('Invalid saved encounter');
 if(typeof value.bossId==='string'&&value.bossId||typeof value.id==='string'&&isChainwellGuard(value.id))return value as unknown as EnemyState;
 if(typeof value.id!=='string'||value.defeated!==undefined&&value.defeated!==true)throw new Error('Invalid saved enemy');
 const {id,defeated,diedAt,respawnCount,spawn}=value as unknown as OrdinaryEnemyRecord;
 const base=spawn??definition(area,id);
 if(!base||base.id!==id||base.bossId)throw new Error('Missing enemy spawn');
 const spawnState=Object.fromEntries(Object.entries(base).filter(([,field])=>field!==undefined)) as unknown as EnemySpawn;
 const enemy=freshEnemyState(spawnState);
 if(defeated){enemy.hp=0;enemy.phase='dead';if(diedAt!==undefined)enemy.diedAt=diedAt;}
 if(respawnCount!==undefined)enemy.respawnCount=respawnCount;
 return enemy;
}

/** Disk snapshots keep durable progress. Full in-memory snapshots still support rollback. */
export function encodeJourneySnapshot(state:Readonly<GameState>){
 const {enemies,encounters,action,dialogue,projectiles,fireZones,barrels,enemyHazards,combat,...journey}=state;
 const {casts,engagement,statuses,buffs,...equipmentCombat}=combat;
 const bossIds=new Set(enemies.filter(durableEnemy).map(enemy=>enemy.id));
 return {
  ...journey,
  combat:{
   ...equipmentCombat,
   statuses:Object.fromEntries(Object.entries(statuses).filter(([id])=>bossIds.has(id))),
   buffs:Object.fromEntries(Object.entries(buffs).filter(([key])=>!key.startsWith('aggro:')||bossIds.has(key.slice(6)))),
  },
  enemyHazards:enemyHazards.filter(hazard=>bossIds.has(hazard.ownerId)),
  encounters:Object.fromEntries(Object.entries(encounters).map(([area,roster])=>[
   area,roster.map(enemy=>durableEnemy(enemy)?enemy:ordinaryRecord(area,enemy)),
  ])),
 };
}

// The first escort build used six panorama IDs and incompatible world coordinates.
// Migrate compressed saves before resolving ordinary enemies against the authored slots.
// The previous campaign has its own store and never enters this migration.
const panoramaAreas:Record<string,string>={S31:'S01',S32:'S02',S33:'S19',S34:'S07',S35:'S10',S36:'S09'};
function rehomeEscort(payload:unknown):unknown{
 if(!object(payload)||!object(payload.encounters)||!object(payload.receipts)||payload.receipts['campaign:egg-road:v2']!==true
  ||!Object.keys(payload.encounters).some(id=>Object.prototype.hasOwnProperty.call(panoramaAreas,id)))return payload;
 const rename=(s:string)=>s.replace(/(^|[:-])(S3[1-6])(?=$|[:-])/g,(_,prefix,id)=>prefix+panoramaAreas[id]);
 const mapped=(table:unknown,values=false)=>{
  if(!object(table))return table;
  return Object.fromEntries(Object.entries(table).map(([key,value])=>[rename(key),values&&typeof value==='string'?rename(value):value]));
 };
 const landing=(point:unknown)=>{
  if(!object(point)||typeof point.area!=='string'||!Object.prototype.hasOwnProperty.call(panoramaAreas,point.area))return point;
  const area=panoramaAreas[point.area];
  return {...point,area,...AREAS[area].spawn};
 };
 const encounters=Object.fromEntries(Object.entries(payload.encounters).map(([area,list])=>{
  if(!Array.isArray(list))throw Error('Invalid saved encounter');
  return [rename(area),list.map(record=>{
   if(!object(record)||typeof record.id!=='string')return record;
   const id=rename(record.id),slot=definition(rename(area),id);
   if(!object(record.spawn))return {...record,id};
   const spawn={...record.spawn,id};
   if(slot)Object.assign(spawn,slot);
   return {...record,id,spawn};
  })];
 }));
 const receipts=mapped(payload.receipts,true) as Record<string,unknown>;
 for(const key of ['pet:chapter-entry','mercenary:trail','mercenary:watch','mercenary:sweep']){
  const raw=receipts[key];
  if(typeof raw!=='string')continue;
  const entry=JSON.parse(raw);
  if(object(entry)&&typeof entry.area==='string')receipts[key]=JSON.stringify({...entry,area:rename(entry.area)});
 }
 const area=typeof payload.area==='string'?rename(payload.area):payload.area;
 const player=area!==payload.area&&typeof area==='string'&&object(payload.player)?{...payload.player,...AREAS[area].spawn}:payload.player;
 const groundLoot=Array.isArray(payload.groundLoot)?payload.groundLoot.map(item=>{
  const drop=landing(item);
  return object(drop)&&typeof drop.source==='string'?{...drop,source:rename(drop.source)}:drop;
 }):payload.groundLoot;
 const bounty=payload.bounty;
 return {...payload,area,player,encounters,receipts,groundLoot,checkpoint:landing(payload.checkpoint),flags:mapped(payload.flags),
  dropRolls:mapped(payload.dropRolls),provenance:mapped(payload.provenance,true),
  ...(object(bounty)&&typeof bounty.area==='string'?{bounty:{...bounty,area:rename(bounty.area)}}:{})};
}

export function decodeJourneySnapshot(payload:unknown):unknown{
 const value=rehomeEscort(payload);
 if(!object(value)||!object(value.encounters)||!object(value.combat)||typeof value.area!=='string')throw new Error('Invalid journey snapshot');
 const encounters=Object.fromEntries(Object.entries(value.encounters).map(([area,roster])=>{
  if(!Array.isArray(roster)||roster.length>200)throw new Error('Invalid saved encounter');
  return [area,roster.map(enemy=>restoreEnemy(area,enemy))] as const;
 }));
 // Indoor traders have independent stock. A journey started before those
 // counters existed has none of their keys. Never refill a used counter.
 let merchantStock=value.merchantStock;
 const counters=Object.keys(SHOP_SERVICES).filter(id=>SHOP_SERVICES[id].area.startsWith('room-'));
 if(object(merchantStock)&&counters.every(id=>!Object.prototype.hasOwnProperty.call(merchantStock,id))){
  merchantStock={...merchantStock,...Object.fromEntries(counters.map(id=>[id,{...MERCHANTS[id].stock}]))};
 }
 return {...value,merchantStock,encounters,enemies:encounters[value.area]??[],combat:{...value.combat,casts:[]},action:null,dialogue:null,projectiles:[],fireZones:[],barrels:[]};
}

/** A reload starts fresh ordinary encounters. Fixed kills keep their progress. */
export function refreshReloadedEncounters(state:GameState):void{
 const {area,player,time}=state;
 const active=state.encounters[area]??state.enemies;
 const deferred=new Set<string>();
 for(const enemy of active){
  if(enemy.hp>0||enemy.bossId||!enemy.packId)continue;
  const spawn=definition(area,enemy.id)??enemy;
  if(Math.hypot(player.x-spawn.x,player.z-spawn.z)<HUNT_RESPAWN_DISTANCE)deferred.add(enemy.packId);
 }
 for(const [id,roster] of Object.entries({...state.encounters,[area]:active})){
  const refreshed=roster.map(enemy=>{
   if(durableEnemy(enemy))return enemy;
   const reset=restoreEnemy(id,ordinaryRecord(id,enemy));
   if(reset.hp>0||!reset.respawnSeconds)return reset;
   if(id===area&&reset.packId&&deferred.has(reset.packId)){
    reset.respawnAt=time;
    return reset;
   }
   // A new life starts after the previous one has settled. Old floor drops and receipts keep their original cycle.
   if(reset.diedAt!==undefined)reset.respawnCount=(reset.respawnCount??0)+1;
   reset.hp=reset.maxHp;reset.phase='idle';delete reset.diedAt;
   return reset;
  });
  if(id===area)state.enemies=refreshed;
  if(id in state.encounters)state.encounters[id]=refreshed;
 }
 const bossIds=new Set(state.enemies.filter(durableEnemy).map(enemy=>enemy.id));
 state.enemyHazards=state.enemyHazards.filter(hazard=>bossIds.has(hazard.ownerId));
 for(const enemy of state.enemies)if(!durableEnemy(enemy)){
  delete state.combat.statuses[enemy.id];
  delete state.combat.buffs['aggro:'+enemy.id];
 }
 delete state.combat.engagement;
}

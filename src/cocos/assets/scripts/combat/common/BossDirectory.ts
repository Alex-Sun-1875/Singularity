import {BOSS_LEVEL_WINDOW,BOSS_NOTICE_SECONDS,BOSS_LOOT_NOTICE_SECONDS,BOSS_NOTICE_GAP_SECONDS} from '../../data/combat/CombatParameters';
export {BOSS_LEVEL_WINDOW,BOSS_NOTICE_SECONDS};
import {chainwellTarget} from '../../data/chapters/chapter-02/bosses/chainwell-warden/ChainwellTriad';
import type {AreaDef,EnemySpawn,Point,WorldQuery} from '../../core/Contracts';
import type {GameSession,EnemyState} from '../../core/GameSession';
import type {NavigationTarget} from '../../automation/common/Automation';
import {availableRoute,enemyApproachPath} from '../../automation/common/AutomationRoute';
import {playableArea} from '../../data/journey/ChapterJourney';
import {bossKind,BOSS_NOTICE_RANGE} from './BossAwareness';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../../data/campaign/Campaign';
import {peacefulBossRetired} from '../../campaign/common/PeacefulBosses';
import {HUNT_ENCOUNTERS,HUNT_RESPAWN_DISTANCE} from '../../data/world/MonsterEcology';
import type {BossDiceView} from '../../equipment/common/BossLoot';

export type BossAvailability='unseen'|'alive'|'cooldown'|'ready'|'waiting';
export interface BossEntry {
 key:string;area:string;spawn:EnemySpawn;name:string;kind:'boss'|'elite';level:number;
 place:string;state:BossAvailability;remaining:number;cycle:number;followed:boolean;refreshedAt:number;
 enemy?:EnemyState;
}
/** Type first, actual refresh time second, level third; identity breaks exact ties. */
export const compareBossEntries=(a:BossEntry,b:BossEntry)=>Number(b.kind==='boss')-Number(a.kind==='boss')||b.refreshedAt-a.refreshedAt||b.level-a.level||(a.key<b.key?-1:a.key>b.key?1:0);
type LootNotice={kind:'loot';dice:BossDiceView};
type BossAvailabilityNotice={kind:'boss';key:string;token:string;cycle:number;ready:boolean};
type QueuedNotice=BossAvailabilityNotice|LootNotice;
export type BossFieldNotice={kind:'boss';entry:BossEntry;ready:boolean}|LootNotice;
const metres=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const bossClock=(seconds:number)=>{const whole=Math.max(0,Math.ceil(seconds));return `${String(Math.floor(whole/60)).padStart(2,'0')}:${String(whole%60).padStart(2,'0')}`;};

/** Reads authored content and existing saved clocks; never spawns or heals an enemy. */
export class BossDirectory {
 readonly roster:{key:string;area:string;spawn:EnemySpawn}[];
 private session:GameSession|undefined;
 private scanIn=0;
 private pending:QueuedNotice[]=[];
 private current:QueuedNotice|null=null;
 private noticeElapsed=0;
 private noticeGap=0;
 private noticedLoot=new Set<string>();
 private waitingLoot:readonly string[]=[];
 private entries:BossEntry[]=[];
 constructor(private readonly areas:Record<string,AreaDef>){
  this.roster=Object.values(areas).filter(a=>playableArea(a.id)).flatMap(a=>a.enemies.filter(e=>bossKind(e)).map(spawn=>({key:`${a.id}/${spawn.id}`,area:a.id,spawn})));
 }
 get count(){return this.entries.length;}
 get lootNoticeSource(){return this.current?.kind==='loot'?this.current.dice.source:undefined;}
 list(game:GameSession):BossEntry[]{
  const s=game.state;
  return this.roster.flatMap(({key,area,spawn})=>{
   if(peacefulBossRetired(s,spawn.id))return [];
   const enemy=chainwellTarget(s.area===area?s.enemies:s.encounters[area]??[],spawn.id),level=enemy?.level??spawn.level??1;
   // A visit, first sighting or suppressed hunting spawn is not a previous defeat.
   const cleared=s.receipts[`kill:${area}:${spawn.id}`]===true||(spawn.respawnSeconds?Number(s.receipts[`hunt-cycle:${area}:${spawn.id}`]??0)>0:!!spawn.bossId&&s.flags[`boss_defeated:${spawn.bossId}`]===true);
   if(!cleared||Math.abs(level-s.progression.level)>BOSS_LEVEL_WINDOW)return [];
   const defeated=enemy?enemy.hp<=0:cleared;
   const remaining=defeated?(spawn.respawnSeconds?Math.max(0,Math.ceil((enemy?.respawnAt??s.time)-s.time)):Math.ceil(game.bossLoot.view(spawn.bossId).remaining)):0;
   const state:BossAvailability=!defeated?enemy?'alive':'unseen':remaining?'cooldown':spawn.respawnSeconds?'waiting':'ready';
   const refreshedAt=state==='ready'?Number(s.receipts[`boss:v3:ready:${spawn.bossId}`]??0):enemy?.spawnedAt??0;
   return [{key,area,spawn,enemy,level,remaining,state,refreshedAt,cycle:enemy?.respawnCount??0,
    name:(CAMPAIGN_ENEMY_TEMPLATES[spawn.bossId??spawn.templateId??'']?.name??'灰披队长').split('·').pop()!,kind:bossKind(spawn)!,place:this.areas[area].name,followed:s.receipts[`boss-ui:follow:${key}`]===true}];
  }).sort(compareBossEntries);
 }
 find(game:GameSession,key:string){return this.list(game).find(e=>e.key===key);}
 follow(game:GameSession,key:string){const row=this.find(game,key);if(row)game.setBossPreference(key,!row.followed);}
 navigation(game:GameSession,key:string,world?:WorldQuery):NavigationTarget|null {
  const row=this.find(game,key);if(!row||availableRoute(game,this.areas,row.area)===null)return null;
  const area=this.areas[row.area],target={area:row.area,label:row.name,bossKey:key,enemyId:row.spawn.id};
  // Resolve the actual approach against destination geometry after loading.
  if(game.state.area!==row.area)return {...target,point:area.spawn};
  if(row.state==='alive'&&row.enemy){
   const enemy=row.enemy;
   if(world?.path&&!enemyApproachPath(game,world,enemy,true).length)return null;
   return {...target,point:{x:enemy.x,z:enemy.z},bossLife:enemy.respawnCount??0};
  }
  if(!row.spawn.respawnSeconds){
   const entry=area.objects.find(o=>o.action==='growing_rematch'&&o.eventId===row.spawn.id);
   return entry&&game.interactionVisible(entry)?{...target,point:entry,objectId:entry.id}:null;
  }
  const p=game.state.player,origin=row.spawn;
  const pack=(HUNT_ENCOUNTERS[row.area]??[]).filter(slot=>slot.packId===origin.packId);
  const clear=(q:Point)=>(pack.length?pack:[origin]).every(slot=>metres(q,slot)>=HUNT_RESPAWN_DISTANCE+1);
  if(clear(p))return {...target,point:{x:p.x,z:p.z}};
  const angle=Math.atan2(p.z-origin.z,p.x-origin.x),radii=[2,5,10].map(extra=>HUNT_RESPAWN_DISTANCE+extra);
  for(const radius of radii)for(const offset of [0,1,-1,2,-2,3,-3,4]){
   const a=angle+offset*Math.PI/4,point={x:origin.x+Math.cos(a)*radius,z:origin.z+Math.sin(a)*radius};
   if(Math.abs(point.x)>area.width/2-1||Math.abs(point.z)>area.depth/2-1)continue;
   if(!clear(point)||world?.path&&!world.path(p,point).length)continue;
   return {...target,point};
  }
  return null;
 }
 update(game:GameSession,dt:number,visible:boolean):BossFieldNotice|null {
  if(this.session!==game){
   this.session=game;this.scanIn=0;this.pending=[];this.current=null;this.entries=[];
   this.noticeElapsed=0;this.noticeGap=0;this.noticedLoot.clear();this.waitingLoot=[];
  }
  this.syncLootNotices(game);
  dt=Math.max(0,dt);
  this.scanIn-=dt;
  if(this.scanIn<=0){
   this.scanIn=.5;this.entries=this.list(game);
   for(const row of this.entries){
    const ready=row.state==='ready',actual=row.state==='alive'&&row.area===game.state.area&&!!row.enemy&&(row.followed||metres(row.enemy,game.state.player)<=BOSS_NOTICE_RANGE);
    if(!ready&&!actual)continue;
    const token=`${ready?'ready':'alive'}:${row.cycle}`;
    if(game.state.receipts[`boss-ui:noticed:${row.key}`]===token)continue;
    if(this.current?.kind==='boss'&&this.current.key===row.key&&this.current.token===token)continue;
    if(this.pending.some(n=>n.kind==='boss'&&n.key===row.key&&n.token===token))continue;
    this.pending.push({kind:'boss',key:row.key,token,cycle:row.cycle,ready});
   }
   this.pending=this.pending.filter(n=>n.kind==='loot'||!!this.bossEntryForNotice(n));
  }
  if(!visible)return null;
  // Time spent in dialogs, in the background or unable to interact does not consume the gap.
  if(this.noticeGap>0){
   if(!game.canApproachInteraction())return null;
   this.noticeGap=Math.max(0,this.noticeGap-dt);
   if(this.noticeGap>0)return null;
  }
  if(this.current){
   const view=this.noticeView(this.current);
   if(view){
    if(view.kind==='loot'&&!game.canApproachInteraction())return null;
    this.noticeElapsed+=dt;
    if(this.noticeElapsed<(view.kind==='loot'?BOSS_LOOT_NOTICE_SECONDS:BOSS_NOTICE_SECONDS))return view;
   }
   this.current=null;
  }
  while(this.pending.length){
   const next=this.pending[0],view=this.noticeView(next);
   if(view?.kind==='loot'&&!game.canApproachInteraction())return null;
   this.pending.shift();
   if(!view)continue;
   this.current=next;this.noticeElapsed=0;
   if(next.kind==='boss')game.rememberBossNotice(next.key,next.token);
   return view;
  }
  return null;
 }
 private syncLootNotices(game:GameSession){
  const waiting=game.bossLoot.waitingDice;
  if(this.waitingLoot!==waiting){
   // Claims replace the list. Drop stale entries so they cannot resurface after the gap.
   this.waitingLoot=waiting;
   for(const source of this.noticedLoot)if(!waiting.includes(source))this.noticedLoot.delete(source);
   this.pending=this.pending.filter(n=>n.kind==='boss'||waiting.includes(n.dice.source));
  }
  for(const source of waiting){
   if(this.noticedLoot.has(source))continue;
   this.noticedLoot.add(source);
   const dice=game.bossLoot.diceView(source);
   if(dice&&!dice.claimed)this.pending.push({kind:'loot',dice});
  }
 }
 private bossEntryForNotice(notice:BossAvailabilityNotice){
  const row=this.entries.find(e=>e.key===notice.key);
  if(row&&row.cycle===notice.cycle&&(notice.ready?row.state==='ready':row.state==='alive'&&row.area===this.session?.state.area))return row;
 }
 private noticeView(notice:QueuedNotice):BossFieldNotice|null {
  if(notice.kind==='loot')return this.waitingLoot.includes(notice.dice.source)?notice:null;
  const entry=this.bossEntryForNotice(notice);
  return entry?{kind:'boss',entry,ready:notice.ready}:null;
 }
 dismiss(key:string){
  const current=this.current;
  if(!current||(current.kind==='loot'?current.dice.source:current.key)!==key)return false;
  this.current=null;this.noticeGap=BOSS_NOTICE_GAP_SECONDS;return true;
 }
 deferLoot(game:GameSession,source:string){
  if(this.session!==game)return;
  const dice=game.bossLoot.diceView(source);
  if(!dice||dice.claimed)return;
  this.pending=this.pending.filter(n=>n.kind==='boss'||n.dice.source!==source);
  this.noticedLoot.add(source);this.pending.push({kind:'loot',dice});
 }
}

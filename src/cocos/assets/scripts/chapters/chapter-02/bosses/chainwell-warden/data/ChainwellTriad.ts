import type {EnemySpawn} from '../../../../../core/Contracts';
import type {EnemyState,GameState} from '../../../../../core/GameSession';

export const CHAINWELL_LEADER='side-boss-orders';
export const CHAINWELL_ARCHER='CHAINWELL_ARCHER';
export const CHAINWELL_MAGE='CHAINWELL_MAGE';
// Fixed equilateral opening, with the warrior at the forward vertex.
const halfSide=4.5,depth=halfSide*Math.sqrt(3);
const wing=[
 {id:'chainwell-archer',templateId:CHAINWELL_ARCHER,kind:'archer',x:halfSide,z:depth},
 {id:'chainwell-mage',templateId:CHAINWELL_MAGE,kind:'raider',x:-halfSide,z:depth},
] as const;
export const isChainwellGuard=(id:string)=>id===CHAINWELL_LEADER||id===wing[0].id||id===wing[1].id;

/** The quest, directory, loot and retry use the original encounter ID throughout. */
export function chainwellTarget(enemies:EnemyState[],id:string|undefined){
 const target=enemies.find(e=>e.id===id);
 return id===CHAINWELL_LEADER&&target&&target.hp<=0
  ?enemies.find(e=>isChainwellGuard(e.id)&&e.hp>0)??target:target;
}

export function deployChainwellGuards(s:GameState,spawn:(e:EnemySpawn)=>EnemyState){
 if(s.area!=='U1-09')return;
 const leader=s.enemies.find(e=>e.id===CHAINWELL_LEADER);
 if(!leader||leader.hp<=0)return;
 const home=leader.bossHome??leader;
 // Older journeys stored the full encounter budget on a single actor.
 // Split a living formation once, preserving its remaining health fraction.
 let fraction=1;
 if(!s.enemies.some(e=>e.id===wing[0].id)){
  const {maxHp}=spawn(leader);
  if(leader.maxHp>maxHp){
   fraction=leader.hp/leader.maxHp;
   const ratio=maxHp/leader.maxHp;
   leader.maxHp=maxHp;
   leader.hp=maxHp*fraction;
   if(leader.combat?.windupHp)leader.combat.windupHp=Math.max(1,leader.combat.windupHp*ratio);
  }
 }
 for(const guard of wing){
  const index=s.enemies.findIndex(e=>e.id===guard.id);
  const post={x:home.x+guard.x,z:home.z+guard.z};
  const saved=s.enemies[index];
  if(saved&&saved.respawnCount===leader.respawnCount){
   // Move only guards still standing at their old post on a saved map.
   if(saved.phase==='idle'&&saved.bossHome&&saved.x===saved.bossHome.x&&saved.z===saved.bossHome.z)Object.assign(saved,post);
   saved.bossHome=post;
   continue;
  }
  const member=spawn({...guard,level:leader.level,...post});
  member.hp*=fraction;
  member.respawnCount=leader.respawnCount;
  member.spawnedAt=leader.spawnedAt;
  member.phaseTime=guard.templateId===CHAINWELL_ARCHER?1.2:2.2;
  if(index<0)s.enemies.push(member);
  else s.enemies[index]=member;
 }
}

/** Engage together even if the player approaches the archer from behind. */
export function alertChainwellGuards(s:GameState){
 if(s.area!=='U1-09')return;
 const buffs=s.combat.buffs;
 for(const e of s.enemies){
  if(!isChainwellGuard(e.id)||e.hp<=0||e.bossReturning)continue;
  if(Math.hypot(e.x-s.player.x,e.z-s.player.z)>12&&(buffs['aggro:'+e.id]??0)<=s.time+1)continue;
  for(const ally of s.enemies)if(isChainwellGuard(ally.id)&&ally.hp>0&&!ally.bossReturning){
   const key='aggro:'+ally.id;
   buffs[key]=Math.max(buffs[key]??0,s.time+1);
  }
  return;
 }
}

/** Wait for the final death, including simultaneous area damage in any order. */
export function chainwellVictory(state:GameState,fallen:EnemyState){
 const {enemies}=state;
 state.enemyHazards=state.enemyHazards.filter(h=>h.ownerId!==fallen.id);
 state.projectiles=state.projectiles.filter(p=>p.enemyId!==fallen.id);
 if(enemies.some(e=>isChainwellGuard(e.id)&&e.phase!=='dead'))return;
 const leader=enemies.find(e=>e.id===CHAINWELL_LEADER);
 return leader&&{...leader,x:fallen.x,z:fallen.z};
}

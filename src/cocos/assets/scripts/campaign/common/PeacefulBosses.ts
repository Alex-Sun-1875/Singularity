import type {GameState,EnemyState} from '../../core/GameSession';

/** Only these original scene opponents respond to the old peaceful actions. */
const TARGETS:Record<string,{area:string;boss:string}>={
 's13-dismiss-overseer':{area:'S13',boss:'ELITE_01'},'h14-cancel-hunt':{area:'H14',boss:'ELITE_02'},
 'b14-return-contract':{area:'B14',boss:'ELITE_03'},'f17-release':{area:'F17',boss:'ELITE_04'},
 'u107-pressure':{area:'U1-07',boss:'ELITE_05'},'u203-pressure':{area:'U2-03',boss:'ELITE_07'},
 'u207-stop-mirrors':{area:'U2-07',boss:'ELITE_08'},
};
export const peacefulBossReceipt=(eventId:string,enemyId:string)=>`campaign:peaceful:${eventId}:${enemyId}`;
export function peacefulBossTarget(eventId:string,area:string,enemy:Pick<EnemyState,'bossId'>){const target=TARGETS[eventId];return !!target&&target.area===area&&target.boss===enemy.bossId;}
type PeaceState=Pick<GameState,'area'|'enemies'|'encounters'|'receipts'>;
const EVENTS=Object.entries(TARGETS).map(([id,target])=>({...target,quest:'campaign:'+id,receipt:peacefulBossReceipt(id,'')}));
type PeaceEvent=(typeof EVENTS)[number];
function retired(s:PeaceState,event:PeaceEvent,e:EnemyState){
 return e.bossId===event.boss&&e.hp===0&&e.phase==='dead'&&e.diedAt===undefined&&s.receipts[event.receipt+e.id]===true
  &&s.receipts[`kill:${event.area}:${e.id}`]!==true&&s.receipts[`boss:v3:${event.area}:${e.id}:life`]===undefined;
}
export function peacefulBossRetired(s:PeaceState,enemyId:string):boolean {
 for(const event of EVENTS)if(s.receipts[event.quest]===true&&s.receipts[event.receipt+enemyId]===true){
  const enemies=s.area===event.area?s.enemies:s.encounters[event.area];
  if(enemies?.some(e=>e.id===enemyId&&retired(s,event,e)))return true;
 }
 return false;
}
// Snapshot only for the current actor update. A rematch or quest change is visible next update.
export function peacefulBossRetirements(s:PeaceState):ReadonlySet<string>|undefined {
 let ids:Set<string>|undefined;
 for(const event of EVENTS)if(s.receipts[event.quest]===true){
  const enemies=s.area===event.area?s.enemies:s.encounters[event.area];
  if(enemies)for(const e of enemies)if(retired(s,event,e))(ids??=new Set()).add(e.id);
 }
 return ids;
}
export function validatePeacefulBosses(s:GameState){for(const [key,value]of Object.entries(s.receipts))if(key.startsWith('campaign:peaceful:')){const rest=key.slice(18),event=Object.keys(TARGETS).find(id=>rest.startsWith(id+':')),id=event?rest.slice(event.length+1):'';if(!event||value!==true||!peacefulBossRetired(s,id))throw new Error('无效的首领和平处置记录');}}

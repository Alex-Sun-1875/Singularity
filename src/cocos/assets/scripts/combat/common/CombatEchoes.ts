import type {Point} from '../../core/Contracts';
import type {GameState,EnemyState} from '../../core/GameSession';

export type EchoCount=1|2|3;
const echoSkills=new Set(['WAR_01','WAR_02','WAR_04','WAR_05','BOW_07']);
export const hasAttackEchoes=(skill:string)=>echoSkills.has(skill);
export function echoCountForRank(rank:number):EchoCount{
 return rank<3?1:rank<5?2:3;
}
/** Capture once at action start so poses and every confirmed hit use the same formation. */
export function loadoutEchoCount(s:GameState):EchoCount{
 const learned=s.progression.learned;
 let minimum=Infinity;
 for(const id of [...s.combat.activeSlots,s.combat.ultimate]){
  if(id&&hasAttackEchoes(id)&&learned[id]>0)minimum=Math.min(minimum,learned[id]);
 }
 return echoCountForRank(minimum===Infinity?1:minimum);
}
export const echoInterval=.06;
/** One shadow follows the last wave. A pair follows the first and last. */
export function echoWave(count:EchoCount,waves:number,slot:number){
 return count===1? waves-1:Math.round(slot*(waves-1)/(count-1));
}
export type EchoContact={skill:string;count:EchoCount;origin:Point;segment:number;wave?:number;waves?:number};
export type EchoStrike={action:string;skill:string;segment:number;slot:number;origin:Point;enemy:EnemyState;at:number;amount:number;parentCritical:boolean;angle:number};
/** Short combat-clock work. Collect after real contacts, then deliver outside the
 * parent skill's on-hit handlers. No targeting, extra rolls, or proc recursion. */
export class CombatEchoes {
 private pending:EchoStrike[]=[];
 private totals=new Map<string,{exact:number;last:number}>();
 queue(time:number,action:string,enemy:EnemyState,info:EchoContact,base:number,parentCritical:boolean,angle:number){
  if(!(base>0)||enemy.hp<=0)return;
  const {skill,segment,count:n,wave,waves}=info,ultimate=skill==='WAR_05';
  for(let slot=0;slot<n;slot++){
   if(ultimate&&echoWave(n,waves!,slot)!==wave)continue;
   this.pending.push({action,enemy,skill,segment,slot,origin:{x:info.origin.x,z:info.origin.z},angle,parentCritical,
    at:time+(ultimate||skill==='WAR_02'?0:slot*echoInterval),amount:base*(10+10*n)/100});
  }
 }
 step(now:number,deliver:(hit:EchoStrike,points:()=>number)=>void){
  // Original contacts can interleave (multi-hit and multiple victims).
  for(let i=0;i<this.pending.length;){
   const p=this.pending[i];if(p.at>now+1e-8){i++;continue;}this.pending.splice(i,1);
   deliver(p,()=>{const key=p.action+'|'+p.enemy.id,t=this.totals.get(key)??{exact:0,last:now},before=Math.round(t.exact);
    t.exact+=p.amount;t.last=now;this.totals.set(key,t);return Math.round(t.exact)-before;});
  }
  for(const [key,t] of this.totals)if(now-t.last>2)this.totals.delete(key);
 }
 hasPending(action:string){return this.pending.some(hit=>hit.action===action);}
 clear(){this.pending.length=0;this.totals.clear();}
}

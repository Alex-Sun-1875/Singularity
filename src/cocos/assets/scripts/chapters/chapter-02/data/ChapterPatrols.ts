import {HUNT_PACK_SIZE} from '../../../world/data/MonsterEcology';

type Receipts=Record<string,string|number|boolean>;
interface PatrolMember {area:string;enemyId:string;cycle:number;proofKey:string;source:string}

// Patrols use the same lives, timers and positions as free hunting.
const pack=(area:string,index:number,cycle=1):PatrolMember[]=>Array.from({length:HUNT_PACK_SIZE},(_,slot)=>{
 const enemyId=`hunt-${area}-${index}-${slot}`;
 return {area,enemyId,cycle,proofKey:`hunt-cycle:${area}:${enemyId}`,source:`patrol:${area}:${enemyId}:${cycle}`};
});
const patrols:Record<string,PatrolMember[]>={
 'c2-stop-east':[...pack('H03',0),...pack('H03',1)],
 'c2-quarry-survey':[...pack('H04',0),...pack('H04',1)],
 'c2-post-settle':pack('H07',0),
 'c2-command-source':pack('H07',1),
 'c2-oath-aftermath':[...pack('U1-06',0),...pack('U1-06',1)],
 'c2-pressure-return':[...pack('U1-07',0),...pack('U1-07',1)],
 'c2-field-yard':[...pack('H11',0),...pack('H11',1)],
 'c2-field-hoist':[...pack('H05',0),...pack('H05',1)],
 'c2-field-beacon':[...pack('H14',0),...pack('H14',1)],
 'c2-field-inscription':pack('H13',0),
 'c2-field-outpost':[...pack('H12',0),...pack('H12',1)],
 'c2-field-rope':[...pack('H15',0),...pack('H15',1)],
 // The northern kiln packs share the optional Ridgebreaker arena.
 'c2-field-kiln':pack('H17',1),
 'c2-field-winch':[...pack('U1-09',0),...pack('U1-09',1)],
};
export function campaignPatrolMembers(eventId:string):readonly PatrolMember[]{
 return patrols[eventId]??[];
}
export function patrolMemberDefeated(receipts:Receipts,member:Pick<PatrolMember,'proofKey'|'cycle'>){
 const defeated=receipts[member.proofKey];
 return typeof defeated==='number'&&Number.isInteger(defeated)&&defeated>=member.cycle;
}
export function remainingPatrol(eventId:string,receipts:Receipts){
 return campaignPatrolMembers(eventId).filter(member=>!patrolMemberDefeated(receipts,member));
}
const members=Object.values(patrols).flat();
export function campaignPatrolExperience(area:string,enemyId:string,cycle:number):string{
 const source=`patrol:${area}:${enemyId}:${cycle}`;
 return patrolSources.has(source)?source:'';
}
const patrolSources=new Set(members.map(member=>member.source));
export function validateChapterPatrols(receipts:Receipts){
 for(const eventId of Object.keys(patrols)){
  const key=eventId==='c2-quarry-survey'?'chapter2:quarry-rescue:survey':`campaign:${eventId}`;
  if(receipts[key]===true&&remainingPatrol(eventId,receipts).length)throw new Error('章节巡猎缺少真实击杀凭证');
 }
}

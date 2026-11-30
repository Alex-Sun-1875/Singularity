import {Node,Quat,Vec3} from 'cc';
import type {EnemyState} from '../../../../../core/GameSession';
import type {BossActionSample} from '../../../../../actors/runtime/BossActionPresentation';
import {HRAG_MOVES} from '../data/Hrag';

type Joint={node:Node;rest:Quat};
const pitchAxis=new Vec3(0,0,1);

export function createHragMotion(model:Node,groundOffset:number){
 const bones=new Map<string,Joint>();
 const bind=(node:Node)=>{
  if(node.name.startsWith('b_'))bones.set(node.name,{node,rest:node.rotation.clone()});
  for(const child of node.children)bind(child);
 };
 bind(model);
 const spare=new Quat();
 const pitch=(name:string,radians:number)=>{
  const bone=bones.get(name);
  if(!bone)return;
  Quat.fromAxisAngle(spare,pitchAxis,radians);
  Quat.multiply(spare,bone.rest,spare);
  bone.node.setRotation(spare);
 };
 // The source forelegs and hind legs are mirrored around their local pitch axes.
 const stride=(left:number,right:number,front:number,rear:number)=>{
  pitch('b_LeftUpperArm',-left-front);pitch('b_RightUpperArm',right+front);
  pitch('b_LeftLeg01',-right+rear);pitch('b_RightLeg01',left-rear);
 };
 return (enemy:EnemyState,motion:BossActionSample|undefined,distance:number,travel:number,time:number,reducedMotion:boolean)=>{
  const effort=motion?.effort??0,load=Math.max(0,-effort),release=Math.max(0,effort);
  const bite=motion?.moveId===HRAG_MOVES.bite||motion?.moveId===HRAG_MOVES.turn;
  const fireball=motion?.moveId===HRAG_MOVES.fireball;
  const gait=enemy.hp>0&&distance>.0001&&(!motion||motion.beat==='travel')&&!reducedMotion?.24*Math.sin(travel*4.4):0;
  const life=enemy.hp>0?1:0;
  const breath=!motion&&!reducedMotion&&gait===0?.016*Math.sin(time*2.6):0;
  stride(gait,-gait,load*.16-release*.30,load*.13-release*.07);
  pitch('b_Spine01',life*(breath+load*.13-release*.10));
  pitch('b_Neck',life*(.09+(fireball?-load*.23+release*.26:bite?-load*.16+release*.20:load*.26-release*.16)));
  pitch('b_Head',life*(.04+(fireball?-load*.28+release*.24:bite?-load*.19+release*.16:load*.11-release*.08)));
  pitch('b_Tail01',life*(.025+load*.11-release*.09));
  pitch('b_Tail02',life*(-.025+gait*.36));
  pitch('b_Jaw',life*(fireball?load*.08+release*.50:load*.48+release*.10));
  const leap=motion?.step.selfMove?.mode==='charge'&&motion.strike>0?Math.sin(motion.strike*Math.PI):0;
  const fall=life?0:Math.min(1,Math.max(0,time-(enemy.diedAt??time))/.30);
  model.setPosition(0,groundOffset+leap*.24+fall*.18,0);
  model.setRotationFromEuler(0,0,fall*78);
 };
}

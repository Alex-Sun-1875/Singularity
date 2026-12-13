// Bake left-arm rotations into the existing 30 Hz hero strides. Reuse the
// original accessors for the rest of the skeleton, including the hand socket.
import fs from 'node:fs';
import {Euler,MathUtils,Object3D,Quaternion,Vector3} from 'three';
import {data,pack,unpack} from './prepare-runtime-actor.cjs';

const file=new URL('../assets/resources/actors/raphael/raphael-polish.glb',import.meta.url);
const {json:g,bin}=unpack(fs.readFileSync(file));
const nodes=g.nodes.map(n=>{
  const joint=new Object3D();
  if(n.translation)joint.position.fromArray(n.translation);
  if(n.rotation)joint.quaternion.fromArray(n.rotation);
  if(n.scale)joint.scale.fromArray(n.scale);
  return joint;
});
g.nodes.forEach((n,i)=>n.children?.forEach(child=>nodes[i].add(nodes[child])));
const bone=name=>nodes[g.nodes.findIndex(n=>n.name===name)];
const upper=bone('upperarm_l'),lower=bone('lowerarm_l'),hand=bone('hand_l');
const rotation=joint=>joint.getWorldQuaternion(new Quaternion());
const direction=joint=>new Vector3(0,1,0).applyQuaternion(rotation(joint));
const clip=name=>g.animations.find(c=>c.name===name);
const sampler=(motion,joint)=>motion.samplers[motion.channels.find(c=>
  nodes[c.target.node]===joint&&c.target.path==='rotation').sampler];
const replacements=new Map();
g.animations=g.animations.filter(a=>!['walk_bow','run_bow'].includes(a.name));

// Both original clips have a key per frame or a constant two-key track.
function stride(motion){
  const input=sampler(motion,upper).input,count=g.accessors[input].count;
  const tracks=[];
  for(let joint=hand;joint.parent;joint=joint.parent){
    const {output}=sampler(motion,joint);
    const values=data(g,bin,output);
    if(values.length!==count*4&&values.length!==8)throw Error('Unexpected stride keys');
    tracks.push({joint,values});
  }
  return {input,count,sample(frame){
    for(const {joint,values} of tracks)joint.quaternion.fromArray(values,values.length===8?0:frame*4);
  }};
}

// Mid-step supplies a neutral forearm and wrist. Keep the original shoulder
// motion, with a smaller forward swing so the hand stays outside the hip.
stride(clip('walk')).sample(12);
const armDirection=direction(upper),forearmDirection=direction(lower);
const armRotation=rotation(upper),forearmRotation=rotation(lower),wristRotation=rotation(hand);

for(const name of ['walk','run']){
  const motion=structuredClone(clip(name)),running=name==='run';
  const {input,count,sample}=stride(motion);
  motion.name=name+'_bow';
  const keys=new Map([upper,lower,hand].map(joint=>[joint,new Float32Array(count*4)]));
  for(let i=0;i<count;i++){
    sample(i);
    const swing=MathUtils.clamp(running?(direction(upper).z+.07)/.52:(direction(upper).z+.13)/.28,-1,1);
    const bend=MathUtils.degToRad(running?48+8*swing:33+6*swing);
    const arm=new Vector3(.49,-.86,running?-.23+.19*swing:-.14+.13*swing).normalize();
    const forearm=new Vector3(.20,-Math.cos(bend),Math.sin(bend)).normalize();
    const pitch=MathUtils.degToRad(running?-7-6*swing:-5*swing);
    const wrist=new Euler(pitch,MathUtils.degToRad(5),MathUtils.degToRad(9),'YZX');
    const a=new Quaternion().setFromUnitVectors(armDirection,arm).multiply(armRotation);
    const b=new Quaternion().setFromUnitVectors(forearmDirection,forearm).multiply(forearmRotation);
    const c=new Quaternion().setFromEuler(wrist).multiply(wristRotation);
    rotation(upper.parent).invert().multiply(a).normalize().toArray(keys.get(upper),i*4);
    a.invert().multiply(b).normalize().toArray(keys.get(lower),i*4);
    b.invert().multiply(c).normalize().toArray(keys.get(hand),i*4);
  }
  for(const [joint,values] of keys){
    const output=g.accessors.push({componentType:5126,count,type:'VEC4'})-1;
    replacements.set(output,Buffer.from(values.buffer));
    Object.assign(sampler(motion,joint),{input,output,interpolation:'LINEAR'});
  }
  // The ordinary walk opens the fingers. Retain the closed left fist from
  // idle, using the stride's own two-key time range for the constant pose.
  const constantTime=sampler(motion,bone('attach_bow_l')).input;
  for(const {target,sampler:index} of motion.channels){
    if(target.path!=='rotation'||!/^(index|middle|pinky|ring|thumb)_.*_l$/.test(g.nodes[target.node].name))continue;
    const {output}=sampler(clip('idle'),nodes[target.node]);
    if(g.accessors[output].count!==2||g.accessors[constantTime].count!==2)throw Error('Expected constant grip');
    Object.assign(motion.samplers[index],{input:constantTime,output,interpolation:'STEP'});
  }
  g.animations.push(motion);
}
fs.writeFileSync(file,pack(g,bin,replacements));

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bowDrawProgress,staffAttackProgress,actionReleaseAt,castingCycle,castingHipYaw,movingAimYaw,sampleCastingFoot,sampleCastingStep} from '../assets/scripts/actors/runtime/PlayerActionPresentation';
import type {ActionState} from '../assets/scripts/core/GameSession';
import {COMBAT_BALANCE} from '../assets/scripts/data/combat/CombatBalance';

const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test('moving bow and staff turn by the short arc and line up by the release frame',()=>{
 for(const fps of [30,60,120])for(const kind of ['bow','staff'] as const){
  const dt=1/fps;
  const a:ActionState={id:kind,kind,elapsed:0,duration:.5,angle:-Math.PI+.14,hits:[],emitted:false,damage:0};
  const current=Math.PI-.16;
  assert.ok(delta(movingAimYaw(current,a,dt),current)>0);
  let facing=0;
  do{
   a.elapsed+=dt;
   const next=movingAimYaw(facing,a,dt);
   assert.ok(Math.abs(delta(next,facing))<=dt*28);
   assert.ok(Math.abs(delta(a.angle,next))<=Math.abs(delta(a.angle,facing)));
   facing=next;
  }while(a.elapsed+1e-8<actionReleaseAt(a));
  assert.equal(facing,a.angle);
 }
});

test('reversing a strafe or backing diagonally never turns the hips away from the cast',()=>{
 for(const fps of [30,60,120])for(const authored of [-1.22,-.78,-.06]){
  let hips=authored;
  for(let i=0;i<fps*2;i++){
   const t=i*Math.PI/fps,x=Math.sin(t),z=Math.cos(t);
   const next=castingHipYaw(hips,authored,x,z,1/fps);
   assert.ok(Math.abs(delta(next,authored))<=.151);
   assert.ok(Math.abs(delta(next,hips))<3.6/fps);
   assert.equal(castingHipYaw(hips,authored,-x,-z,1/fps),next);
   hips=next;
  }
 }
});

test('moving aim and casting track the floor during support and alternate by half a cycle',()=>{
 for(const bow of [true,false])for(const speed of [.4,1.5,3,3.25]){
  const cycle=castingCycle(speed,bow);
  const foot=(phase:number,side=1)=>{
   const out={along:0,lift:0,pitch:0};
   sampleCastingStep(out,phase,cycle,side,bow);return out;
  };
  if(speed>=3)assert.ok(2*speed/cycle<2.85);
  for(const fps of [30,60,120]){
   const dt=1/fps;
   for(const side of [1,-1]){
    const at=side===1?.19:.69;
    const planted=foot(at,side),next=foot(at+dt*speed/cycle,side);
    assert.equal(next.lift,0);
    assert.ok(Math.abs(next.along-planted.along+speed*dt)<1e-6);
    assert.ok(foot(at,-side).lift>.05);
   }
  }
  for(let i=0;i<=200;i++){
   const phase=i/200,r=foot(phase,-1),l=foot(phase+.5);
   assert.ok(Math.abs(r.along-l.along)+Math.abs(r.lift-l.lift)<1e-6);
   assert.ok(Math.abs(r.along)<.43&&r.lift>=0&&r.lift<=.16);
   assert.ok(Math.abs(r.along-foot(phase+.001,-1).along)<.004);
  }
 }
});

function ankle(phase:number,side:number,bow:boolean,speed:number,heading:number){
 const out={along:0,lift:0,pitch:0,x:0,z:0,plant:0};
 sampleCastingFoot(out,phase,castingCycle(speed,bow),side,bow,Math.sin(heading),Math.cos(heading));
 return out;
}

test('side steps and diagonals leave room for both boots and keep one foot low',()=>{
 for(const bow of [true,false])for(const speed of [.4,1.5,3,3.25])for(let i=0;i<24;i++){
  const heading=i*Math.PI/12;
  for(let frame=0;frame<=200;frame++){
   const phase=frame/200;
   const l=ankle(phase,1,bow,speed,heading),r=ankle(phase,-1,bow,speed,heading);
   // The midpoint shifts towards the support foot, so measure the gap
   // between boots independently of their distance from the root.
   assert.ok(l.x>0&&r.x<0);
   assert.ok(l.x-r.x>=.18-1e-6&&l.x-r.x<.7);
   assert.ok(Math.min(l.lift,r.lift)<=.02);
   assert.ok(Math.max(l.lift,r.lift)<.12);
   const next=ankle(phase+.001,1,bow,speed,heading);
   assert.ok(Math.hypot(l.x-next.x,l.z-next.z,l.lift-next.lift)<.006);
  }
 }
});

test('the planted foot counters travel across and behind the hips and the ankle rolls in reverse',()=>{
 for(const bow of [true,false])for(const side of [-1,1])for(const speed of [1.5,3,3.25]){
  const phase=side>0?.19:.69,cycle=castingCycle(speed,bow);
  for(const heading of [-Math.PI/2,Math.PI/2,Math.PI*.75,Math.PI]){
   const now=ankle(phase,side,bow,speed,heading),next=ankle(phase+speed/60/cycle,side,bow,speed,heading);
   assert.equal(next.plant,1);
   assert.equal(next.lift,0);
   assert.ok(Math.abs(next.x-now.x+Math.sin(heading)*speed/60)<1e-6);
   assert.ok(Math.abs(next.z-now.z+Math.cos(heading)*speed/60)<1e-6);
  }
  const forward=ankle(phase+.35,side,bow,speed,0),back=ankle(phase+.35,side,bow,speed,Math.PI);
  assert.ok(forward.pitch>0&&back.pitch<0);
  assert.ok(back.lift<forward.lift&&Math.abs(back.z)<=Math.abs(forward.z));
 }
});

test('bow draws through the string travel before settling, without resetting a held shot',()=>{
 const samples=Array.from({length:121},(_,i)=>bowDrawProgress(i/100));
 assert.equal(samples[0],0);
 assert.equal(samples[100],1);
 assert.equal(samples[120],1);
 assert.ok(Math.abs(samples[62]-10/26)<1e-6);
 for(let i=1;i<samples.length;i++)assert.ok(samples[i]>=samples[i-1]&&samples[i]-samples[i-1]<.017);
});

test('basic staff reaches its shoot key at release even when attack duration changes',()=>{
 for(const duration of [COMBAT_BALANCE.basicAttackInterval,.7]){
  const a:ActionState={id:'staff',kind:'staff',elapsed:0,duration,angle:0,hits:[],emitted:false,damage:0};
  const ready=16/44,release=actionReleaseAt(a);
  const sample=(elapsed:number)=>staffAttackProgress({...a,elapsed},ready);
  assert.ok(sample(release-.001)<ready);
  assert.equal(sample(release),ready);
  assert.ok(sample(release+.001)>ready);
  assert.equal(sample(duration),1);
  const curve=Array.from({length:101},(_,i)=>sample(duration*i/100));
  assert.ok(curve.every((v,i)=>v>=0&&v<=1&&(!i||v>=curve[i-1])));
 }
});

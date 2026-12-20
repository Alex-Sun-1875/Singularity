import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bowShotProgress,samplePlayerAction} from '../assets/scripts/actors/runtime/PlayerActionPresentation';
import {ashBowLimbIndices} from '../assets/scripts/actors/common/BowGeometry';
import {combatSegmentInterval} from '../assets/scripts/combat/common/CombatActionTiming';
import {TrainingRange} from '../assets/scripts/debug/common/TrainingRange';
import {prepareCombatLoadout} from '../assets/scripts/progression/common/CombatLoadouts';

const hold=26/35,relax=29/35;
test('ash bow removes only the straight tip-to-tip strip and preserves the imported indices',()=>{
 const positions=new Float32Array([
  .19,-.51,0, .19,.52,0, .20,-.51,0, .20,.52,0,
  .15,.43,0, .15,-.43,0, 0,-.06,0, 0,.06,0, .01,0,0
 ]);
 for(const Index of [Uint16Array,Uint32Array]){
  const faces=[1,3,4, 0,1,2, 6,7,8, 3,2,1, 0,2,5];
  const source=new Index(faces);
  assert.deepEqual(ashBowLimbIndices(positions,source),new Index([1,3,4, 0,0,0, 6,7,8, 3,3,3, 0,2,5]));
  assert.deepEqual(source,new Index(faces));
  assert.equal(ashBowLimbIndices(positions,new Index([1,3,4, 6,7,8, 0,2,5])),undefined);
 }
});

test('a single shot relaxes the string before following through',()=>{
 for(const duration of [.18,.23,.36]){
  const samples=Array.from({length:101},(_,i)=>bowShotProgress(duration*i/100,duration,hold));
  assert.equal(samples[0],hold);
  assert.ok(bowShotProgress(.052,duration,hold)>=relax);
  assert.ok(samples.every((t,i)=>t<=1&&(!i||t>=samples[i-1])));
  assert.equal(samples[100],1);
 }
});

test('three volley releases each relax and re-draw once, regardless of target count',()=>{
 for(const fps of [30,60,120]){
  const range=new TrainingRange({move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),height:()=>0,visible:()=>true});
  const game=range.session,s=game.state;
  s.equipment.weapon='W07';prepareCombatLoadout(s.combat,'W07',s.progression,'BOW');
  range.formation='cluster';range.distance=5;range.reset();
  assert.ok(game.castSkill('BOW_05',s.enemies[0],0).some(e=>e.type==='skill_cast'));
  const shots:number[]=[],redraw=new Set<number>(),released=new Set<number>();
  for(let i=0;i<fps*2;i++){
   range.prepareFrame();
   const events=game.advance(1/fps,{x:0,z:0,aim:0});
   const a=s.action;
   if(!a)break;
   const cast=s.combat.casts.find(c=>c.id===a.id);
   assert.ok(cast);
   const motion=samplePlayerAction(a,'attack_bow',{frames:4},cast);
   const interval=combatSegmentInterval(cast.skillId,cast.rank);
   const since=a.elapsed-motion.releaseAt-motion.beat*interval;
   const arrows=events.filter(e=>e.type==='skill_segment'&&e.projectileId);
   if(arrows.length){
    shots.push(arrows.length);
    assert.ok(arrows.every(e=>e.segment===motion.beat));
    assert.equal(motion.phase,'release');
   }
   if(!a.emitted)continue;
   const next=motion.beat<motion.beats-1;
   const t=bowShotProgress(since,a.duration-motion.releaseAt-motion.beat*interval,hold,next?interval:undefined);
   if(t>=relax-.012)released.add(motion.beat);
   if(motion.phase==='rearm'&&t<hold+.02)redraw.add(motion.beat);
  }
  assert.deepEqual(shots,[5,5,5]);
  assert.deepEqual([...released],[0,1,2]);
  assert.deepEqual([...redraw],[0,1]);
 }
});

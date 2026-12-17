import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rewardFooter,rewardPages} from '../assets/scripts/shared/ui/RewardLayout';

test('reward pages separate destinations, merge like stacks, and never mutate the award',()=>{
 const gems={icon:'tier-2',label:'2级攻击力宝石',quantity:1};
 const input=[gems,{...gems,quantity:2},{...gems,group:'待领取'},{...gems,label:'2级暴击率宝石'},
  {label:'宝箱',group:'行会寄存'},{label:'专钥',group:'行会寄存'},{label:'金币',quantity:0}];
 const pages=rewardPages(input,'已获得',6);
 assert.equal(pages.length,1);
 assert.deepEqual(pages[0].map(g=>g.title),['已获得','待领取','行会寄存']);
 assert.deepEqual(pages[0][0].items.map(i=>i.quantity),[3,1]);
 assert.equal(gems.quantity,1);
 assert.deepEqual(rewardPages(input,'已获得',6),pages);
});
test('reward overflow keeps all distinct equipment IDs and preserves groups across pages',()=>{
 const rewards=Array.from({length:14},(_,i)=>({label:'长剑',equipment:'W'+i,group:i<5?'已获得':'待领取'}));
 for(const n of [4,6]){
  const pages=rewardPages(rewards,'已获得',n);
  assert.equal(pages.length,Math.ceil(rewards.length/n));
  assert.deepEqual(pages.flatMap(p=>p.flatMap(g=>g.items)),rewards);
  assert.equal(pages[pages.length-1][0].title,'待领取');
 }
});

test('touch targets have eight logical pixels of separation from both pagers',()=>{
 for(const width of [396,452,528,598])for(const hit of [48,48.89,52])for(const actions of [1,2,3]){
  const {side,actionWidth,step}=rewardFooter(width,hit,actions,true);
  assert.ok(actionWidth>=48);
  assert.ok(step-actionWidth>=8-1e-6);
  const lastRight=(actions-1)*step/2+actionWidth/2;
  assert.ok(side-hit/2-lastRight>=8-1e-6);
 }
});

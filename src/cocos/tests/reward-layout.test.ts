import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rewardBandChance,rewardFooter,rewardPages,rewardTileLayout} from '../assets/scripts/shared/ui/RewardLayout';

test('reward pages separate destinations, merge like stacks, and never mutate the award',()=>{
 const gems={icon:'tier-2',label:'2级攻击力宝石',quantity:1};
 const input=[gems,{...gems,quantity:2},{...gems,group:'待领取'},{...gems,label:'2级暴击率宝石'},
  {label:'宝箱',group:'已放入背包'},{label:'专钥',group:'已放入背包'},{label:'金币',quantity:0}];
 const pages=rewardPages(input,'已获得',6);
 assert.equal(pages.length,1);
 assert.deepEqual(pages[0].map(g=>g.title),['已获得','待领取','已放入背包']);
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

test('ten chest results fit two rows on landscape phones with independent touch targets',()=>{
 for(const [width,height] of [[640,360],[844,390],[932,430]]){
  const body=height-16-64;
  const grid=rewardTileLayout(10,width-20,body);
  assert.deepEqual([grid.columns,grid.rows,grid.capacity],[5,2,10]);
  assert.ok(grid.width<=width-20);
  assert.ok((grid.width-32)/grid.columns-8>=48);
  assert.ok((grid.height-110)/grid.rows*Math.min(1,body/grid.height)-8>=48);
  const footer=rewardFooter(grid.width,48,4,false);
  assert.ok(footer.actionWidth>=48);
 }
});

test('chest options use a single row and short screens can page through every roll',()=>{
 for(const count of [3,4,5]){
  const grid=rewardTileLayout(count,824,310);
  assert.deepEqual([grid.rows,grid.capacity],[1,count]);
 }
 for(const [width,body] of [[620,234],[416,280]]){
  const {capacity,columns}=rewardTileLayout(10,width,body);
  assert.ok(capacity<10);
  assert.ok(columns*96+32<=width);
  assert.equal(Math.ceil(10/capacity),2);
 }
});

test('reward preview probabilities cover every outcome, including extra chances',()=>{
 assert.equal(rewardBandChance(1,5),'25%');
 assert.equal(rewardBandChance(6,18),'65%');
 assert.equal(rewardBandChance(19,20),'10%');
 for(const n of [1,2,3]){
  const counts=[0,0,0,0];
  for(let i=0;i<20**n;i++){
   const best=Math.max(...Array.from({length:n},(_,k)=>Math.floor(i/(20**k))%20+1));
   counts[[14,17,19,20].findIndex(high=>best<=high)]++;
  }
  let low=1;
  [14,17,19,20].forEach((high,i)=>{
   assert.equal(rewardBandChance(low,high,n),counts[i]*100/(20**n)+'%');
   low=high+1;
  });
 }
});

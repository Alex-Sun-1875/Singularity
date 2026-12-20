import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,mkdtempSync,mkdirSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {chestReward} from '../assets/scripts/treasure/common/TreasureRules';
import {CHESTS} from '../assets/scripts/data/treasure/TreasureCatalog';
import {bountyBands,bountyGold} from '../assets/scripts/automation/common/Bounty';
import {gemSynthesisCap,gemSynthesisOutcome} from '../assets/scripts/data/gems/Gems';
import {CHEST_ROWS,QUALITY_ROWS,CONTRACT_ROWS,SYNTHESIS_ROWS} from '../assets/scripts/data/tables/Balance';
import {EQUIPMENT} from '../assets/scripts/data/equipment/Equipment';
const {run,syncTables,validate}=require('../tools/game-data/generate.cjs');
const {profileFor,verifyBuild}=require('../tools/build-profile.cjs');
const scripts=resolve(__dirname,'../assets/scripts');
const tables=join(scripts,'data/tables');
const input=()=>Object.fromEntries(readdirSync(tables).filter(f=>f.endsWith('.json')).map(f=>[f.slice(0,-5),JSON.parse(readFileSync(join(tables,f),'utf8'))]));

test('game tables have one root and an up-to-date offline snapshot',()=>{
 run();
 function visit(dir:string){
  for(const item of readdirSync(dir,{withFileTypes:true})){
   const file=join(dir,item.name);
   if(item.isDirectory()){
    if(item.name==='data')assert.equal(dir,scripts,'put gameplay tables in assets/scripts/data');
    visit(file);
   }else if(file.startsWith(join(scripts,'data'))&&/\.(json|ts)$/.test(file))assert(existsSync(file+'.meta'),file);
  }
 }
 visit(scripts);
});
test('the shared table schema rejects incomplete data, typos and implicit type coercion',()=>{
 const gift=input();
 gift.welcome.pop();assert.throws(()=>validate(gift),/启程赠礼/);
 const invalid=input();
 invalid.welcome[2].stoneBoxes=101;assert.throws(()=>validate(invalid),/宝箱数量/);
 const divine=input();
 divine.guild[4].four=19;assert.throws(()=>validate(divine),/未知字段 four/);
 const {gem,...missing}=input();
 assert.throws(()=>validate(missing),/缺少源表 gem\.json/);
 assert.throws(()=>validate({...missing,gem,other:[]}),/未登记的源表 other/);
 assert.throws(()=>validate({...missing,gem:{}}),/gem\.json 必须是非空数组/);
 assert.throws(()=>validate({...missing,gem:[null]}),/gem\.json 第 1 行/);
 const a=input();delete a.forge[0].iron;assert.throws(()=>validate(a),/forge\.json 第 1 行 缺少字段 iron/);
 const b=input();b.forge[1].goold=2;assert.throws(()=>validate(b),/forge\.json 第 2 行 未知字段 goold/);
 for(const bad of [false,null,'1',1.5,-1,Infinity]){
  const c=input();c.chest[0].gold=bad;assert.throws(()=>validate(c),/chest\.json 第 1 行 gold/);
 }
 for(const bad of [1.1,-0.1,'0.5',NaN]){
  const d=input();d.chest[1].guildGold=bad;assert.throws(()=>validate(d),/chest\.json 第 2 行 guildGold/);
 }
 const e=input();e.quality[0].grade='未知';assert.throws(()=>validate(e),/grade 仅允许/);
 const f=input();f.spirit[3].fragmentGoal=f.spirit[2].fragmentGoal;
 assert.throws(()=>validate(f),/灵兽合成所需碎片/);
 const zero=input();zero.spirit[0].fragmentGoal=0;assert.throws(()=>validate(zero),/正数碎片门槛/);
 const override=input();override.spirit[4].star5=35;assert.throws(()=>validate(override),/未知字段 star5/);
 const g=input();g.spirit.pop();assert.throws(()=>validate(g),/灵兽五档品阶/);
});
test('Node generates deterministic tables and never overwrites a snapshot on check or invalid input',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-tables-'));
 try{
  const rows=input();
  const write=(name:string)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(rows[name]));
  for(const name of Object.keys(rows))write(name);
  const snapshot=join(dir,'Balance.ts');
  assert.throws(()=>syncTables(dir),/data:generate/);
  assert(!existsSync(snapshot));
  syncTables(dir,true);
  const original=readFileSync(snapshot,'utf8');
  assert.equal(original,readFileSync(join(tables,'Balance.ts'),'utf8').replace(/\r\n/g,'\n'));
  rows.chest[0]=Object.fromEntries(Object.entries(rows.chest[0]).reverse());
  write('chest');syncTables(dir);
  rows.chest[0].gold++;write('chest');
  assert.throws(()=>syncTables(dir),/data:generate/);
  assert.equal(readFileSync(snapshot,'utf8'),original);
  rows.chest[0].gold='8';write('chest');
  assert.throws(()=>syncTables(dir,true),/gold/);
  assert.equal(readFileSync(snapshot,'utf8'),original);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('invalid thresholds and missing references fail before a sandbox swap',()=>{
 const a=input();a.quality[0].high=21;assert.throws(()=>validate(a));
 const b=input();b.bounty[0].two=19;assert.throws(()=>validate(b));
 const c=input();c.chest[0].gemCap=7;assert.throws(()=>validate(c));
 const d=input();d.rank[3].id=2;assert.throws(()=>validate(d));
});
test('every D20 face agrees with the imported treasure, synthesis and bounty tables',()=>{
 for(let face=1;face<=20;face++){
  const band=SYNTHESIS_ROWS.find(r=>face<=r.high)!;
  for(let cap=2;cap<=5;cap++)for(let from=1;from<cap;from++){
   const reward=gemSynthesisOutcome(face,from,cap);
   assert.equal(reward.tier,face<=10?0:Math.min(cap,from+(face===20?2:1)));
   assert.equal(reward.count,face<=10?0:face===20&&from+1===cap?3:1);
   assert.equal(reward.tier,band.levels?Math.min(cap,from+band.levels):0);
  }
  for(const c of CHESTS){
   if(c.blueprint)continue;
   const row=CHEST_ROWS[c.tier-1],r=chestReward(421,c,{level:10*c.chapter,score:face});
   const chestBand=QUALITY_ROWS.find(q=>q.tier===c.tier&&face<=q.high)!;
   assert.equal(r.gold,c.tier===5?chestBand.divineGold+row.gold*c.chapter:Math.round(row.gold*c.chapter*(50+4*face+(face===20?40:0))/100));
   assert.equal(r.iron,chestBand.iron);
   assert.equal(r.gems.length,chestBand.lowGems+chestBand.midGems+chestBand.highGems);
   assert.equal(EQUIPMENT[r.item!].quality,QUALITY_ROWS.find(q=>q.tier===c.tier&&face<=q.high)!.grade);
  }
  const terms=CONTRACT_ROWS[0];
  assert.equal(bountyGold(3,face),(face+terms.chapterBonus*2)*(face===20?terms.criticalMultiplier:1));
  for(const legend of [false,true])assert.equal(bountyBands(legend).filter(r=>face>=r.lo&&face<=r.hi).length,1);
 }
});
test('synthesis full roll respects both chapter and level gates',()=>{
 assert.equal(gemSynthesisCap(3,3),2);
 assert.equal(gemSynthesisCap(2,4),2);
 assert.equal(gemSynthesisCap(3,4),3);
 assert.deepEqual(gemSynthesisOutcome(20,1,3),{tier:3,count:1,kind:'jump'});
 assert.deepEqual(gemSynthesisOutcome(20,2,3),{tier:3,count:3,kind:'capped'});
 assert.throws(()=>gemSynthesisOutcome(20,3,3));
});
test('data lab is refused in minigames and release exports even if the gameplay profile matches',async()=>{
 const root=mkdtempSync(join(tmpdir(),'sf-preview-'));
 try{
  const write=(path:string,content='')=>writeFileSync(join(root,path),content);
  write('game.js',profileFor('test').marker+' egg-road-v1-1234567890123456');
  verifyBuild(root,'test');
  mkdirSync(join(root,'data-lab'));
  assert.throws(()=>verifyBuild(root,'test'),/data lab/);
  write('index.html','<html><body></body></html>');
  await assert.rejects(require('../tools/data-lab/build.cjs').embed(root),/Only HTML/);
  rmSync(join(root,'game.js'));write('compiled.js',profileFor('release').marker);
  assert.throws(()=>verifyBuild(root,'release'),/data lab/);
  rmSync(join(root,'data-lab'),{recursive:true});
  await assert.rejects(require('../tools/data-lab/build.cjs').embed(root),/profile/);
  assert(!existsSync(join(root,'data-lab')));
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('embedding the data lab replaces the old launcher URL with a single content-versioned URL',async()=>{
 const root=mkdtempSync(join(tmpdir(),'sf-preview-launcher-'));
 try{
  const index=join(root,'index.html');
  writeFileSync(index,'<html><body>\n<script id="sf-web-data-lab" src="./data-lab/launcher.js"></script>\n<div id="GameDiv"></div></body></html>');
  writeFileSync(join(root,'compiled.js'),profileFor('test').marker+' egg-road-v1-1234567890123456');
  const {embed}=require('../tools/data-lab/build.cjs');
  await embed(root);
  const version=createHash('sha256').update(readFileSync(join(root,'data-lab','launcher.js'))).digest('hex').slice(0,12);
  const html=readFileSync(index,'utf8');
  assert.deepEqual([...html.matchAll(/<script id="sf-web-data-lab" src="([^"]+)"><\/script>/g)].map(match=>match[1]),[`./data-lab/launcher.js?v=${version}`]);
  assert.ok(html.indexOf('sf-web-data-lab')<html.indexOf('GameDiv'));
  await embed(root);
  assert.equal(readFileSync(index,'utf8'),html);
 }finally{rmSync(root,{recursive:true,force:true});}
});

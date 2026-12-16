const {strict:assert}=require('node:assert');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {once}=require('node:events');
const {createServer}=require('node:http');
const {chromium}=require('playwright');
const {compile}=require('./build.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sf-data-test-'));
const server=createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 const types={html:'text/html',css:'text/css',js:'text/javascript'};
 if(!/^[a-z]+\.(html|css|js)$/.test(name)||!fs.existsSync(path.join(dir,name))){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[name.split('.')[1]]+'; charset=utf-8');
 res.end(fs.readFileSync(path.join(dir,name)));
});
// Compare the compiled browser calculators to native game imports, not fixture copies.
async function compareRules(){
 const files=path.resolve(__dirname,'../../assets/scripts');
 require('tsx/cjs');
 const native=p=>require(path.join(files,p));
 const {CHESTS}=native('data/treasure/TreasureCatalog'),{AREAS}=native('data/world/WorldData');
 const {EQUIPMENT}=native('data/equipment/Equipment'),{chestReward}=native('treasure/common/TreasureRules');
 const {bountyBands,bountyGold}=native('automation/common/Bounty');
 const {evaluate}=require('../../../../tools/design/gem-simulation.cjs');
 const noSecrets=native('data/redemption/RedemptionCampaigns').REDEMPTION_CAMPAIGNS;

 const file=path.join(dir,'rules.js');
 const s=fs.readFileSync(file,'utf8');
 assert(!noSecrets.some(c=>s.includes(c.code)));
 const modulePath=path.join(dir,'check.mjs');
 fs.writeFileSync(modulePath,s);
 const {baseline,createRules}=await import(require('node:url').pathToFileURL(modulePath).href);
 const defaultSandbox=createRules(baseline);
 const validate=require('../game-data/validate.cjs');
 assert.deepEqual(defaultSandbox.validate(baseline),validate(baseline));
 for(const change of [{gold:'8'},{extra:1},{gemChance:1.01},{gemCap:99}]){
  const invalid=structuredClone(baseline);
  Object.assign(invalid.chest[0],change);
  assert.throws(()=>validate(invalid),error=>{
   assert.throws(()=>defaultSandbox.validate(invalid),{message:error.message});
   return true;
  });
 }
 let n=0;
 for(const planner of defaultSandbox.planners){
  const {id,fields,calculate}=planner;
  const defaults=Object.fromEntries(fields.map(f=>[f.key,f.value]));
  const run=extra=>{
   const result=calculate({...defaults,...extra});
   assert(result.stats.every(row=>row[1]!==undefined));
   assert(!JSON.stringify(result).includes('NaN'));
   assert(!result.rows.flat().some(v=>typeof v==='number'&&!Number.isFinite(v)),id);
   n++;return result;
  };
  const initial=run({});
  for(const f of fields){
   if(id==='simulation')continue;
   for(const v of f.options?.map(row=>row[0])??[f.min,f.max])run({[f.key]:v});
  }
  if(id==='chest'){
   for(const c of CHESTS){
    const r=run({id:c.id});
    r.rows.forEach((row,i)=>{
      const reward=chestReward(defaults.seed,c,{score:c.blueprint?undefined:i+1,level:defaults.level});
      assert.equal(row[1],reward.gold);assert.equal(row[2],reward.item?EQUIPMENT[reward.item].name:'—');assert.equal(row[5],reward.iron);
    });
   }
  }
  if(id==='bounty'){
   for(let level=6;level<=80;level++)for(const ring of [false,true]){
    const r=run({level,ring});
    for(const [face,pct,gold,tier] of r.rows){
     assert.equal(gold,bountyGold(defaults.chapter,face));
     assert.equal(tier,bountyBands(level).find(r=>r.lo<=face&&r.hi>=face).tier);
    }
   }
  }
  if(id==='simulation'){
   const cli=evaluate('check',defaults,500);assert.equal(initial.stats[0][1],cli.median+' 天');assert.equal(initial.stats[1][1],cli.d100+'%');
  }
 }
 console.log('OK: '+n+' calculations, all '+Object.keys(AREAS).length+' areas, '+CHESTS.length+' chests, 75 bounty levels, Web & CLI and no redemption codes');
}
async function test(){
 await compile(dir);
 await compareRules();
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const browser=await chromium.launch(fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.locator('.stats').waitFor({timeout:10000});
  const open=id=>page.locator('[data-id="'+id+'"]').tap();
  const readGold=async()=>Number((await page.locator('.stat strong').first().innerText()).replaceAll(',',''));
  for(const button of await page.locator('nav button').all()){
   await button.tap();
   const id=await button.getAttribute('data-id');
   assert(await page.locator('#warning').isHidden(),id);
   assert(await page.locator('main').evaluate(el=>el.clientWidth>=el.scrollWidth),id+' overflow');
   if(!['catalog','editor'].includes(id))assert.equal(await page.locator('.stat').count(),4,id);
  }
  await open('chest');
  const before=await readGold();
  await page.locator('#related').tap();
  const row=page.locator('input[name=gold]').nth(4),old=Number(await row.inputValue());
  await row.fill(String(old+31));
  await page.getByRole('button',{name:'应用并重算'}).tap();
  await page.locator('#related').tap();
  assert.equal(await readGold(),before+62);
  assert.equal(await page.locator('.prior').first().innerText(),'原值 '+before.toLocaleString('zh-CN'));
  await open('editor');
  await page.locator('input[name=gemChance]').first().fill('2');
  await page.getByRole('button',{name:'应用并重算'}).tap();
  assert(await page.locator('#warning').isVisible());
  assert.match(await page.locator('#warning').innerText(),/chest\.json 第 1 行 gemChance/);
  await open('chest');assert.equal(await readGold(),before+62);
  await page.locator('#restore').tap();assert.equal(await readGold(),before);
  assert.equal(await page.locator('.prior').count(),0);
  await open('bounty');
  const total=await readGold();
  await page.locator('[name=days]').fill('0');
  assert(await page.locator('#warning').isVisible());
  await page.locator('#reset').tap();
  assert.equal(await readGold(),total);
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#export').tap()]);
  const output=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(output.result.rows.length,20);
  await open('catalog');await page.getByRole('searchbox').fill('CHEST_ROWS');
  assert((await page.locator('pre').innerText()).includes('gemChance'));
  assert.deepEqual(failures,[]);
  console.log('Web 数据调试通过 · 横屏触控、所有模块、临时改值、拒绝错误值、还原、导出与查询');
 }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server.close();fs.rmSync(dir,{recursive:true,force:true});});

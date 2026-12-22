const {strict:assert}=require('node:assert');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {once}=require('node:events');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {chromium}=require('playwright');
const {compile}=require('./build.cjs');
const site=fs.mkdtempSync(path.join(os.tmpdir(),'sf-data-test-'));
const dir=path.join(site,'data-lab');
let server;
async function serve(){
 // Exercise the same HTTP headers as npm start, including Windows MIME overrides.
 fs.writeFileSync(path.join(site,'index.html'),'<!doctype html><body><script src="./data-lab/launcher.js"></script>');
 fs.copyFileSync(path.join(__dirname,'launcher.js'),path.join(dir,'launcher.js'));
 server=spawn(process.env.PYTHON_EXE||(process.platform==='win32'?'python':'python3'),
  [path.resolve(__dirname,'../serve-web.py'),'--port','0','--directory',site],
  {windowsHide:true,stdio:['ignore','pipe','inherit']});
 const lines=createInterface({input:server.stdout});
 const [line]=await Promise.race([once(lines,'line'),once(server,'exit')]);
 assert.match(line,/^Local game: http:\/\/127\.0\.0\.1:\d+\/$/);
 return line.slice('Local game: '.length);
}
// Compare the compiled browser calculators to native game imports, not fixture copies.
async function compareRules(){
 const files=path.resolve(__dirname,'../../assets/scripts');
 require('tsx/cjs');
 const native=p=>require(path.join(files,p));
 const {CHESTS}=native('data/treasure/TreasureCatalog'),{AREAS}=native('data/world/WorldData');
 const {EQUIPMENT}=native('data/equipment/Equipment'),{chestReward}=native('treasure/common/TreasureRules');
 const {bountyBands,bountyGold,bountyRoll}=native('automation/common/Bounty');
 const {evaluate}=require('../../../../tools/design/gem-simulation.cjs');
 const noSecrets=native('data/redemption/RedemptionCampaigns').REDEMPTION_CAMPAIGNS;

 const file=path.join(dir,'rules.mjs');
 const s=fs.readFileSync(file,'utf8');
 assert(!noSecrets.some(c=>s.includes(c.code)));
 const {baseline,createRules}=await import(require('node:url').pathToFileURL(file).href);
 const defaultSandbox=createRules(baseline);
 const validate=require('../game-data/validate.cjs');
 assert.deepEqual(defaultSandbox.validate(baseline),validate(baseline));
 for(const change of [{gold:'8'},{extra:1},{guildGold:1.01},{gemCap:99}]){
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
  if(id==='welcome'){
   const {bountyContents}=native('data/treasure/BountyChests');
   assert.deepEqual(initial.stats.map(r=>r[1]),[100,100,10,3]);
   const {spiritCosts}=native('data/pets/SpiritBestiary');
   assert.deepEqual(initial.contract.map(row=>row[1]),[10,10,10,10,10]);
   const edited=structuredClone(baseline);
   edited.spirit[4].fragmentGoal=55;
   const scenario=createRules(validate(edited)).planners.find(p=>p.id===id);
   assert.deepEqual(scenario.calculate({...defaults,tier:5}).contract.map(r=>r[2]),[55,110,165,220,275]);
   assert.deepEqual(run({ring:true}).stats.slice(2).map(r=>r[1]),[10,3.8]);
   for(const tier of [1,2,3,4,5])for(const ring of [false,true]){
    const view=run({tier,ring});
    assert.deepEqual(view.counts,[20,35-5*tier]);assert.equal(view.dice,ring&&tier!==5?2:1);
    const prices=spiritCosts(tier);
    assert.deepEqual(view.stats.slice(2).map(r=>r[1]),[prices[0],view.dice===2?3.8:3]);
    assert.deepEqual(view.contract.map(row=>row[1]),prices);
    assert.equal(view.contract[4][2],[50,100,150,200,250][tier-1]);
    for(const [face,,rank,gems,stat,quality,choice,goal,pieces] of view.rows){
     const p=bountyContents(tier,face,1,1);
     assert.equal(choice,'随机');assert.equal(pieces,Math.ceil(face/4));
     assert.equal(quality,['一阶·灵兽','二阶·珍兽','三阶·玄兽','四阶·圣兽','五阶·神兽'][tier-1]);
     assert.deepEqual([rank,gems,tier,stat==='自选',choice==='自选'],[p.stoneTier,p.stones,p.stars,p.chooseStat,p.chooseSpirit]);
     assert.equal(goal,prices[0]);
    }
   }
  }
  for(const f of fields){
   if(id==='simulation')continue;
   for(const v of f.options?.map(row=>row[0])??[f.min,f.max])run({[f.key]:v});
  }
  if(id==='chest'){
   for(const c of CHESTS){
    const r=run({id:c.id});
    r.rows.forEach((row,i)=>{
      const reward=chestReward(defaults.seed,c,{score:c.blueprint?undefined:i+1,level:defaults.level});
      assert.equal(row[1],reward.gold);assert.equal(row[2],reward.chooseItem?'自选'+reward.quality+'装备':reward.item?EQUIPMENT[reward.item].name:'—');
      assert.equal(row[3],reward.quality??'—');
      assert.deepEqual(r.rewards[i].gems,[1,2,3,4,5].map(t=>reward.gems.filter(n=>n===t).length));
      assert.equal(row[5],reward.iron);
    });
   }
  }
  if(id==='bounty'){
   const {GUILD_BOARDS}=native('data/automation/GuildPostings');
   const {guildTerms}=native('automation/common/Bounty');
   const {guildTier}=native('data/automation/GuildRewards');
   for(const board of GUILD_BOARDS)for(const ring of [true,false])for(const level of [6,board.level,80]){
    const view=run({board:board.id,level,ring,seed:42});
    const terms=guildTerms(Math.max(level,board.level),board.jobs[0]);
    assert.equal(view.chapter,terms.chapter);
    assert.equal(view.level,terms.level);
    assert.equal(view.count,defaults.days*(board.legend?1:defaults.orders));
    assert.equal(view.dice,1+Number(board.legend)+Number(ring));
    for(const [face,,gold,tier,,,box] of view.rows){
     assert.equal(gold,bountyGold(terms.chapter,face));
     assert.equal(tier,bountyBands(board.legend).find(b=>face>=b.lo&&face<=b.hi).tier);
     assert.equal(box,['','普通','精良','稀有','史诗','神铸'][guildTier(board.legend?'legend':'ordinary',face)]);
    }
   }
   for(const ring of [false,true]){
    const spirit=run({board:'any',ring,spirit:true,seed:42});
    assert.deepEqual(spirit.tiers.map(t=>t.hi),[10,14,17,19,20]);
    assert.equal(spirit.dice,ring?2:1);
    const premium=run({board:'mountainLegend',ring,spirit:true,seed:42});
    assert.equal(premium.dice,1);
    assert.deepEqual(premium.tiers.map(t=>[t.tier,t.probability]),[[4,.5],[5,.5]]);
    assert.ok(premium.sample.rolls.every(t=>t.tier===(t.score>10?5:4)));
   }
   const legend=run({board:'mountainLegend',level:20,orders:10,days:7,ring:true});
   assert.equal(legend.dice,3);assert.equal(legend.count,7);
   assert.equal(legend.rows[18][6],'神铸');
   assert.equal(legend.columns.length,7);
   assert(legend.rows.every(row=>row.length===legend.columns.length));
   const dock=run({board:'dock',chapter:2,level:20});
   assert.deepEqual(dock.rows.map(row=>[row[2],row[3]]),run({board:'any',chapter:1,level:8}).rows.map(row=>[row[2],row[3]]));
   for(const ring of [true,false]){
    const seed=9876,orders=3,days=2;
    const {tiers,sample}=run({seed,orders,days,ring});
    assert.equal(sample.rolls.length,orders*days);
    assert.equal(sample.counts.reduce((a,b)=>a+b,0),orders*days);
    assert(Math.abs(tiers.reduce((a,b)=>a+b.probability,0)-1)<1e-9);
    sample.rolls.forEach((row,i)=>{
     const {first,score,tier,gold}=bountyRoll(seed,{serial:i+1,chapter:defaults.chapter,level:defaults.level,area:'',lucky:ring,policy:'safe'});
     assert.deepEqual(row,{first,score,tier,gold});
    });
   }
   for(let level=6;level<=80;level++)for(const ring of [false,true]){
    const r=run({level,ring});
    for(const [face,pct,gold,tier] of r.rows){
     assert.equal(gold,bountyGold(defaults.chapter,face));
     assert.equal(tier,bountyBands(false).find(r=>r.lo<=face&&r.hi>=face).tier);
    }
   }
  }
  if(id==='gems'){
   const {gemSynthesisScore}=native('gems/common/GemWorkshop');
   const {gemSynthesisOutcome,GEM_POLICY,gemValueText}=native('data/gems/Gems');
   const {GEM_SYNTHESIS_FEES}=native('data/economy/Economy');
   assert.equal(initial.simulation,undefined);
   assert.equal(initial.bands.reduce((sum,band)=>sum+band.percent,0),100);
   assert.deepEqual(initial.bands.map(b=>b.percent),[50,45,5]);
   assert.equal(initial.successRate,50);
   assert.equal(run({tier:5,cap:3}).recipe.tier,3);
   for(const [tier,cap] of [[2,2],[2,3],[3,3],[3,4],[5,5]]){
    const plan=run({tier,cap});
    for(const band of plan.bands)for(let face=band.low;face<=band.high;face++){
     const expected=gemSynthesisOutcome(face,tier-1,cap);
     assert.deepEqual(plan.outcomes[face-1],expected);
     assert.equal(band.count,expected.count);
     assert.equal(plan.rows[face-1][3],expected.count);
     assert.equal(plan.rows[face-1][4],GEM_SYNTHESIS_FEES[tier-1]);
    }
   }
   const seed=73102;
   for(const [tier,cap,stat,n] of [[2,2,'power',10],[2,3,'power',1000],[3,3,'criticalChance',1],[4,5,'armor',100],[5,5,'criticalDamage',10000]]){
    const result=run({tier,cap,stat,n,seed});
    const scores=Array.from({length:n},(_,i)=>gemSynthesisScore(seed,stat,tier-1,i+1));
    const successes=scores.filter(face=>face>10).length,fullRolls=scores.filter(face=>face===20).length;
    const total=successes+(tier===cap?2*fullRolls:0);
    const counts={};
    if(total)counts[tier]=tier===cap?total:successes-fullRolls;
    if(tier<cap&&fullRolls)counts[tier+1]=fullRolls;
    assert.deepEqual(result.simulation,{seed,scores,total,counts,successes,failures:n-successes,fullRolls});
    assert.equal(result.recipe.effect,gemValueText(stat,tier));
    assert.equal(result.stats[0][1],n*GEM_POLICY.inputGems);
    assert.equal(result.stats[1][1],n*GEM_SYNTHESIS_FEES[tier-1]);
   }
   const edited=structuredClone(baseline);
   edited.synthesis[0].high--;
   edited.synthesis[2].cappedGems++;
   edited.shop[0].inputGems++;
   const modified=createRules(validate(edited)).planners.find(p=>p.id===id).calculate({...defaults,seed});
   assert.equal(modified.bands[0].high,edited.synthesis[0].high);
   assert.equal(modified.rows[19][3],edited.synthesis[2].cappedGems);
   assert.equal(modified.stats[0][1],defaults.n*edited.shop[0].inputGems);
   assert.notEqual(modified.stats[3][1],initial.stats[3][1]);
  }
  if(id==='forge'){
   const {forgingRolls,forgingValue,forgingCost,forgingAmount,forgingRange}=native('data/crafting/EquipmentForging');
   for(const [item] of fields[0].options){
    const {enhancement:r,picked,stats,rows}=run({id:item,seed:555,rank:8});
    const history=forgingRolls(555,EQUIPMENT[item],picked+1),last=history.at(-1);
    assert.deepEqual(r.rolls,history);
    const itemDef=EQUIPMENT[item];
    assert.deepEqual(stats.map(s=>s[1]),['gold','iron','runes','cores'].map(k=>rows.slice(0,picked+1).reduce((sum,[rank])=>sum+forgingCost(itemDef,rank)[k],0)));
    const band=forgingRange(itemDef,last.stat,picked+1);
    assert.deepEqual(r.gains,Array.from({length:20},(_,i)=>forgingValue(last.stat,forgingAmount(band,i+1))));
    assert.equal(r.gains[last.score-1],forgingValue(last.stat,last.amount));
   }
  }
  if(id==='proposal'||id==='chest'){
   for(const tier of [1,5]){
    const next=defaultSandbox.trialInputs(id,{...defaults,tier},100);
    assert.equal(next.score,Math.max(...next.faces));
    assert.equal(next.faces.length,id==='proposal'&&tier===1?2:1);
    if(id==='chest')assert.equal(next.score,run(next).natural);
   }
  }
  if(['bounty','gems','chest','forge','proposal'].includes(id)){
   for(const input of id==='chest'?[{},...['guild:2','guild:3','guild:4','guild:5','highland-blueprint-setting-1'].map(id=>({id}))]:[{}]){
    const values={...defaults,n:25,...input};
    const sample=defaultSandbox.batchSamples(id,values,321);
    const {records,count,totals,histogram}=sample;
    assert.deepEqual(defaultSandbox.batchSamples(id,values,321),sample);
    assert.equal(count,id==='bounty'?defaults.orders*defaults.days:25);
    assert.equal(records.length,count);
    if(histogram.length)assert.deepEqual(histogram,Array.from({length:20},(_,i)=>records.filter(r=>r.score===i+1).length));
    if(id==='gems'){
     const s=run({...values,seed:321}).simulation;
     assert.deepEqual(s.counts,totals.gems);assert.equal(s.failures,totals.failures);
     assert.equal(totals.costs.gold,initial.recipe.fee*count);
    }
    if(id==='bounty'){
     assert.equal(totals.gold,run({...values,seed:321}).sample.gold);
     assert.equal(totals.boxes,count);assert.equal(totals.drills,count);assert.deepEqual(totals.gems,{});
    }
    for(const row of records.filter(r=>r.seed)){
     const trial=defaultSandbox.trialInputs(id,values,row.seed),r=run(trial);
     const one=r.rows[r.picked];
     if(id==='forge'){
      assert.equal(row.score,r.enhancement.score);
      assert.equal(row.gain,r.enhancement.gains[row.score-1]);
      assert.equal(totals.costs.gold,r.stats[0][1]*count);
     }else{
      assert.equal(row.gold,one[id==='chest'?1:2]);
      assert.deepEqual(row.materials,one.slice(id==='chest'?5:8));
      if(r.site?.blueprint)assert.deepEqual(row.faces,[]);
      else assert.deepEqual(row.faces,trial.faces);
     }
    }
   }
  }
  if(id==='skills'){
   const {COMBAT_SKILL_LIST}=native('data/combat/PureSkills');
   const {skillUnlocked}=native('progression/common/Progression');
   for(const skill of COMBAT_SKILL_LIST)for(const rank of skill.ranks){
    const view=run({id:skill.id,rank:rank.rank}),row=view.rows[view.picked];
    assert.equal(row[1],skill.unlockLevel);
    assert.equal(skillUnlocked(skill.id,row[1]),true);
    if(row[1]>1)assert.equal(skillUnlocked(skill.id,row[1]-1),false);
    assert.equal(view.effects[view.picked],rank.upgradeEffect);
    if(view.passive){assert.equal(view.stats[2][1],skill.unlockLevel);continue;}
    assert.equal(row[3],defaults.power*rank.maxDamagePerTargetS);
    assert.equal(row[4],rank.cooldownSeconds);
    assert.equal(row[5],rank.castRangeMetres);
    assert.equal(row[7],rank.targetLimit??skill.maxTargets??'范围内不限');
    assert.equal(view.stats[3][1],row[7]);
   }
  }
  if(id==='combat'){
   const {resolveDamage,resolvePlayerDamage}=native('data/combat/CombatBalance');
   const {equippedPenetration}=native('equipment/common/EquipmentDice');
   const {equipmentWeaponStrength}=native('data/equipment/Equipment');
   for(const item of Object.values(EQUIPMENT).filter(item=>item.slot==='weapon')){
    const strength=equipmentWeaponStrength(item.id,20),pen=equippedPenetration({equipment:{weapon:item.id},progression:{level:20}});
    const view=run({strength,guard:25});
    assert.equal(view.stats[0][1],resolveDamage(defaults.damage,defaults.rating,pen,.25));
    assert.equal(view.stats[1][1],resolvePlayerDamage(defaults.damage,defaults.rating,.25));
   }
  }
  if(id==='growth'){
   const {PLAYER_MAX_LEVEL:cap,PLAYER_MAX_XP,cumulativeXp,CAMPAIGN_MAX_LEVEL}=native('data/progression/CampaignProgression');
   const {takeCombatExperience}=native('progression/common/HuntingExperience');
   const {huntingKillExperience}=native('data/progression/HuntingExperience');
   for(let level=1;level<=cap;level++)for(const elite of [false,true]){
    const view=run({level,enemy:level,elite,target:cap});
    const xp=PLAYER_MAX_XP-cumulativeXp(level);
    assert.equal(view.rows[level-1][6],level===cap?0:huntingKillExperience(level,level));
    assert.equal(view.stats[0][1],xp);
    assert.equal(view.stats[1][1],takeCombatExperience({},0,level,huntingKillExperience(level,level,elite),xp));
    if(level===cap){assert.equal(view.stats[2][1],0);assert.equal(view.rows[cap-1][2],0);}
   }
   assert.equal(run({level:CAMPAIGN_MAX_LEVEL}).stats[1][1],0);
  }
  if(id==='maps'){
   for(const [area,a] of Object.entries(AREAS)){
    const view=run({area});
    assert.deepEqual(view.stats.map(s=>s[1]),[a.buildings.length,a.buildings.filter(b=>b.enter).length,a.enemies.length,CHESTS.filter(c=>c.area===area).length]);
    assert(view.rows.every(row=>Number.isFinite(row[2])&&Number.isFinite(row[3])));
    assert(view.rows.filter(row=>row[0]==='建筑'&&row[4]!=='—').every(row=>AREAS[row[4]]));
    assert.deepEqual(view.rows.filter(row=>row[0]==='敌人').map(row=>row[1]),a.enemies.map(e=>e.id));
    assert.deepEqual(view.rows.filter(row=>row[0]==='宝箱').map(row=>row[4]),CHESTS.filter(c=>c.area===area).map(c=>c.id));
   }
  }
  if(id==='pets'){
   const {PET_RESEARCH_COSTS:cost,PET_SKILLS}=native('data/pets/Pets');
   for(let books=1;books<=PET_SKILLS.length;books++)for(let rank=1;rank<cost.length;rank++){
    const view=run({books,rank});
    for(const [i,k] of ['gold','essence'].entries())assert.equal(view.stats[i][1],cost.slice(1,rank+1).reduce((total,r)=>total+books*r[k],0));
   }
  }
  if(id==='economy'){
   for(const c of native('data/economy/Economy').CHAPTER_ECONOMY)for(const share of [0,50,100]){
    const view=run({chapter:c.chapter,share});
    assert.equal(view.stats[0][1],c.total-c.exploration*(100-share)/100);
    assert.equal(view.stats[3][1],c.ordinaryGold);
   }
  }
  if(id==='proposal'){
   const {chestPrize}=native('data/treasure/ChestRewards');
   for(const source of ['map','repeat'])for(let tier=source==='map'?1:2;tier<=5;tier++){
    const view=run({tier,source,chapter:2,level:20});
    for(const row of view.rows){
     const p=chestPrize(tier,row[0],20,source==='map'?2:undefined);
     assert.equal(row[1].includes('自选宝石属性'),p.chooseGem);
     assert.deepEqual(row.slice(2),[p.gold,...[1,2,3,4,5].map(t=>p.gems.filter(g=>g===t).length),p.iron,p.runes,p.cores,p.healthPotions]);
    }
   }
  }
  if(id==='simulation'){
   const edited=structuredClone(baseline);
   edited.contract[0].dailyLimit=3;
   const scenario=createRules(validate(edited)).planners.find(p=>p.id===id);
   assert.equal(scenario.fields[0].max,3);
   assert.equal(scenario.fields[0].value,3);
   assert.deepEqual(scenario.calculate(defaults).stats,run({orders:3}).stats);
   const cli=evaluate('check',defaults,500);assert.equal(initial.stats[0][1],cli.median>initial.limit?'超过 '+initial.limit+' 天':cli.median+' 天');assert.equal(initial.stats[1][1],cli.d100+'%');
  }
 }
 console.log('OK: '+n+' calculations, all '+Object.keys(AREAS).length+' areas, '+CHESTS.length+' chests, 75 bounty levels, Web & CLI and no redemption codes');
}
async function rolling(page){
 assert(await page.locator('.roll-panel[data-state=rolling]').isVisible());
 assert(await page.locator('#export').isDisabled());
 assert.equal(await page.locator('.roll-face').count(),20);
 assert.equal(await page.locator('.roll-face[aria-current=true]').count(),0);
 assert.equal(await page.locator('.roll-totals,.roll-scoreline strong').count(),0);
 assert.equal(await page.locator('.batch-results').count(),0);
 assert.equal(await page.locator('.roll-skip').innerText(),'跳过动画');
}
async function settled(page,skip=true){
 if(skip)await page.locator('.roll-skip').tap();
 await page.locator('.roll-panel[data-state=settled]').waitFor({timeout:8000});
 const faces=await page.locator('.roll-die canvas').evaluateAll(nodes=>nodes.map(n=>+n.dataset.settled));
 const high=Math.max(...faces);
 assert.deepEqual(await page.locator('.roll-face b').allTextContents(),Array.from({length:20},(_,i)=>(i+1)+'点'));
 assert.equal(await page.locator('.roll-face[aria-current=true] b').textContent(),high+'点');
 assert.equal(await page.locator('.roll-scoreline strong').textContent(),high+'点');
 assert(await page.locator('.roll-face').evaluateAll(nodes=>nodes.every(n=>n.querySelector('span')?.textContent.length>0)));
 assert(await page.locator('.roll-totals').isVisible());
 assert(await page.locator('.roll-skip').isHidden());
 assert(await page.locator('.roll-die').isDisabled());
 assert.equal(await page.getByText(/重播/).count(),0);
 assert(await page.locator('#export').isEnabled());
 return faces;
}
async function test(){
 await compile(dir);
 await compareRules();
 const url=await serve();
 const browser=await chromium.launch(fs.existsSync(chromium.executablePath())?{}:{channel:'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  await page.goto(url);
  await page.route('**/rules.mjs*',route=>route.abort(),{times:1});
  assert.equal(await page.locator('#sf-web-data-lab-open').count(),0);
  assert.equal(await page.locator('dialog iframe').getAttribute('src'),null);
  await page.keyboard.press('F9');
  const lab=page.frameLocator('dialog iframe');
  await lab.locator('#retry').waitFor({timeout:5000});
  assert(await lab.locator('#close').isVisible());
  await lab.locator('#retry').tap();
  await lab.locator('.stats').waitFor({timeout:10000});
  await lab.locator('[data-id=bounty]').tap();
  await lab.locator('.palette-open').tap();
  await page.keyboard.press('Escape');
  await lab.locator('#dice-palette').waitFor({state:'hidden',timeout:3000});
  assert(await lab.locator('#close').isVisible());
  await lab.locator('#close').tap();
  await page.locator('dialog').waitFor({state:'hidden',timeout:3000});
  // With WebGL unavailable, subpixel text metrics used to clip the front numeral.
  const centered=await page.evaluate(async()=>{
   const {TreasureD20:die}=await import('./data-lab/d20.mjs');
   const canvas=document.createElement('canvas');
   canvas.style.cssText='width:300px;height:240px';
   document.body.append(canvas);
   const get=HTMLCanvasElement.prototype.getContext;
   try{
    HTMLCanvasElement.prototype.getContext=function(id,...args){return id.startsWith('webgl')?null:get.call(this,id,...args)};
    die.draw(canvas,die.still(16),'silver');
    const ctx=canvas.getContext('2d'),x=canvas.width/2,y=canvas.height*.52;
    const ink=dx=>ctx.getImageData(x+dx,y-10,12,20).data.some((v,i,a)=>i%4===0&&v<68&&a[i+3]>245);
    return ink(-12)&&ink(0);
   }finally{
    HTMLCanvasElement.prototype.getContext=get;
    canvas.remove();
   }
  });
  assert(centered,'Canvas fallback should show both digits of 16 on the front face');
  await page.goto(url+'data-lab/');
  await page.locator('.stats').waitFor({timeout:10000});
  const open=id=>page.locator('[data-id="'+id+'"]').tap();
  const readGold=async()=>Number((await page.locator('.stat strong').first().innerText()).replaceAll(',',''));
  for(const button of await page.locator('nav button').all()){
   await button.tap();
   const id=await button.getAttribute('data-id');
   assert(await page.locator('#warning').isHidden(),id);
   assert(await page.locator('main').evaluate(el=>el.clientWidth>=el.scrollWidth),id+' overflow');
   if(!['catalog','editor'].includes(id)){
    const slots=await page.locator('.stat').count();
    if(id==='chest')assert(slots>=4);
    else assert.equal(slots,4,id);
    assert.equal(await page.locator('.stat .resource').count(),slots,id);
   }else assert(await page.locator('.resource').count()>0,id);
   await page.locator('img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
   assert(await page.locator('svg.resource use').evaluateAll(uses=>uses.every(u=>u.getBBox().width>0)),id);
   if(!['catalog','editor','gems'].includes(id)){
    assert(await page.locator('.forecast h2').isVisible(),id);
    const more=page.locator('.plan-details');
    if(['maps','simulation'].includes(id))assert.equal(await more.count(),0,id);
    else{
     assert(await more.locator('table').isVisible(),id);
     assert(await more.locator('.scroll').evaluate(el=>el.clientHeight===el.scrollHeight),id);
    }
   }
  }
  await open('gems');
  const sample=page.locator('.roll-report'),simulate=page.locator('#gem-simulate');
  await page.locator('#gem-product img').evaluate(img=>img.decode());
  assert(await sample.isHidden());
  assert.equal(await page.locator('.roll-face').count(),20);
  assert.equal(await page.locator('#inputs table').count(),0);
  assert.match(await page.locator('#gem-fee').innerText(),/40 金币/);
  assert.match(await page.locator('.roll-face').nth(9).innerText(),/失败/);
  assert.match(await page.locator('.roll-face').nth(10).innerText(),/2级 ×1/);
  assert.match(await page.locator('.roll-face').last().innerText(),/2级 ×3/);
  await simulate.tap();
  await rolling(page);
  const [firstFace]=await settled(page,false);
  assert.equal(await page.locator('[name=n]').count(),0);
  assert(await page.locator('.roll-die canvas').evaluate(c=>c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>0));
  const result=await sample.innerText();
  const beforeStats=await page.locator('.stats').innerText();
  await page.locator('#gem-bands button').nth(1).tap();
  assert.equal(await page.locator('#gem-bands [aria-pressed=true]').count(),1);
  await page.locator('[name=score]').selectOption('16');
  assert.match(await page.locator('#gem-preview-yield').innerText(),/2 级 × 1 颗/);
  assert.equal(await page.locator('.stats').innerText(),beforeStats);
  assert.equal(await sample.innerText(),result);

  const [report]=await Promise.all([page.waitForEvent('download'),page.locator('#export').tap()]);
  const exported=JSON.parse(fs.readFileSync(await report.path(),'utf8'));
  assert.equal(exported.result.simulation.seed,exported.parameters.seed);
  assert.equal(exported.result.simulation.scores.length,1);
  assert.equal(exported.result.simulation.scores[0],firstFace);
  assert.deepEqual(await page.locator('.stat .resource').evaluateAll(nodes=>nodes.map(n=>n.dataset.resource)),['tier-1','gold','success','failure']);
  assert.equal(exported.result.simulation.total,exported.result.simulation.scores.reduce((sum,face)=>sum+exported.result.rows[face-1][3],0));
  const preview=page.locator('#gem-preview-yield');
  await page.locator('[name=score]').selectOption('10');
  assert.match(await preview.innerText(),/失败 · 0 颗/);
  await page.locator('[name=score]').selectOption('20');
  await page.locator('[name=cap]').selectOption('3');
  assert.match(await preview.innerText(),/3 级 × 1 颗/);
  await page.locator('[name=tier]').selectOption('3');
  assert.match(await preview.innerText(),/3 级 × 3 颗/);
  assert.equal(await page.locator('.stat:first-child .resource').getAttribute('data-resource'),'tier-2');
  assert.equal(await preview.locator('.resource').getAttribute('data-resource'),'tier-3');
  await page.locator('[name=cap]').selectOption('2');
  assert.equal(await page.locator('[name=tier]').inputValue(),'2');
  assert.match(await preview.innerText(),/2 级 × 3 颗/);
  assert.equal(await page.locator('[name=tier] option[value="5"]').evaluate(option=>option.disabled),true);
  await page.locator('[name=cap]').selectOption('5');
  await page.locator('[name=tier]').selectOption('5');
  assert(await sample.isHidden());
  assert.match(await page.locator('#gem-unlock').innerText(),/按 5 级上限试算/);
  await page.locator('[name=stat]').selectOption('criticalChance');
  for(const [id,tier] of [['material',4],['product',5]]){
   const gem=page.locator('#gem-'+id+' img').first();
   await gem.evaluate(img=>img.decode());
   assert.match(await gem.getAttribute('src'),new RegExp('criticalChance-'+tier+'[.]png'));
  }
  assert.match(await page.locator('#gem-effect').innerText(),/%/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await simulate.tap();
  await page.locator('.roll-die canvas[data-settled]').waitFor({timeout:1500});
  assert(await page.locator('.roll-skip').isHidden());
  await settled(page,false);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#reset').tap();
  assert.equal(await page.locator('.stats').innerText(),beforeStats);
  await open('chest');
  assert.equal(await page.locator('.roll-face[data-quality=神器]').count(),4);
  assert.equal(await page.locator('.roll-face[data-quality=传奇]').count(),6);
  assert.equal(await page.locator('.roll-face[data-quality=史诗]').count(),10);
  const before=await readGold();
  await page.locator('#related').tap();
  const row=page.locator('input[name=gold]').nth(4),old=Number(await row.inputValue());
  await row.fill(String(old+31));
  await page.getByRole('button',{name:'应用并重算'}).tap();
  await page.locator('#related').tap();
  assert.equal(await readGold(),before+62);
  assert.equal(await page.locator('.prior').first().innerText(),'原值 '+before.toLocaleString('zh-CN'));
  await open('editor');
  await page.locator('input[name=guildGold]').first().fill('-1');
  await page.getByRole('button',{name:'应用并重算'}).tap();
  assert(await page.locator('#warning').isVisible());
  assert.match(await page.locator('#warning').innerText(),/请检查 行会基数 1 的值/);
  await open('chest');assert.equal(await readGold(),before+62);
  await page.locator('#restore').tap();assert.equal(await readGold(),before);
  assert.equal(await page.locator('.prior').count(),0);
  await open('bounty');
  const total=await readGold();
  await page.locator('[name=level]').fill('0');
  assert(await page.locator('#warning').isVisible());
  await page.locator('#reset').tap();
  assert.equal(await readGold(),total);
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#export').tap()]);
  const output=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(output.result.rows.length,20);
  await open('catalog');await page.getByRole('searchbox').fill('CHEST_ROWS');
  assert.match(await page.locator('.records').innerText(),/行会基数/);
  assert(await page.locator('pre').isHidden());
  await page.getByText('查看原始 JSON 和来源').tap();
  assert((await page.locator('pre').innerText()).includes('guildGold'));
  await page.getByText('到沙盒调整').tap();
  assert.equal(await page.locator('[name=table]').inputValue(),'chest');
  await page.locator('#related').tap();
  assert.equal(await page.getByRole('searchbox').inputValue(),'CHEST_ROWS');
  await page.getByRole('searchbox').fill('no-such-entry-8652');
  assert(await page.locator('#export').isHidden());
  await page.getByText('清空筛选').tap();
  await page.locator('.choices button').getByText('强化').tap();
  assert.match(await page.locator('.lookup h2').innerText(),/强化/);
  await testBatches(page,open);
  await testPlans(page,open);
  assert.deepEqual(failures,[]);
  console.log('Web 数据调试通过 · 横屏触控、所有模块、临时改值、拒绝错误值、还原、导出与查询');
 }finally{await browser.close();}
}
async function testPalette(page,field,roll){
 const open=()=>page.locator('.palette-open').tap();
 const panel=page.locator('#dice-palette');
 const done=()=>panel.getByText('完成',{exact:true}).tap();
 const colors=()=>page.locator('.roll-die canvas').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).filter));
 const initial=await colors(),result=await page.locator('.roll-report').innerText();
 assert.equal(new Set(initial).size,3);
 // Sample raw canvas pixels to distinguish gold, violet and bright silver,
 // even when a CSS filter supplies a custom colour.
 const materials=()=>page.locator('.roll-die canvas').evaluateAll(nodes=>nodes.map(canvas=>{
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
  let r=0,g=0,b=0,n=0,lit=0,ink=0,tinted=0,deepShadow=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]>250){
   r+=data[i];g+=data[i+1];b+=data[i+2];n++;
   if(data[i+1]>=204)lit++;
   // Downsampling blends the fine dark strokes with a silver background.
   if(data[i+1]<100)ink++;
   else if(data[i+1]<113)deepShadow++;
   if(Math.abs(data[i+2]-data[i])>14)tinted++;
  }
  if(r>b*1.5)return 'gold';
  if(b>g*1.3)return 'purple';
  // Check individual pixels too: a blue bevel barely changes the mean face colour.
  const neutral=Math.abs(r-g)<4*n&&Math.abs(b-g)<10*n&&tinted<.01*n;
  // Keep the facets legible in shadow without lightening the dark numeral.
  return neutral&&g>170*n&&g<210*n&&lit>.25*n&&ink>.008*n&&deepShadow<.055*n?'silver':'unknown';
 }));
 assert.deepEqual(await materials(),['gold','purple','silver']);
 await open();
 await panel.getByText('水晶紫').tap();
 assert.deepEqual(await materials(),['purple','purple','purple']);
 await panel.getByText('亮银').tap();
 assert.deepEqual(await materials(),['silver','silver','silver']);
 assert.equal(await page.locator('.roll-report').innerText(),result);
 assert(await panel.evaluate(el=>el.scrollWidth===el.clientWidth&&el.scrollHeight===el.clientHeight));
 assert.equal(await panel.locator('[data-color]').count(),6);
 await panel.getByText('深海蓝').tap();
 const blue=await colors();
 assert.deepEqual(await materials(),['gold','gold','gold']);
 assert.equal(new Set(blue).size,1);
 assert.notEqual(blue[0],initial[0]);
 await panel.getByText('传奇骰',{exact:true}).tap();
 await panel.getByText('翡翠绿').tap();
 await done();
 const mixed=await colors();
 assert.notEqual(mixed[1],blue[1]);
 assert.deepEqual(mixed,[blue[0],mixed[1],blue[2]]);
 assert.equal(await page.locator('.roll-report').innerText(),result);
 // With the ring removed the second die is still the legendary bonus.
 await field('ring').selectOption('false');
 await roll();assert.equal((await settled(page)).length,2);
 assert.deepEqual(await colors(),mixed.slice(0,2));
 assert.match(await page.locator('.roll-pair').innerText(),/传奇骰/);
 await open();await panel.getByText('恢复默认').tap();await done();
 assert.deepEqual(await colors(),initial.slice(0,2));
 assert.deepEqual(await materials(),['gold','purple']);
}
async function testPlans(page,open){
 const field=name=>page.locator('#inputs [name='+name+']');
 const values=()=>page.locator('.forecast strong').allInnerTexts();
 const roll=()=>page.locator('.lead .primary').tap();
 const headline=()=>page.locator('.lead h2').innerText();
 await open('bounty');
 const expected=await values();
 const detail=page.locator('.plan-details');
 assert.equal(await field('chest').count(),0);
 assert.deepEqual(await detail.locator('th').allTextContents(),['点数','命中概率','金币','开孔材料','宝箱']);
 assert.equal(await detail.locator('tbody tr').count(),20);
 assert.equal(await detail.locator('tbody tr').nth(16).locator('td').nth(4).textContent(),'精良宝箱');
 assert.equal(await detail.locator('tbody tr').nth(16).locator('td').nth(1).textContent(),'8.25%');
 await roll();
 await rolling(page);
 assert.deepEqual(await values(),expected);
 assert.equal(await detail.locator('.picked').count(),0);
 const pair=await settled(page,false);
 assert.equal(pair.length,2);
 assert.equal(await detail.locator('.picked td').first().textContent(),String(Math.max(...pair)));
 await detail.locator('summary').tap();
 assert(await detail.locator('table').isHidden());
 await detail.locator('summary').tap();
 assert.match(await page.locator('.roll-pair').innerText(),pair[1]>pair[0]?/取幸运骰/:/取基础骰/);
 assert.equal(await field('days').count(),0);
 await field('board').selectOption('dock');
 assert(await field('chapter').isDisabled());
 assert.equal(await field('chapter').inputValue(),'1');
 assert.match(await page.locator('.lead').innerText(),/上限 8 级/);
 await field('board').selectOption('mountainLegend');
 assert.equal(await field('chapter').inputValue(),'2');
 assert(await page.locator('.roll-report').isHidden());
 await roll();
 assert.equal((await settled(page)).length,3);
 await testPalette(page,field,roll);
 await field('board').selectOption('any');
 await roll();
 assert.equal((await settled(page)).length,1);
 await open('chest');
 const seed=await field('seed').inputValue(),score=await field('score').inputValue();
 await roll();
 await rolling(page);
 assert.equal(await field('seed').inputValue(),seed);
 assert.equal(await field('score').inputValue(),score);
 const summary=page.locator('.forecast .stats');
 const headerHeight=()=>page.locator('.forecast').evaluate(node=>node.offsetHeight);
 assert.equal(await summary.count(),0);
 const rollingHeight=await headerHeight();
 const [face]=await settled(page);
 assert.equal(await field('score').inputValue(),String(face));
 assert((await headline()).includes(face+' 点'));
 assert.equal(await summary.count(),0);
 assert.equal(await headerHeight(),rollingHeight);
 await roll();await rolling(page);
 assert.equal(await summary.count(),0);
 assert.equal(await headerHeight(),rollingHeight);
 await settled(page,false);
 assert.equal(await headerHeight(),rollingHeight);
 await page.getByRole('button',{name:'行会宝箱',exact:true}).tap();
 assert.equal(await page.locator('.roll-face[data-quality=神器]').count(),4);
 assert.equal(await page.locator('.roll-face[data-quality=传奇]').count(),6);
 assert.equal(await page.locator('.roll-face[data-quality=史诗]').count(),10);
 const colors=await page.locator('.roll-face[data-quality] span:first-of-type').evaluateAll(labels=>labels.map(el=>getComputedStyle(el).color));
 assert.equal(new Set(colors).size,3);
 await page.locator('.roll-face').nth(16).tap();
 assert.equal(await field('score').inputValue(),'17');
 assert.equal(await page.locator('.roll-face[aria-current=true]').count(),0);
 assert.equal((await values())[1],'神器');
 await roll();await rolling(page);
 assert.equal(await summary.count(),0);
 assert.equal(await page.locator('.roll-face[data-quality=神器]').count(),4);
 assert.equal((await settled(page)).length,1);
 await field('id').selectOption('guild:4');
 await roll();assert.equal((await settled(page)).length,2);
 await page.getByRole('button',{name:'地图宝箱',exact:true}).tap();
 await field('id').selectOption('highland-blueprint-setting-1');
 assert(await field('score').isDisabled()&&await field('level').isDisabled());
 assert.equal(await page.locator('.roll-panel').count(),0);
 assert.match(await headline(),/钥匙/);
 assert.equal(await detail.count(),0);
 await open('forge');
 await roll();
 await rolling(page);
 await settled(page);
 assert((await page.locator('.roll-reward').innerText()).includes(await page.locator('.roll-face[aria-current=true] span').last().innerText()));
 await page.locator('.comparison button').first().tap();
 assert.equal(await field('rank').inputValue(),'1');
 assert.deepEqual(await values(),await page.locator('.values dd').allInnerTexts());
 await open('combat');
 assert.match(await page.locator('#inputs').innerText(),/武器强度/);
 await field('strength').fill('0');
 assert.match(await page.locator('.lead').innerText(),/增加 0 点/);
 await open('skills');
 await field('id').selectOption('BOW_02');
 assert.equal((await values())[3],'2');
 assert.match(await headline(),/连穿箭/);
 assert.match(await page.locator('.lead').innerText(),/解锁等级 2 级/);
 await page.locator('.comparison button').last().tap();
 assert.equal((await values())[3],'6');
 await field('id').selectOption('THU_02');
 assert.equal((await values())[3],'8');
 await field('rank').selectOption('1');
 assert.equal((await values())[3],'2');
 await field('id').selectOption('WAR_04');
 assert.equal((await values())[3],'范围内不限');
 await page.locator('.comparison button').last().tap();
 assert.equal(await field('rank').inputValue(),'5');
 await field('id').selectOption({label:await field('id').locator('option').filter({hasText:'战艺精通'}).innerText()});
 assert(await field('power').isDisabled());
 assert.match(await headline(),/被动/);
 assert.equal(await detail.count(),0);
 await open('growth');
 await field('level').fill(await field('target').inputValue());
 assert.deepEqual((await values()).slice(0,3),['0','0','0']);
 await field('level').fill('20');await field('target').fill('19');
 assert.equal((await values())[0],'0');
 await open('economy');await page.getByText('探索 100%',{exact:true}).tap();
 const income=await values();assert.equal(income[0],income[1]);
 await open('pets');await page.locator('.comparison button').first().tap();
 assert.equal((await values())[0],'0');
 await open('proposal');
 assert.equal(await field('tier').locator('option[value="1"]').evaluate(option=>option.disabled),true);
 assert.equal(await field('ring').isDisabled(),true);
 const proposal=await values();
 await page.locator('.choices button').first().tap();
 await roll();
 await rolling(page);
 assert.equal(await summary.count(),0);
 assert.equal((await settled(page)).length,1);
 assert.deepEqual((await values()).slice(2),proposal.slice(2));
 await field('tier').selectOption('4');
 await roll();
 await rolling(page);
 assert.equal((await settled(page)).length,2);
 await open('simulation');assert.equal(await page.locator('.comparison .chosen').count(),1);
 await open('maps');
 assert.equal(await field('area').inputValue(),'S01-T1');
 await page.getByRole('searchbox').fill('S02');
 assert.equal(await field('area').inputValue(),'S02');
 await page.getByRole('searchbox').fill('白鹿桥镇');
 assert.equal(await field('area').inputValue(),'S01');
 assert.equal(await page.getByText('扶起车边的赫莎').count(),1);
 assert.equal(await page.getByText('试开宝箱').count(),1);
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:844});
  for(const b of await page.locator('nav button').all()){
   await b.tap();
   const id=await b.getAttribute('data-id');
   assert(await page.locator('#warning').isHidden(),id);
   assert(await page.locator('main').evaluate(el=>el.clientWidth>=el.scrollWidth),id+' overflow '+width);
  }
 }
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{server?.kill();fs.rmSync(site,{recursive:true,force:true});});

async function testBatches(page,open){
 const mode=async name=>page.locator('#trial-mode button[data-mode='+name+']').tap();
 const run=()=>page.locator('.batch-setup .primary').tap();
 const size=page.locator('[name=n]');
 for(const id of ['bounty','chest','gems','forge','proposal']){
  await open(id);
  const single=await page.locator('.roll-face').allInnerTexts();
  assert.equal(single.length,20);
  assert.equal(await page.locator('.roll-faces').evaluate(grid=>new Set([...grid.children].map(c=>c.offsetTop)).size),4);
  await mode('batch');
  assert.equal(await page.locator('.roll-face').count(),0);
  assert(await page.locator('#export').isHidden());
  const count=id==='bounty'?70:id==='gems'?10000:10;
  if(id==='gems'){
   await size.fill('0');
   assert(await page.locator('#warning').isVisible());
   await size.fill('10000');
   await run();
   await mode('single');await mode('batch');
   assert.equal(await page.locator('.batch-results').count(),0);
  }
  await run();
  assert.equal(await page.locator('.batch-results').count(),0);
  assert(await page.locator('#export').isHidden());
  await page.locator('.roll-skip').tap();
  const bars=page.locator('.batch-bars b');
  await bars.first().waitFor();
  const distribution=await bars.allTextContents();
  assert.equal(distribution.length,20);
  assert.equal(distribution.reduce((n,t)=>n+Number(t.replaceAll(',','')),0),count);
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#export').tap()]);
  const report=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(report.mode,'batch');
  assert.equal(report.result.records.length,count);
  assert(await page.locator('.batch-history .roll-records').isVisible());
  const offset=count>10?10:0;
  if(offset)await page.locator('.roll-pages button').last().tap();
  await page.locator('.roll-records button').first().tap();
  assert.deepEqual(await settled(page,false),report.result.records[offset].faces);
  await page.getByText('返回批量结果').tap();
  assert.deepEqual(await bars.allTextContents(),distribution);
  await mode('single');
  assert.deepEqual(await page.locator('.roll-face').allInnerTexts(),single);
  await mode('batch');
  assert.deepEqual(await bars.allTextContents(),distribution);
  if(id==='chest'){
   await page.locator('[name=id]').selectOption('highland-blueprint-setting-1');
   await run();
   assert.equal(await page.locator('.roll-die,.batch-bars').count(),0);
   assert.equal(await page.locator('.key-reward').count(),10);
  }
  await mode('single');
 }
}

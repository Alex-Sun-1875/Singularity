const {chromium,devices}=require('../../../src/cocos/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const dest=path.resolve(__dirname,'../../../../Singularity-asset-archive/work/hero-refinement',process.argv[2]||'conceptWorld');
 fs.mkdirSync(dest,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const start=Date.now();await page.goto('http://127.0.0.1:7469/?view=2d&player=3d');
  await page.waitForFunction(()=>globalThis.System);await page.evaluate(async()=>{globalThis.cc=await System.import('cc');globalThis.app=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame')});
  await page.waitForFunction(()=>app()?.actors&&!app().loading||app()?.failure,undefined,{timeout:90000});
  const loaded=Date.now()-start;const intro=await page.evaluate(async()=>{
   const a=app();if(a.failure)throw Error(a.failure);
   const load=name=>System.import('chunks:///_virtual/'+name+'.ts');
   const [{startCheckpoint},{CHECKPOINTS}]=await Promise.all([load('QuickJourney'),load('QuickData')]);
   const node=CHECKPOINTS.find(c=>c.id==='highland-front@11');
   a.menu='quick';a.returnToMainMenu=false;a.store=a.quickStore();
   a.session=startCheckpoint(node,'BOW',a.query);await a.rebuild();
   a.hasJourney=true;a.menu='';a.clearInput(false);a.hud.clearModal();a.automation.stop();a.enabled=false;
   for(const id of ['W07','W01','W11'])await a.actors.preparePlayerWeapon(id);
   const g=a.session,s=g.state,hero=a.actors.player.active.get('player');
   const look=Math.atan2(a.camera.node.right.x,a.camera.node.right.z);
   globalThis.live=async(id,n)=>{
    const start=performance.now();g.cancelInput();s.action=null;s.cooldowns.basicAttack=0;s.projectiles.length=0;s.equipment.weapon=id;await a.effects.prepareEquipment(g);
    const seen=[];
    for(let i=-10;i<n;i++){
     const dt=1/60,moving=i>0;
     const inputs={x:moving?Math.sin(look-Math.PI/2):0,z:moving?Math.cos(look-Math.PI/2):0,aim:look,attack:i>=0};
     const events=g.advance(dt,inputs);a.process(events);a.actors.update(g,dt,moving,false,1);
     a.positionCamera(1);a.flatWorld?.update(a.camera,g);a.effects.update(g);
     seen.push(hero.state);
     await new Promise(r=>requestAnimationFrame(r));
    }
    return [id,...new Set(seen),hero.state,s.action?.kind,s.action?.elapsed,s.player.hp,(performance.now()-start)/1000];
   };
   return [s.area,cc.sys.isMobile,hero.metadata.appearanceRevision,look];
  });
  console.log(intro);
  const stats=await page.evaluate(async()=>{
   const d=cc.director.root.device,arr=[],draws=[],tris=[];
   for(let k=0;k<80;k++){
    const t=performance.now();
    await new Promise(r=>requestAnimationFrame(r));
    if(k>9){arr.push(performance.now()-t);draws.push(d.numDrawCalls);tris.push(d.numTris);}
   }
   const pct=(a,p)=>a.sort((a,b)=>a-b)[Math.floor(a.length*p)];
   return {frames:arr.length,p50:pct(arr,.5),p95:pct(arr,.95),draws:pct(draws,.5),tris:pct(tris,.5),
           memory:d.memoryStatus,heap:performance.memory?.usedJSHeapSize};
  });
  console.log(stats,loaded);
  for(const [id,n] of [['W07',40],['W11',13],['W01',9]]){
   console.log(await page.evaluate(([id,n])=>live(id,n),[id,n]));
   await page.screenshot({path:path.join(dest,id+'-world.png')});
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(dest,'info.json'),JSON.stringify({loaded,intro,stats,errors},null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

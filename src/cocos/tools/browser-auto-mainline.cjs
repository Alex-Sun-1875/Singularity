// A fresh Chromium profile runs the real ChapterGame frame loop and Cocos
// collision, interaction, travel and save code. The frame clock is accelerated
// for campaign QA; the results are not performance or frame-rate measurements.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');

const args=process.argv.slice(2);
const checkpoint=args.find(arg=>!arg.startsWith('--'))||'highland-front@11';
const rim=args.includes('--hrag-rim');
const directory=path.resolve(__dirname,'../test-results');
const prefix=path.join(directory,'auto-mainline-web-'+checkpoint.replace(/[^a-zA-Z0-9_-]/g,'-')+(rim?'-rim':''));
const report={checkpoint,rim,steps:[],errors:[],status:'running'};
const persist=()=>fs.writeFileSync(prefix+'.json',JSON.stringify(report,null,2));

async function setup(page){
 await page.goto(process.env.CHAPTER_URL||'http://127.0.0.1:7469/?view=2d&player=3d',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>!!globalThis.System);
 await page.evaluate(async()=>{
  const cc=await System.import('cc');
  window.gameApp=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');
 });
 await page.waitForFunction(()=>gameApp()?.actors&&!gameApp().loading&&!gameApp().failure,undefined,{timeout:90000});
 await page.mouse.click(10,10);
 await page.evaluate(async({checkpoint,rim})=>{
  const load=name=>System.import('chunks:///_virtual/'+name+'.ts');
  const [{startCheckpoint},{CHECKPOINTS},campaign]=await Promise.all([load('QuickJourney'),load('QuickData'),load('CampaignStages')]);
  const {nextCampaignStage,nextCampaignStageAction,campaignStageKey,CAMPAIGN_STAGES}=campaign;
  const node=CHECKPOINTS.find(candidate=>candidate.id===checkpoint);
  if(!node)throw Error('Missing Web test checkpoint: '+checkpoint);
  if(rim&&node.id!=='boss_defeated:BEAST_HRAG@20')throw Error('The rim fixture requires Hrag’s first-fight checkpoint');
  const app=gameApp();
  app.menu='quick';app.returnToMainMenu=false;app.store=app.quickStore();
  app.session=startCheckpoint(node,'BOW',app.query);
  if(rim){
   // Reproduce the native position observed during the real H19 entrance.
   app.session.state.player.x=-33.8596076965332;
   app.session.state.player.z=13.142447471618652;
  }
  await app.rebuild();
  app.hasJourney=true;app.menu='';app.clearInput(false);app.hud.clearModal();
  app.automation.stop();app.click('auto:quest');

  const update=app.update.bind(app),finishKey=campaignStageKey('c2-contact');
  window.audit={
   frames:0,done:false,saved:false,
   read(){
    const s=app.session.state,stage=nextCampaignStage(s);
    const action=stage&&nextCampaignStageAction(s,stage),player=s.player;
    const boss=s.enemies.find(enemy=>enemy.bossId===action?.bossId);
    return {
     stage:stage?.id,action:action?.eventId??action?.taskId??action?.bossId??action?.objectId??action?.flag,
     area:s.area,time:Math.round(s.time),hp:Math.round(player.hp),level:s.progression.level,
     position:{x:player.x,z:player.z},frames:this.frames,active:app.automation.active,
     pause:app.automation.pauseReason,status:app.automation.status,loading:app.loading,
     menu:app.menu,dialogue:s.dialogue?.id,failure:app.failure,dead:s.status==='dead',
     ...(boss?{boss:{id:boss.id,hp:boss.hp,x:boss.x,z:boss.z,phase:boss.phase}}:{}),
     complete:s.receipts[finishKey]===true,bossWon:s.receipts['journey:boss:2']===true,
     contact:!!s.flags.m4_contact,saved:this.saved,
     stages:CAMPAIGN_STAGES.filter(stage=>stage.chapter===2&&s.receipts[campaignStageKey(stage.id)]===true).length
    };
   }
  };
  app.update=dt=>{
   if(audit.done||app.loading||app.preparingPage||app.swapping||app.failure)return update(dt);
   for(let frame=0;frame<18;frame++){
    update(.05);audit.frames++;
    if(app.session.state.receipts[finishKey]===true){
     audit.done=true;app.automation.stop();audit.saved=app.save();break;
    }
    if(app.loading||app.preparingPage||app.swapping||app.failure||app.session.state.status==='dead')break;
   }
  };
 },{checkpoint,rim});
}

async function captureBlockage(page){
 try{
  report.blockage=await page.evaluate(()=>{
   const app=gameApp(),s=app.session.state,player={x:s.player.x,z:s.player.z};
   const target=app.automation.guidance?.destination,world=app.world;
   const object=world.area.objects.find(o=>o.id===target?.objectId);
   const enemy=s.enemies.find(e=>e.id===target?.enemyId);
   const near=point=>world.navigation.obstacles.filter(o=>Math.abs(o.x-point.x)<o.width/2+3&&Math.abs(o.z-point.z)<o.depth/2+3);
   const point=object??enemy?.bossHome??enemy??target?.point;
   return {player,target:{label:target?.label,area:target?.area,objectId:target?.objectId,enemyId:target?.enemyId},
    playerBlocked:world.navigation.blocked(player,.32),playerObstacles:near(player),
    targetPoint:point,targetObstacles:point&&near(point),path:point&&world.path(player,point),
    enemies:s.enemies.filter(e=>e.hp>0).map(e=>({id:e.id,x:e.x,z:e.z,hp:e.hp,home:e.bossHome}))};
  });
  await page.screenshot({path:prefix+'-blocked.png'});
 }catch(error){report.errors.push('Could not capture blocked state: '+error.message);}
 persist();
}

(async()=>{
 fs.mkdirSync(directory,{recursive:true});persist();
 const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH,channel:process.env.CHROME_PATH?undefined:'chrome',
  headless:true,args:['--enable-unsafe-swiftshader']
 });
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1});
  page.on('pageerror',error=>{report.errors.push(error.message);persist();});
  await setup(page);
  const started=Date.now();
  let prior='',stageSince=0,lastSimulation=0,lastSimulationWall=started,lastReport=started;
  while(Date.now()-started<12*60*1000){
   const state=await page.evaluate(()=>audit.read()),action=state.stage+' '+state.action;
   if(action!==prior){
    prior=action;stageSince=state.time;report.steps.push(state);
    console.log(JSON.stringify(state));persist();
   }
   if(state.time!==lastSimulation){lastSimulation=state.time;lastSimulationWall=Date.now();}
   if(Date.now()-lastReport>15000){lastReport=Date.now();console.log(JSON.stringify({progress:state}));}
   if(state.complete){
    if(state.stages!==18||!state.bossWon||!state.contact||!state.saved||report.errors.length)
     throw Error('Chapter or save validation failed: '+JSON.stringify({state,errors:report.errors}));
    report.status='pass';report.result=state;
    await page.screenshot({path:prefix+'-complete.png'});
    persist();console.log(JSON.stringify({pass:true,result:state}));return;
   }
   const stopped=state.failure||state.dead||['blocked','manual','failure'].includes(state.pause);
   const inactive=!state.active&&!state.loading&&!state.menu&&!state.dialogue&&state.pause!=='menu';
   const timedOut=state.time-stageSince>600||Date.now()-lastSimulationWall>120000;
   if(stopped||inactive||timedOut){
    await captureBlockage(page);
    throw Error('Automatic task stopped or stalled: '+JSON.stringify(state));
   }
   await new Promise(resolve=>setTimeout(resolve,2000));
  }
  await captureBlockage(page);throw Error('Browser audit timed out');
 }finally{await browser.close();}
})().catch(error=>{report.status='failed';report.errors.push(error.message);persist();console.error(error);process.exitCode=1;});

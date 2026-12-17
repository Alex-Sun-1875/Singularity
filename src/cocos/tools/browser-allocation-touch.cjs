// Run against the Web test preview from npm start. Each run uses a fresh browser profile.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,channel:process.env.CHROME_PATH?undefined:'chrome'});
 try{
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},deviceScaleFactor:3});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(process.env.CHAPTER_URL||'http://127.0.0.1:7469/?view=2d&player=3d');
  await page.waitForFunction(()=>!!globalThis.System);
  await page.evaluate(async()=>{
   window.cc=await System.import('cc');
   window.app=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');
  });
  await page.waitForFunction(()=>app()?.actors&&!app().loading&&!app().failure,undefined,{timeout:90000});
  await page.evaluate(async()=>{
   const game=app(),load=name=>System.import('chunks:///_virtual/'+name+'.ts');
   const [{startCheckpoint},{CHECKPOINTS},{preparationSkinAsset}]=await Promise.all([load('QuickJourney'),load('QuickData'),load('PreparationTheme')]);
   window.selectedFrame='Skin:ui/quiet-bronze/'+preparationSkinAsset('book-row-selected');
   game.menu='quick';game.returnToMainMenu=false;game.store=game.quickStore();
   game.session=startCheckpoint(CHECKPOINTS.find(c=>c.stage==='c3-mirrors'),'WAR',game.query);
   await game.rebuild();game.hasJourney=true;
   window.panelNode=name=>{
    const visit=n=>n.name===name?n:n.children.map(visit).find(Boolean);
    return visit(game.hud.modal);
   };
   game.open('allocation:attributes');
  });
  const cdp=await page.context().newCDPSession(page);
  const dispatch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const tap=async(name,dx=0,dy=0,end='touchEnd')=>{
   const {x,y}=await page.evaluate(name=>{
    const target=panelNode(name),canvas=cc.game.canvas;
    if(!target)throw Error('Missing button '+name);
    const p=app().hud.camera.worldToScreen(target.worldPosition);
    return {x:Math.round(p.x*innerWidth/canvas.width),y:Math.round(innerHeight-p.y*innerHeight/canvas.height)};
   },name);
   await dispatch('touchStart',{x,y});
   if(dx||dy)await dispatch('touchMove',{x:x+dx,y:y+dy});
   await dispatch(end);
  };
  const ready=name=>page.waitForFunction(name=>!app().preparingPage&&!!panelNode(name),name,{timeout:12000});
  const skills='AllocationTab:skills',attributes='AllocationTab:attributes';
  const first='AllocationSkill:WAR_01',second='AllocationSkill:WAR_02';
  await ready(skills);
  await page.evaluate(()=>{
   const store=app().store,write=store.write.bind(store);
   window.writes=0;store.write=(...args)=>{writes++;return write(...args);};
  });
  await tap(skills,0,0,'touchCancel');
  await tap(skills,0,25);
  assert.equal(await page.evaluate(()=>app().menu),'allocation:attributes');
  await tap(skills,5);
  await ready(first);
  assert.equal(await page.evaluate(()=>writes),0,'switching clean tabs must not write the save');
  await page.evaluate(()=>{
   window.list=panelNode('AllocationSkillListContent');
   window.skillScroll=list.parent.parent.getComponent(cc.ScrollView);
  });
  const selected=()=>page.evaluate(()=>panelNode(selectedFrame).parent.name);
  await tap('AllocationRank:1');
  const dirty=()=>page.evaluate(()=>panelNode('AllocationApply').getComponent(cc.Button).interactable);
  assert.equal(await dirty(),false,'max rank cannot increase');
  await tap(second,0,6);
  assert.equal(await selected(),second);
  assert.equal(await page.evaluate(()=>list===panelNode('AllocationSkillListContent')),true,'preserve scroll node');
  await page.evaluate(()=>{window.detail=panelNode('SkillDetailContent').children[0];});
  await tap(second);
  assert.equal(await page.evaluate(()=>detail===panelNode('SkillDetailContent').children[0]),true,'reselect must be a no-op');
  assert.ok(Math.abs(await page.evaluate(()=>skillScroll.getScrollOffset().y))<1,'tap jitter must not scroll');
  await tap(first,0,-36);
  assert.equal(await selected(),second,'drag must not select');
  await tap(attributes);
  await ready('AttributeAllocationPanel');
  assert.equal(await page.evaluate(()=>writes),0);
  await tap(skills);
  await ready(first);
  await tap(first);
  await tap('AllocationRank:-1');
  assert.equal(await dirty(),true);
  await tap(attributes);
  await ready('preparation:keep');
  await tap('preparation:keep');
  await ready(first);
  assert.equal(await dirty(),true,'keep must retain pending changes');
  await tap('AllocationApply');
  assert.equal(await page.evaluate(()=>app().session.state.progression.learned.WAR_01),4);
  assert.equal(await page.evaluate(()=>writes),1,'applying the plan must write once');
  await page.evaluate(()=>app().click('checks'));
  await ready('CombatSkill:WAR_02');
  await tap('CombatSkill:WAR_02',5);
  assert.equal(await selected(),'CombatSkill:WAR_02');
  const shortcut=await page.evaluate(()=>app().hud.modal.getComponentsInChildren(cc.Button)
   .find(b=>b.node.name.startsWith('allocation-skill:')).node.name);
  await tap(shortcut);
  await ready(second);
  assert.equal(await selected(),second,'the shortcut must use the current skill');
  assert.deepEqual(errors,[]);
  await page.context().close();
  console.log('PASS allocation tap tolerance, drag cancellation, list reuse and clean tab switching');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

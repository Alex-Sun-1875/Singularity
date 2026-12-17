/* Check the first visible draw, including draws too brief for a screenshot. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:7496/?view=2d&player=3d';
const delay=Number(process.env.ART_DELAY_MS||0);

async function observe(browser,storageState){
 const context=await browser.newContext({storageState,viewport:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage(),errors=[],bundles=new Set();
 page.on('request',request=>{
  const name=request.url().match(/\/assets\/([^/]+)\/config[.\w-]*json/);
  if(name)bundles.add(name[1]);
 });
 page.on('pageerror',error=>errors.push(error.message));
 if(delay)await page.route(/\/assets\/(panel-art|skill-icons|ui-[a-z-]+)\/native\//,async route=>{
  await new Promise(resolve=>setTimeout(resolve,delay));await route.continue();
 });
 await page.goto(url);
 await page.waitForFunction(()=>globalThis.System);
 await page.evaluate(async()=>{
  const cc=await System.import('cc');
  const qa=globalThis.pageArtQA={draw:0,missing:{},game:()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame')};
  cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{
   const game=qa.game();
   if(!game?.hud?.modal||!game.session||game.loading||game.preparingPage)return;
   const opening=game.session.state.opening;
   qa.menu=game.menu;
   qa.view=game.menu==='opening'?opening.topic||opening.step:game.menu;
   qa.draw++;
   if(!game.menu)return;
   const sprites=game.hud.modal.getComponentsInChildren(cc.Sprite).filter(s=>s.enabledInHierarchy);
   qa.count=sprites.length;
   // A partially constructed map can have valid buttons while the illustration is absent.
   if(qa.expectMap&&qa.view==='journal'&&!sprites.some(s=>s.node.parent?.name==='TerrainIllustration')){
    qa.missing['map/TerrainIllustration']=true;
   }
   for(const s of sprites)if(!s.spriteFrame?.texture?.isValid)qa.missing[qa.view+'/'+s.node.name]=true;
  });
 });
 async function visit(view,action,menu=false){
  const draw=await page.evaluate(({action,menu})=>{
   const qa=globalThis.pageArtQA,game=qa.game();
   qa.expectMap=menu&&action==='map';
   if(menu)game.open(action);else if(action)game.click(action);
   return qa.draw;
  },{action,menu});
  await page.waitForFunction(({view,draw})=>{
   const qa=globalThis.pageArtQA,game=qa.game();
   return qa.draw>draw&&qa.view===view&&(!view||qa.count>0)&&!game.opening?.busy&&!game.opening?.rolling;
  },{view,draw});
  const result=await page.evaluate(()=>({missing:globalThis.pageArtQA.missing,count:globalThis.pageArtQA.count}));
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.missing,{},'Unbound page artwork '+JSON.stringify(Object.keys(result.missing)));
  if(view)console.log(view,result.count,'sprites');
 }
 async function checkSkippedIntro(){
  const hallLoaded=await page.evaluate(async()=>{
   const cc=await System.import('cc');
   const {gameResources}=await System.import('chunks:///_virtual/GameResources.ts');
   return !!gameResources.get('ui/quiet-bronze/opening-hall/texture',cc.Texture2D);
  });
  assert.equal(hallLoaded,false,'Resuming a save should skip the appearance hall');
 }
 async function pressure(){
  const [before,after,held]=await page.evaluate(()=>{
   const cache=globalThis.pageArtQA.game().preparationResources,before=cache.inspect();
   cache.trim(true);
   return [before,cache.inspect(),cache.canPredict];
  });
  assert.ok(before.commonTextureBytes>after.commonTextureBytes);
  assert.ok(after.commonTextures>0&&after.tiers.common>0);
  assert.equal(after.commonTextureBytes,after.tiers.common);
  assert.equal(after.ownedEquipmentIcons,0);
  assert.equal(held,false);
  console.log('Memory pressure',before.commonTextureBytes,'->',after.commonTextureBytes);
 }
 return {context,visit,checkSkippedIntro,pressure,bundles};
}

async function run(){
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  const {context,visit,pressure,bundles}=await observe(browser);
  await visit('appearance');
  for(const pack of ['ui-guide','ui-inventory','ui-character','ui-workshop','ui-journal','ui-profession'])assert.ok(!bundles.has(pack),pack+' during appearance');
  await visit('appearance','opening:hair:nero');
  await visit('profession','opening:profession');
  await visit('profession','opening:family:BOW');
  await visit('weapon','opening:weapon');
  await visit('result','opening:roll');
  await visit('guide','opening:claim');
  const guide=await context.storageState();
  for(const topic of ['treasure','combat','hunt','growth','dice','navigation'])await visit(topic,'opening:topic:'+topic);
  await visit('','opening:start');
  for(const menu of ['attributes','appearance','inventory','attributes','profession','allocation:attributes','allocation:skills','checks'])await visit(menu,menu,true);
  await visit('journal','journal',true);
  await visit('','',true);
  await visit('journal','map',true);
  await visit('','',true);
  await pressure();
  for(const menu of ['journal','inventory','attributes','profession'])await visit(menu,menu,true);
  const save=await context.storageState();
  await context.close();
  // New contexts keep only the save, so a warm browser cache cannot mask missing artwork.
  const resumed=await observe(browser,guide);
  await resumed.visit('guide');
  await resumed.checkSkippedIntro();
  await resumed.context.close();
  const returning=await observe(browser,save);
  await returning.visit('title');
  await returning.checkSkippedIntro();
  for(const pack of ['ui-opening','ui-guide','ui-workshop','ui-profession','ui-journal'])assert.ok(!returning.bundles.has(pack),pack+' during title');
  await returning.visit('','begin');
  await returning.visit('attributes','attributes',true);
  await returning.context.close();
 }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

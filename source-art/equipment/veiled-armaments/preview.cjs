const artWork = require('../../../tools/art-work.cjs');
const artOutput = artWork.output(__dirname);
const req=require('node:module').createRequire(require('node:path').resolve('package.json'));
const {chromium,devices}=req('playwright'),fs=require('fs'),path=require('path'),driver=req('./tools/performance/page-driver.cjs'),assert=require('assert/strict');
(async()=>{
 const dir=artWork.directory('veiled-armaments'),out=artOutput,errors=[];
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:devices['iPhone 14'].userAgent});
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,350));});
 await page.goto('http://127.0.0.1:7469/?view=2d&player=3d&progression=natural');await page.waitForFunction(()=>!!globalThis.System,null,{timeout:120000});
 await page.evaluate(async()=>{const cc=await System.import('cc');window.appNow=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');});
 await page.waitForFunction(()=>appNow()?.actors&&!appNow().loading&&!appNow().failure,null,{timeout:130000});await page.evaluate(driver);await page.evaluate(()=>__perf.setup({area:'S01',mode:'idle',family:'FIR'}));
 const report=await page.evaluate(async()=>{
  const {cc,app}=__perf,actors=app.actors.player??app.actors,s=app.session.state;
  const find=(n,k)=>n?.name===k?n:n?.children.map(c=>find(c,k)).find(Boolean);window.findReviewNode=find;
  const a=actors.active.get('player'),result={};for(const id of ['L01','DG_A03','DG_A04','DG_A05']){
   s.inventory[id]=1;s.provenance[id]='art-review';await actors.preparePlayerWeapon(id);if(!app.session.equip(id,'weapon'))throw Error('Equip '+id);
   actors.syncPlayerWeapon(a,id,true);const grip=Object.values(a.swordCarry.grips).find(g=>g.backModels.activeInHierarchy),back=grip?.backModels.children.find(n=>n.active);
   if(!back||!back.name.includes('veil-'))throw Error('Wrong back model '+id+' '+back?.name);
   const mat=find(back,'CourtStaffMist')?.getComponent(cc.MeshRenderer)?.getSharedMaterial(0);
   actors.syncPlayerWeapon(a,id,false);const held=grip.heldModels.children.find(n=>n.active);
   if(!held?.activeInHierarchy)throw Error('Wrong hand model '+id);
   result[id]={back:back.name,held:held.name,mist:mat?.effectName??null};
   if(id==='DG_A04'||id==='DG_A05'){
    if(!mat||!find(held,'CourtStaffMist'))throw Error('Missing staff veil');
    const {GrowingEquipmentCombat}=await System.import('chunks:///_virtual/GrowingEquipmentCombat.ts'),{PURE_SKILLS}=await System.import('chunks:///_virtual/PureSkills.ts');
    const gs=structuredClone(s),events=[],foe={id:'gem-fixture',x:0,z:0,hp:200};gs.effectCounters.dgShadowCasts=0;gs.combat.cooldowns.DG_A01=0;gs.enemies=[foe];gs.combat.growingPending=[];
    const rules=new GrowingEquipmentCombat({state:()=>gs,visible:()=>true,damage:()=>{},changed:()=>{},emit:(type,text,extra)=>events.push({type,...extra})});
    const skillId=Object.keys(PURE_SKILLS).find(k=>PURE_SKILLS[k].type==='active'&&PURE_SKILLS[k].style===(id==='DG_A04'?'FIR':'THU'));
    for(let i=0;i<4;i++)rules.hit({id:'review-'+i,skillId,equipment:[id],procs:[],hits:[],angle:0,power:20},foe);
    gs.time+=.44;rules.step();if(events.some(e=>e.kind==='shadow'))throw Error('Early replay');
    gs.time+=.02;rules.step();if(!events.some(e=>e.kind==='shadow'&&e.weaponId===id))throw Error('No sourced replay');
    app.actors.onCombatEvents(events,gs.time);if(mat.getProperty('veilState').z<0)throw Error('Missing replay response');
    actors.reducedMotion=true;if(mat.getProperty('veilState').y!==0)throw Error('Motion is not frozen');actors.reducedMotion=false;
   }
  }
  app.click('attributes');await new Promise(r=>setTimeout(r,350));const btn=find(app.hud.modal,'inventory-slot:weapon');btn.emit(cc.Button.EventType.CLICK,btn.getComponent(cc.Button));
  for(let i=0;i<80&&!find(find(app.hud.modal,'PropertyItemArt'),'EquipmentIcon:DG_A05')?.getComponent(cc.Sprite)?.spriteFrame;i++)await new Promise(r=>setTimeout(r,100));
  const f=find(find(app.hud.modal,'PropertyItemArt'),'EquipmentIcon:DG_A05')?.getComponent(cc.Sprite)?.spriteFrame;if(!f||f.rect.width!==256)throw Error('Wrong named weapon card');result.card=f.rect;
  return result;
 });console.log('MODELS',JSON.stringify(report));await page.screenshot({path:path.join(out,'equipped-card.jpg'),quality:92});
 await page.evaluate(async()=>{
  const {cc,app}=__perf;const {renderGemPanel}=await System.import('chunks:///_virtual/GemPanel.ts');
  for(let i=1;i<=5;i++)app.session.state.gems.bank['power:'+i]=5;
  app.menu='gem-stock:DG_A05';app.hud.clearModal();renderGemPanel(app.hud,app.session,app.menu);await new Promise(r=>setTimeout(r,750));
 });await page.screenshot({path:path.join(out,'gem-stock.jpg'),quality:90});
 await page.evaluate(async()=>{
  const {cc,app}=__perf,g=app.session,id='DG_A05';const {renderGemPanel}=await System.import('chunks:///_virtual/GemPanel.ts');
  g.state.gems.items[id]={opened:1,sockets:[{stat:'power',tier:1,units:5},null,null,null,null]};
  app.menu='gems:'+id;app.hud.clearModal();renderGemPanel(app.hud,g,app.menu);for(let i=0;i<30&&!window.findReviewNode(app.hud.modal,'GemCrystalArtwork')?.getComponent(cc.Sprite)?.spriteFrame;i++)await new Promise(r=>setTimeout(r,100));
  if(!window.findReviewNode(app.hud.modal,'GemCrystalArtwork')?.getComponent(cc.Sprite)?.spriteFrame)throw Error('Missing socket art');
 });await page.screenshot({path:path.join(out,'socket.jpg'),quality:92});
 const info=await page.evaluate(async()=>{
  const {cc,app}=__perf;app.menu='';app.hud.clearModal();app.modalKey='';
  const actors=app.actors.player??app.actors,a=actors.active.get('player'),layer=1<<19,stage=new cc.Node('FittingCameraStage'),scene=cc.director.getScene();scene.addChild(stage);stage.setPosition(200,0,200);
  const setLayer=n=>{n.layer=layer;for(const c of n.children)setLayer(c);};
  for(const [id,offset] of [['DG_A04',-.92],['DG_A05',.92]]){
   app.session.equip(id,'weapon');actors.syncPlayerWeapon(a,id,true);
   const clone=cc.instantiate(a.model);stage.addChild(clone);clone.setPosition(offset,0,0);clone.setRotationFromEuler(0,0,0);setLayer(clone);
   for(const an of clone.getComponentsInChildren(cc.SkeletalAnimation)){
    const clip=an.clips.find(c=>c?.name.split('|').pop().replace(/\.\d+$/,'')==='idle');if(clip){an.useBakedAnimation=true;an.play(clip.name);const st=an.getState(clip.name);st.time=0;st.sample();an.pause();}}
  }
  const cn=new cc.Node('CarryReviewCamera');scene.addChild(cn);const cam=cn.addComponent(cc.Camera);cam.projection=cc.Camera.ProjectionType.ORTHO;cam.orthoHeight=1.15;cam.visibility=layer;cam.near=.1;cam.far=9;cam.priority=9999;cam.clearFlags=cc.Camera.ClearFlag.SOLID_COLOR;cam.clearColor=new cc.Color(35,32,32,255);cn.setPosition(200.6,1.57,196.6);cn.lookAt(new cc.Vec3(200,1.09,200));
  for(const [x,y,z,pow]of [[-1,2.7,-2.5,3.2],[1.5,1.4,-2.1,2.1],[.5,2.4,1.1,2]]){const n=new cc.Node('ReviewLight');stage.addChild(n);n.setPosition(x,y,z);const l=n.addComponent(cc.PointLight);l.visibility=layer;l.range=7;l.luminousFlux=scene.globals.skybox.useHDR?pow*260:pow*.27;}
  return stage.children.flatMap(cl=>cl.getComponentsInChildren(cc.MeshRenderer).filter(r=>r.node.activeInHierarchy&&r.node.name==='CourtStaffMist').map(r=>[r.node.name,r.node.worldPosition,r.node.worldScale,r.node.parent.children.map(n=>[n.name,n.scale])]));
 });console.log('CARRY',JSON.stringify(info));assert.equal(info.length,2);await page.waitForTimeout(250);
 for(let i=0;i<22;i++){await page.screenshot({path:path.join(dir,'carry-'+String(i).padStart(2,'0')+'.png')});await page.waitForTimeout(55);}
 console.log('PAGE ERRORS',errors);assert.equal(errors.length,0);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

const artWork = require('../../../tools/art-work.cjs');
const projectRequire=require('node:module').createRequire(require('node:path').resolve('package.json'));
const {chromium,devices}=projectRequire('playwright'),fs=require('fs'),path=require('path'),driver=projectRequire('./tools/performance/page-driver.cjs');
(async()=>{
const dir=artWork.directory('named-weapon-review'), browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:devices['iPhone 14'].userAgent});
 page.on('pageerror',e=>console.error('PAGE',String(e)));await page.goto('http://127.0.0.1:7469/?view=2d&player=3d&progression=natural');
 await page.waitForFunction(()=>!!globalThis.System,null,{timeout:90000});await page.evaluate(async()=>{const cc=await System.import('cc');window.appNow=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');});
 await page.waitForFunction(()=>appNow()?.actors&&!appNow().loading&&!appNow().failure,null,{timeout:90000});await page.evaluate(driver);await page.evaluate(()=>__perf.setup({area:'S01',mode:'idle',family:'FIR'}));
 const files=Object.fromEntries(['sword','bow','staff','staff-surface'].map(k=>[k,'data:image/png;base64,'+fs.readFileSync(path.join(dir,k+'.png')).toString('base64')]));
 await page.evaluate(async files=>{
  const {app,cc}=__perf;window.texture=async name=>{let im=new Image();im.src=files[name];await im.decode();const tex=new cc.Texture2D();tex.image=new cc.ImageAsset(im);tex.setFilters(cc.Texture2D.Filter.LINEAR,cc.Texture2D.Filter.LINEAR);return tex;};
  window.findNode=(n,name)=>n?.name===name?n:n?.children.map(c=>findNode(c,name)).find(Boolean);
  window.drawCandidate=async (id,k)=>{
   const s=app.session.state;s.inventory[id]=1;s.provenance[id]='review';if(!app.session.equip(id,'weapon'))throw Error('equip '+id);
   app.click('attributes');await new Promise(r=>setTimeout(r,400));const btn=findNode(app.hud.modal,'inventory-slot:weapon');if(!btn)throw Error('missing slot');btn.emit(cc.Button.EventType.CLICK,btn.getComponent(cc.Button));
   for(let i=0;i<70&&!findNode(app.hud.modal,'PropertyItemArt');i++)await new Promise(r=>setTimeout(r,100));
   if(!findNode(app.hud.modal,'PropertyItemArt'))throw Error('missing property card '+id);await new Promise(r=>setTimeout(r,400));const f=new cc.SpriteFrame();f.texture=await texture(k);
   const iconNodes=app.hud.modal.getComponentsInChildren(cc.Sprite).filter(x=>x.node.name==='EquipmentIcon:'+id);if(!findNode(findNode(app.hud.modal,'PropertyItemArt'),'EquipmentIcon:'+id)||iconNodes.length<2)throw Error('no icon '+id);for(const n of iconNodes)n.spriteFrame=f;
  };
 },files);
 for(const [id,k]of [['L01','sword'],['DG_A03','bow'],['DG_A04','staff']]){
  await page.evaluate(([id,k])=>drawCandidate(id,k),[id,k]);await page.waitForTimeout(240);await page.screenshot({path:path.join(dir,'card-'+k+'.jpg'),quality:95});
  await page.touchscreen.tap(4,4);
 }
 await page.evaluate(async(geo)=>{
  const {cc,app}=__perf;app.menu='';app.hud.clearModal();app.modalKey='';
  const actors=app.actors.player??app.actors;await actors.preparePlayerWeapon('DG_A04');
  const a=actors.active.get('player');actors.syncPlayerWeapon(a,'DG_A04',true);const grip=a.swordCarry.grips.staff;
  if(!grip.backModels.activeInHierarchy)throw Error('failed to stow staff');const original=a.model;
  const scene=cc.director.getScene(), stage=new cc.Node('StaffFittingStudy');scene.addChild(stage);stage.setPosition(200,0,200);
  const clone=cc.instantiate(original);stage.addChild(clone);clone.setPosition(0,0,0);clone.setRotationFromEuler(0,0,0);
  const layer=1<<19;const layerTree=n=>{n.layer=layer;for(const c of n.children)layerTree(c)};layerTree(clone);
  for (const an of clone.getComponentsInChildren(cc.SkeletalAnimation)){
   const clip=an.clips.find(c=>c?.name.split('|').pop().replace(/\.\d+$/,'')==='idle');if(clip){an.useBakedAnimation=true;an.play(clip.name);const st=an.getState(clip.name);st.time=0;st.sample();an.pause();}
  }
  const b=findNode(findNode(clone,'Held_staff'),'SheathedSwordModels'),back=b.children.find(c=>c.active);if(!back)throw Error('empty staff mount');window.stockStaff=back;
  const n=new cc.Node('EmberStudyMesh');n.layer=layer;b.addChild(n);n.setPosition(back.position);n.setRotation(back.rotation);n.setScale(back.scale);const r=n.addComponent(cc.MeshRenderer);
  r.mesh=cc.utils.createMesh(geo,undefined,{calculateBounds:true});const m=new cc.Material();m.initialize({effectName:'builtin-standard',defines:{USE_ALBEDO_MAP:true}});m.setProperty('mainTexture',await texture('staff-surface'));m.setProperty('roughness',.55);m.setProperty('metallic',.12);r.setSharedMaterial(m,0);window.newStaff=n;
  const camN=new cc.Node('StudyCamera');scene.addChild(camN);const cam=camN.addComponent(cc.Camera);cam.projection=cc.Camera.ProjectionType.ORTHO;cam.orthoHeight=1.09;cam.visibility=layer;cam.near=.1;cam.far=9;cam.priority=9999;cam.clearFlags=cc.Camera.ClearFlag.SOLID_COLOR;cam.clearColor=new cc.Color(40,38,34,255);
  camN.setPosition(201.05,1.57,196.6);camN.lookAt(new cc.Vec3(200,1.04,200));
  for(const [x,y,z,pow]of [[-1,2.7,-2.5,3.2],[1.5,1.4,-2.1,2.1],[.5,2.4,1.1,2]]){const n=new cc.Node('StudyLight');stage.addChild(n);n.setPosition(x,y,z);const l=n.addComponent(cc.PointLight);l.visibility=layer;l.range=7;l.luminousFlux=scene.globals.skybox.useHDR?pow*260:pow*.27;}
  window.stageInfo={bname:back.name,scale:back.scale,head:a.metadata.id,cloneScale:clone.scale};
 },JSON.parse(fs.readFileSync(path.join(dir,'staff-mesh.json'))));
 for(const variant of ['equipped','proposed']){await page.evaluate(v=>{stockStaff.active=v==='equipped';newStaff.active=v==='proposed';},variant);await page.waitForTimeout(650);await page.screenshot({path:path.join(dir,'back-'+variant+'.jpg'),quality:96});}
 console.log('3 card studies and back-carry captured',await page.evaluate(()=>stageInfo));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

// Run from src/cocos against a local test Web build, in an isolated browser profile.
const artWork = require('../../../tools/art-work.cjs');
const path=require('node:path'),fs=require('node:fs');
const req=require('node:module').createRequire(path.resolve('package.json'));
const {chromium,devices}=req('playwright'),driver=req('./tools/performance/page-driver.cjs');
const out=artWork.directory('court-four-live'),ids=['L01','DG_A03','DG_A04','DG_A05'];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:devices['iPhone 14'].userAgent});
  const errors=[],report={};page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE',e)});page.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text().slice(0,360))});
  await page.goto('http://127.0.0.1:7469/index.html?view=2d&player=3d&progression=natural');
  await page.waitForFunction(()=>!!globalThis.System,null,{timeout:120000});
  await page.evaluate(async()=>{const cc=await System.import('cc');window.appNow=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame')});
  await page.waitForFunction(()=>appNow()?.actors&&!appNow().loading&&!appNow().failure,null,{timeout:150000});
  console.log('Game loaded');await page.evaluate(driver);await page.evaluate(()=>__perf.setup({area:'S01',mode:'idle',family:'FIR'}));
  await page.evaluate(()=>{window.findReview=(n,k)=>n?.name===k?n:n?.children.map(c=>findReview(c,k)).find(Boolean);window.clearReview=()=>{const {app}=__perf;app.menu='';app.hud.clearModal();app.modalKey='';for(const n of window.reviewNodes??[]){n.active=false;n.destroy()}window.reviewNodes=[]};});
  for(const [index,id] of ids.entries()){
   console.log('EQUIP',id);
   const card=await page.evaluate(async({id,index})=>{
    const {app,cc}=__perf,actors=app.actors.player??app.actors,a=actors.active.get('player'),s=app.session.state,delay=ms=>new Promise(r=>setTimeout(r,ms));
    clearReview();await delay(280);s.inventory[id]=1;s.provenance[id]='art-review';await actors.preparePlayerWeapon(id);if(!app.session.equip(id,'weapon'))throw Error('Failed to equip '+id);
    actors.syncPlayerWeapon(a,id,true);app.click('attributes');await delay(500);
    const btn=findReview(app.hud.modal,'inventory-slot:weapon');if(!btn)throw Error('Missing equipment panel');btn.emit(cc.Button.EventType.CLICK,btn.getComponent(cc.Button));
    let sprite;for(let i=0;i<100&&!sprite;i++){await delay(100);sprite=findReview(findReview(app.hud.modal,'PropertyItemArt'),'EquipmentIcon:'+id)?.getComponent(cc.Sprite)?.spriteFrame}
    const pos=[7,17,18,19][index],r=sprite?.rect;if(!r||r.width!==256||r.x!==256*(pos%4)||r.y!==256*Math.floor(pos/4))throw Error('Unexpected card '+id+' rect '+JSON.stringify(r));
    return [r.x,r.y,r.width,r.height];
   },{id,index});
   await page.screenshot({path:path.join(out,id+'-card.jpg'),quality:95});
   await page.evaluate(()=>clearReview());await page.waitForTimeout(600);
   if(id==='DG_A03')await page.screenshot({path:path.join(out,'field.jpg'),quality:95});
   const states={};
   for(const side of (['DG_A04','DG_A05'].includes(id)?['hand','cast','back']:['hand','back'])){
    states[side]=await page.evaluate(async({id,side})=>{
     const stowed=side==='back';
     const {cc,app}=__perf,scene=cc.director.getScene(),actors=app.actors.player??app.actors,a=actors.active.get('player'),layer=1<<19;
     app.enabled=false;const root=a.root,origin=root.worldPosition.clone(),rotation=root.rotation.clone(),modelRotation=a.model.rotation.clone();
     actors.combatLocomotion?.setManualSockets(false);actors.setAnimationMode(a,true);actors.syncPlayerWeapon(a,id,stowed);
     const g=Object.values(a.swordCarry.grips).find(g=>(stowed?g.backModels:g.heldModels).activeInHierarchy),variant=(stowed?g?.backModels:g?.heldModels)?.children.find(n=>n.active);
     const expected='veil-'+id.toLowerCase().replace('_','-');
     if(!variant?.name.includes(expected))throw Error('Unexpected active model '+id+' '+stowed+' '+variant?.name);
     const effect=id==='DG_A03'?'CourtBowWind':id==='L01'?null:'CourtStaffMist',fx=effect&&findReview(variant,effect);
     if(effect&&!fx?.getComponent(cc.MeshRenderer)?.getSharedMaterial(0))throw Error('Missing '+effect+' on '+id);
     const renderers=variant.getComponentsInChildren(cc.MeshRenderer),morph=renderers.some(r=>r.mesh?.struct?.morph?.targetNames?.includes('Draw'));
     if(id==='DG_A03'&&!stowed&&!morph)throw Error('Missing bowstring morph');
     const pose=stowed?'idle':side==='cast'?'attack_staff':id==='DG_A03'?'attack_bow':id==='L01'?'attack_sword':'idle_staff',phase=stowed?.12:side==='cast'?.43:id==='DG_A03'?.56:id==='L01'?.33:.2;
     const clip=a.clips[pose];if(!clip)throw Error('Missing pose '+pose);
     a.animation.resume();a.animation.play(clip.name);a.state=pose;const state=a.animation.getState(clip.name);state.speed=0;state.time=phase*clip.duration;state.sample();
     if(id==='DG_A03')actors.drawBow(a,stowed?0:actors.bowWeight(a),!stowed);else actors.drawBow(a,0,false);
     root.setRotationFromEuler(0,0,0);a.model.setRotationFromEuler(0,stowed?167:id==='DG_A03'?-22:id==='L01'?-30:24,0);
     const oldLayers=[],setLayer=n=>{oldLayers.push([n,n.layer]);n.layer=layer;for(const c of n.children)setLayer(c)};setLayer(a.model);
     const stage=new cc.Node('EquipmentReviewLights');scene.addChild(stage);stage.setPosition(origin);
     const cn=new cc.Node('EquipmentReviewCamera');scene.addChild(cn);const cam=cn.addComponent(cc.Camera);cam.projection=cc.Camera.ProjectionType.ORTHO;cam.orthoHeight=1.59;cam.near=.1;cam.far=10;cam.priority=9999;cam.visibility=layer;cam.clearFlags=cc.Camera.ClearFlag.SOLID_COLOR;cam.clearColor=new cc.Color(32,33,38,255);
     await new Promise(r=>setTimeout(r,100));let dx=0,dz=1;
     if(!stowed&&(id==='L01'||id==='DG_A03')){const dir=variant.forward,sign=dir.z>=0?1:-1;dx=dir.x*sign;dz=dir.z*sign;const mag=Math.hypot(dx,dz);if(mag>.12){dx/=mag;dz/=mag}else{const up=variant.up;dx=up.z;dz=-up.x;const n=Math.max(.1,Math.hypot(dx,dz));dx/=n;dz/=n;}}
     cn.setPosition(origin.x+dx*3.8,origin.y+1.56,origin.z+dz*3.8);cn.lookAt(new cc.Vec3(origin.x,origin.y+1.35,origin.z));
     for(const [x,y,z,p] of [[-2,2.8,2.4,3.6],[1.6,2.1,2.4,2.0],[.6,2.8,-1.3,1.8]]){const n=new cc.Node('ReviewLight');stage.addChild(n);n.setPosition(x,y,z);const l=n.addComponent(cc.PointLight);l.visibility=layer;l.range=8;l.luminousFlux=scene.globals.skybox.useHDR?p*290:p*.32}
     window.restoreReview=()=>{for(const [n,layer] of oldLayers)if(n.isValid)n.layer=layer;stage.active=false;cn.active=false;stage.destroy();cn.destroy();root.setRotation(rotation);a.model.setRotation(modelRotation);a.state='';app.enabled=true;};
     let gripFraction;
     if(effect==='CourtStaffMist'){
      if(stowed&&Math.abs(variant.position.y)>1e-5)throw Error('Hand adjustment leaked to the back');
      if(!stowed){
       const inverse=cc.Mat4.invert(new cc.Mat4(),g.heldModels.worldMatrix),span=[];
       for(const r of renderers.filter(r=>r.node!==fx)){
        const lo=r.mesh.minPosition,hi=r.mesh.maxPosition;
        for(const x of [lo.x,hi.x])for(const y of [lo.y,hi.y])for(const z of [lo.z,hi.z]){
         const pt=new cc.Vec3(x,y,z);cc.Vec3.transformMat4(pt,pt,r.node.worldMatrix);cc.Vec3.transformMat4(pt,pt,inverse);span.push(pt.y);
        }
       }
       const lo=Math.min(...span),hi=Math.max(...span);gripFraction=-lo/(hi-lo);
       if(!(Math.abs(gripFraction-.37)<.01))throw Error('Palm fraction '+id+' '+side+' '+gripFraction+' ('+lo+', '+hi+')');
      }
     }
     return {variant:variant.name,pose,morph,effect,gripFraction,meshes:renderers.map(r=>r.node.name),registeredSockets:a.animation.sockets.length};
    },{id,side});await page.waitForTimeout(380);await page.screenshot({path:path.join(out,id+'-'+side+'.jpg'),quality:97});await page.evaluate(()=>restoreReview());
   }
   report[id]={card,...states};console.log('CHECKED',id,JSON.stringify(report[id]));
  }
  await page.evaluate(()=>clearReview());
  const dusk=await page.evaluate(async()=>{const {app}=__perf,actors=app.actors.player??app.actors,a=actors.active.get('player');await actors.preparePlayerWeapon('DG_A01');actors.syncPlayerWeapon(a,'DG_A01',false);const grip=Object.values(a.swordCarry.grips).find(g=>g.heldModels.activeInHierarchy);return grip?.heldModels.children.find(n=>n.active)?.name});
  if(!dusk?.includes('design-l01'))throw Error('王庭的黄昏 model changed '+dusk);
  if(errors.length)throw Error(errors.join('\n'));
  fs.writeFileSync(path.join(out,'runtime.json'),JSON.stringify({items:report,unchangedDusk:dusk,pageErrors:errors},null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

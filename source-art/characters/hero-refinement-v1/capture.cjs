// Local test preview, isolated save. Drive the game's update and skinning at 60 Hz.
const {chromium}=require('../../../src/cocos/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dest=path.resolve(__dirname,'../../../../Singularity-asset-archive/work/hero-refinement',process.argv[2]||'motion');
fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await page.goto(process.env.CHAPTER_URL||'http://127.0.0.1:7469/?view=2d&player=3d');
  await page.waitForFunction(()=>globalThis.System);
  await page.evaluate(async()=>{globalThis.cc=await System.import('cc');globalThis.app=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame')});
  await page.waitForFunction(()=>app()?.actors&&!app().loading||app()?.failure,undefined,{timeout:90000});
  const intro=await page.evaluate(async()=>{
   const a=app();if(a.failure)throw Error(a.failure);
   a.enabled=false;a.menu='';a.hud.root.active=false;
   const manager=a.actors.player,hero=manager.active.get('player'),game=a.session,s=game.state;
   for(const id of ['W07','W11','W01'])await manager.preparePlayerWeapon(id);
   const joints={},visit=node=>{joints[node.name]=node;for(const c of node.children)visit(c)};visit(hero.animation.node);
   const original={x:s.player.x,z:s.player.z},dt=1/60;
   const angle=2.05;
   // Keep the game camera and lighting for the world sample. Inspect the same
   // skinned actor in a second camera, centered on its feet for the pose strip.
   const camNode=new cc.Node('MotionReview'),scene=cc.director.getScene();scene.addChild(camNode);
   const cam=camNode.addComponent(cc.Camera);cam.projection=cc.Camera.ProjectionType.ORTHO;cam.near=.1;cam.far=15;cam.orthoHeight=1.33;
   cam.clearColor=new cc.Color(35,41,48,255);cam.clearFlags=cc.Camera.ClearFlag.SOLID_COLOR;cam.priority=-20;
   const rt=new cc.RenderTexture();rt.reset({width:360,height:320});cam.targetTexture=rt;
   const layer=1<<20,configure=n=>{n.layer=layer;for(const c of n.children)configure(c)};configure(hero.root);cam.visibility=layer;a.camera.visibility|=layer;
   // This inspection camera follows the actual field actor. Reduce its extra fill
   // when the live model already compensates for the overhead world lighting.
   const lights=[],fieldGain=hero.metadata.fieldAlbedoScale?.hair??1;
   if(fieldGain>1)cam.orthoHeight=1.48;
   for(const [x,y,z,power] of [[-2,3,3,2400],[2,2,2,1200]]){
    const n=new cc.Node('ReviewLight');scene.addChild(n);const l=n.addComponent(cc.PointLight);l.visibility=layer;l.range=7;l.term=0;l.luminousFlux=power/fieldGain*(hero.metadata.appearanceRevision==='mantle-v1'?.43:1);lights.push({x,y,z,n});
   }
   const canvas=document.createElement('canvas');canvas.width=360;canvas.height=320;const ctx=canvas.getContext('2d');
   const pos=n=>{const v=n.worldPosition;return [v.x,v.y,v.z].map(v=>+v.toFixed(5))};
   cc.game.pause();
   globalThis.replay=(id,move,record)=>{
    game.cancelInput();s.action=null;s.cooldowns.basicAttack=0;s.equipment.weapon=id;Object.assign(s.player,original);
    const data=[],shots={};
    for(let i=-18;i<100;i++){
     const attack=i>=0&&i<(id==='W07'?51:id==='W11'?37:65);
     const d=angle+(i<32?Math.PI/2:i<65?Math.PI:-Math.PI/2),step=move&&i>=-8&&i<85;
     const input={aim:angle,attack,x:step?Math.sin(d):0,z:step?Math.cos(d):0};
     game.advance(dt,input);
     a.actors.update(game,dt,step,false,1);a.positionCamera(1);a.flatWorld?.update(a.camera,game);
     const p=hero.root.worldPosition;
     camNode.setPosition(p.x+.25,p.y+2.7,p.z+6);camNode.lookAt(new cc.Vec3(p.x+.25,p.y+.98,p.z));
     for(const {n,x,y,z} of lights)n.setPosition(p.x+x,p.y+y,p.z+z);
     cc.director.tick(dt);
     const action=s.action;
     data.push({i,pose:hero.state,kind:action?.kind,elapsed:action?.elapsed,emitted:action?.emitted,stage:action?.comboStage,root:pos(hero.root),yaw:hero.yaw,modelYaw:hero.model.eulerAngles.y,
       bones:Object.fromEntries(['foot_l','foot_r','ball_l','ball_r','pelvis','Head','hand_l','hand_r'].map(k=>[k,pos(joints[k])])),stride:manager.combatLocomotion.inspect()});
     if(record&&i>=0&&i%3===0){
      const pixels=rt.readPixels();ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),360,320),0,0);
      shots[i]=canvas.toDataURL('image/png').split(',')[1];
     }
    }
    return {data,shots};
   };
   return [s.area,s.player.x,s.player.z,hero.metadata.appearanceRevision,hero.stride,cc.sys.isMobile,hero.model.getComponentsInChildren(cc.SkinnedMeshRenderer).map(r=>[r.node.name,r.mesh?.struct.primitives.length])];
  });
  console.log(intro);assert(intro[5]);assert(intro[6].some(([name])=>name==='HeroClothingShadow'));
  for(const id of ['W07','W11','W01'])for(const move of [false,true]){
   const {data,shots}=await page.evaluate(([id,move])=>replay(id,move,true),[id,move]),name=id+(move?'-move':'-still');
   console.log(name,[...new Set(data.map(d=>d.pose))],data[85].root);
   fs.writeFileSync(path.join(dest,name+'.json'),JSON.stringify(data));
   for(const [i,bytes] of Object.entries(shots))fs.writeFileSync(path.join(dest,name+'-'+i+'.png'),Buffer.from(bytes,'base64'));
   assert(data.some(d=>d.pose==='attack_'+({W07:'bow',W11:'staff',W01:'sword'})[id]));
  }
  const tap=await page.evaluate(()=>{
   const a=app(),hero=a.actors.player.active.get('player'),g=a.session,s=g.state;
   const rows=[];
   for(const aim of [-2.7,-1.2,.4,1.5,2.6]){
    s.equipment.weapon='W07';g.cancelInput();s.action=null;s.cooldowns.basicAttack=0;
    for(let i=0;i<16;i++){
     const dt=1/60;
     g.advance(dt,{aim,attack:i<2,x:0,z:0});
     a.actors.update(g,dt,false,false,1);cc.director.tick(dt);
     if(s.action?.emitted){
      rows.push({aim,elapsed:s.action.elapsed,yaw:hero.yaw,modelYaw:hero.model.eulerAngles.y,expected:hero.metadata.cocosBinding.bowAimYawCorrectionDegrees});break;
     }
    }
   }
   return rows;
  });
  console.log('Tap shots',tap.length);
  assert.equal(tap.length,5);
  for(const r of tap){assert(Math.abs(r.yaw-r.aim)<.001);assert(Math.abs(r.modelYaw-r.expected)<.01)}
  fs.writeFileSync(path.join(dest,'taps.json'),JSON.stringify(tap));
  assert.deepEqual(errors,[]); fs.writeFileSync(path.join(dest,'info.json'),JSON.stringify({intro,errors}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

const artWork = require('../../../tools/art-work.cjs');
/* Run against the standard test Web export served by npm start -- test. */
const fs = require('node:fs'), path = require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'), {chromium,devices}=require(path.join(root,'src/cocos/node_modules/playwright'));
const follow=process.argv.includes('--follow'),shallow=process.argv.includes('--shallow'),fan=shallow||process.argv.includes('--fan'),wings=fan&&process.argv.includes('--wings'),mirror=wings&&process.argv.includes('--mirror'),refit=fan||process.argv.includes('--refit');
const out=artWork.output(shallow?path.join(__dirname,'../warrior-ultimate-shallow-fan'):fan?path.join(__dirname,'../warrior-ultimate-halfmoon-fan'):refit?path.join(__dirname,'../warrior-ultimate-halfmoon-reference-fit'):__dirname);
const tmp=artWork.path((shallow?'halfmoon-shallow-fan-range':fan?'halfmoon-fan-range':refit?'halfmoon-refit-range':'halfmoon-training-20261205')+(mirror?'-wings-mirrored':wings?'-wings':follow?'':'-front')); fs.mkdirSync(tmp,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--mute-audio']});
 try {
 const page=await browser.newPage({...devices['iPhone 14'],viewport:{width:844,height:390},screen:{width:844,height:390},deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|compile|GL_INVALID|halfmoon/i.test(m.text()))errors.push(m.text())});
 await page.goto('http://127.0.0.1:7469/?view=2d&player=3d');await page.waitForFunction(()=>globalThis.System?.resolve);
 await page.evaluate(async()=>{const cc=globalThis.ccRef=await System.import('cc');globalThis.host=()=>cc.director.getScene()?.getChildByName('ChapterGame')?.getComponent('ChapterGame');});
 await page.waitForFunction(()=>host()?.failure||(host()?.actors&&!host().loading),null,{timeout:180000});
 const failure=await page.evaluate(()=>host().failure);if(failure)throw Error('training scene failed to load: '+failure);
 const setup=await page.evaluate(async ({follow,refit,fan,wings,mirror,shallow})=>{
  const g=host(),cc=ccRef;g.click('begin');await g.enterTrainingRange();
  if(!g.trainingRange||g.session.state.area!=='TRAINING')throw Error('test skill range is unavailable');
  const mod=name=>System.import('chunks:///_virtual/'+name+'.ts'), {WARRIOR_ULTIMATE:shape}=await mod('WarriorUltimate');
  const {WARRIOR_ULTIMATE_OUTER:outer}=await mod('WarriorUltimate');const span=outer.at(-1)[0]-outer[0][0];
  if((fan&&Math.abs((shape.fan?.farScale??0)-(shallow?7.488/5.1:1.95))>.00001)||shape.planeLift!==.94||Math.abs(span-(refit&&!shallow?3.84:5.10))>.001)throw Error('stale build');
  const s=g.session.state,session=g.session,r=g.trainingRange;
  r.formation=wings?'cluster':'single';r.distance=7;r.individualEchoDamage=false;g.resetTrainingRange();
  if(!session.applyCombatLoadout('WAR','W01')&&s.combat.family!=='WAR')throw Error('loadout');
  const plan={...s.progression.learned,WAR_01:5,WAR_02:5,WAR_04:5,WAR_05:5};
  if(!session.applySkillPlan(plan))throw Error('training skill points');
  await g.actors.preparePlayerWeapon('W01');await g.effects.prepareEquipment(session);
  g.menu='';g.hud.clearModal();g.modalKey='';g.toast='';g.manualCameraHeight=6.25;g.positionCamera(1);
  const f=g.camera.node.forward,right=g.camera.node.right;
  const angle=Math.atan2(f.x+(follow?.60:.035)*right.x,f.z+(follow?.60:.035)*right.z),sn=Math.sin(angle),cs=Math.cos(angle);
  const target=s.enemies.find(e=>e.hp>0);target.x=s.player.x+sn*r.distance;target.z=s.player.z+cs*r.distance;
  if(wings){
   const off=shallow?3.3:2.8,probes=[[7,0],[2.8,-off],[2.8,off],[8.2,-off],[8.2,off]];
   s.enemies.filter(e=>e.hp>0).forEach((e,i)=>{const [d,baseSide]=probes[i],side=mirror?-baseSide:baseSide;e.x=s.player.x+sn*d+cs*side;e.z=s.player.z+cs*d-sn*side;});
  }
  s.player.angle=angle;target.angle=angle+Math.PI;target.targetAngle=target.angle;
  if(!g.world.visible(s.player,target))throw Error('target obscured');
  cc.game.pause();
  const events=[];const orig=g.process.bind(g);g.process=(batch,...args)=>{for(const e of batch){
   if((wings&&e.type==='miss'&&e.reason==='accuracy')||(e.skillId==='WAR_05'&&['skill_segment','skill_hit','skill_cast','hit'].includes(e.type)))events.push({t:s.time,type:e.type,reason:e.reason,roll:e.roll,chance:e.chance,action:e.action,id:e.id,target:e.targetId,segment:e.segment,wave:e.waveIndex,phase:e.phase,damage:e.hpLost??e.value,slot:e.echoSlot,source:e.source});
  }return orig(batch,...args)};
  for(let i=0;i<40;i++)cc.director.tick(1/60);
  if(!follow){
   // Fixed recording camera only. Preserve the normal pitch, HUD, projection and game update.
   const cp=g.camera.node.worldPosition.clone();cp.x+=sn*3.7;cp.z+=cs*3.7;
   g.camera.node.setWorldPosition(cp);g.camera.orthoHeight=5.35;g.camera.camera?.update(true);
   g.positionCamera=()=>{};
  }
  globalThis.shot={g,s,cc,events,angle,target,fan,wings,shallow,bodyDepth:shape.mesh.bodyDepth,start:s.time};
  return {area:s.area,rank:s.progression.learned.WAR_05,level:s.progression.level,slot:s.combat.ultimate,dummyDistance:r.distance,angle,probes:wings?s.enemies.filter(e=>e.hp>0).map(e=>({id:e.id,x:e.x,z:e.z,visible:g.world.visible(s.player,e)})):undefined,dimensions:[cc.game.canvas.width,cc.game.canvas.height],waveInterval:shape.pulseInterval,waist:shape.planeLift,span,speed:shape.travel.speed,camera:follow?'normal follow':'fixed along cast, focus 3.7 m ahead'};
 },{follow,refit,fan,wings,mirror,shallow});
 console.log('training setup',setup);
 const frames=[];
 for(let frame=0;frame<162;frame++){
  const res=await page.evaluate(i=>{
   const {g,s,cc,events,target,angle}=shot;
   if(i===21){shot.castTime=s.time;g.process(g.session.castSkill('WAR_05',{x:target.x,z:target.z},angle));if(s.action?.skillId!=='WAR_05')throw Error('cast refused');}
   cc.director.tick(1/60);
   const layers=g.effects.warrior.layers.filter(l=>l.node.active&&l.phase==='ultimate-crescent');
   const player=(g.actors.player??g.actors).active?.get('player');
   if(layers.length&&shot.width==null){
    const positions=layers[0].renderer.mesh.readAttribute(0,cc.gfx.AttributeName.ATTR_POSITION);
    let lo=Infinity,hi=-Infinity;for(let k=0;k<positions.length;k+=3){lo=Math.min(lo,positions[k]);hi=Math.max(hi,positions[k]);}shot.width=hi-lo;shot.meshPositions=positions;
   }
   let section;
   if(shot.fan&&i===72&&layers.length===1){
    // Sample the rendered blade at equal normalized depths, using its world transform.
    const mesh=shot.meshPositions,layer=layers[0],nv=16,groups=shot.shallow?[.20,.45,.82]:[.08,.45,.82];
    section=groups.map(q=>Array.from({length:9},(_,k)=>{
     const u=28+k,j=q*shot.bodyDepth*nv,j0=Math.floor(j),v=j-j0,at=3*(u*(nv+1)+j0);
     const comp=c=>mesh[at+c]+v*(mesh[at+c+3]-mesh[at+c]);
     const local=new cc.Vec3(comp(0),comp(1),comp(2));cc.Vec3.transformMat4(local,local,layer.node.worldMatrix);
     const px=g.camera.worldToScreen(local);return [Math.round(px.x),Math.round(cc.game.canvas.height-1-px.y)];
    }));
   }
   return {time:s.time-shot.start,section,waves:layers.map(l=>({id:+l.key.split(':').pop(),mesh:l.renderer.mesh.name,width:shot.width*l.node.worldScale.x,x:l.node.position.x,z:l.node.position.z})).sort((a,b)=>a.id-b.id),clip:player?.state,beat:player?.meleeBeat,echoes:g.effects.playerEchoes.echoes.filter(e=>e.node.active&&e.sword?.beat.pattern==='rush').length,
   image:shot.wings?undefined:cc.game.canvas.toDataURL('image/png').split(',')[1]};
  },frame);
  if(!wings)fs.writeFileSync(path.join(tmp,String(frame).padStart(3,'0')+'.png'),Buffer.from(res.image,'base64'));delete res.image;frames.push(res);
 }
 const log=await page.evaluate(()=>({events:shot.events.map(e=>({...e,t:+(e.t-shot.castTime).toFixed(5)})),damage:shot.g.trainingRange.damage,echoHits:shot.g.trainingRange.echoHits,castStart:shot.castTime-shot.start}));
 const first=[0,1,2].map(k=>frames.findIndex(f=>f.waves.some(w=>w.id===k)));
 const hits=log.events.filter(e=>e.type==='skill_hit'&&e.phase==='warriorWave');
 const trio=frames[94].waves.map(w=>({wave:w.id,metres:+w.width.toFixed(3)}));
 const evidence={setup,trioAtFrame94:trio,...log,first,firstTimeFromCast:first.map(i=>+(frames[i].time-log.castStart).toFixed(4)),allThree:frames.findIndex(f=>f.waves.length===3),clipSequence:[...new Set(frames.filter(f=>f.beat!=null).map(f=>f.beat+':'+f.clip))],maxEchoes:Math.max(...frames.map(f=>f.echoes)),frames:frames.length,fps:60,errors};
 fs.writeFileSync(path.join(tmp,'frames.json'),JSON.stringify(frames));fs.writeFileSync(path.join(out,mirror?'wing-probes-mirrored.json':wings?'wing-probes.json':follow?'training-follow.json':'training.json'),JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence));
 assert(first.every(i=>i>=0)&&evidence.allThree>=0);assert(frames.every(f=>f.waves.every(w=>w.mesh==='WarriorUltimateHalfMoon')));
 if(fan){assert.equal(trio.length,3);const gap=shallow?.85:1;assert(trio[0].metres>trio[1].metres+gap&&trio[1].metres>trio[2].metres+gap);}
 if(wings){
  for(const i of [1,2])assert(!hits.some(e=>e.target===setup.probes[i].id),'near outside target '+i);
  for(const i of [0,3,4]){
   const id=setup.probes[i].id,waves=hits.filter(e=>e.target===id).map(e=>e.wave),miss=log.events.find(e=>e.type==='miss'&&e.reason==='accuracy'&&e.id===id);
   assert(setup.probes[i].visible,'probe occluded '+id);
   if(!waves.length&&miss){assert(miss.roll!=null&&miss.chance!=null);continue;}
   assert.deepEqual(waves,[0,1,2],'inside target '+i);
  }
  assert([3,4].some(i=>hits.some(e=>e.target===setup.probes[i].id)),'no actual wing damage');
 }else{assert.deepEqual(hits.map(e=>e.wave),[0,1,2]);assert.equal(log.echoHits,3);}assert.equal(evidence.maxEchoes,3);assert.equal(frames.at(-1).waves.length,0);
 assert(evidence.clipSequence.includes('2:attack_sword'));assert.equal(errors.length,0);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

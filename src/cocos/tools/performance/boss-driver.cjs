/* Browser-only phase III workload using the real arena and combat input. */
module.exports=async function installBossDriver(){
 const pilot=globalThis.__perf,{app}=pilot;
 const {MAIN_STORY_BOSSES,MAIN_STORY_BOSS_PACKS}=await System.import('chunks:///_virtual/MainStoryBosses.ts');
 const {bossCombatPhase,enemyProfile}=await System.import('chunks:///_virtual/EnemyCombat2.ts');
 const hpFloor=1;

 function protectHealth(target){
  const original=Object.getOwnPropertyDescriptor(target,'hp');
  let hp=target.hp,intercepted=0;
  // Intercept the write before combat can submit death, rewards or a retry.
  Object.defineProperty(target,'hp',{configurable:true,enumerable:true,get:()=>hp,set(value){
   if(value<hpFloor)intercepted++;
   hp=Math.max(hpFloor,value);
  }});
  return {intercepts:()=>intercepted,restore:()=>Object.defineProperty(target,'hp',{...original,value:hp})};
 }

 pilot.storyBoss=spec=>{
  const boss=MAIN_STORY_BOSSES[spec.boss];
  const pack=MAIN_STORY_BOSS_PACKS.find(p=>p.area===spec.area&&p.enemies.some(e=>e.id===boss?.spawn));
  if(!boss||!pack||boss.area!==spec.area)throw Error('Unknown authored boss workload: '+spec.id);
  return {...boss,requires:pack.requires};
 };

 pilot.prepareBoss=async (storyBoss,game)=>{
  const state=game.state,player=state.player;
  const boss=state.enemies.find(e=>e.id===storyBoss.spawn&&e.bossId===storyBoss.id);
  if(!boss||boss.maxHp!==storyBoss.maxHp)throw Error('Authored boss is missing or has the wrong maximum HP: '+storyBoss.id);
  const profile=enemyProfile(boss);
  const navigation=app.world.movementNavigation??app.world.navigation;
  const entry=Array.from({length:16},(_,i)=>Math.PI+i*Math.PI/8)
   .map(angle=>({x:boss.x+Math.sin(angle)*2,z:boss.z+Math.cos(angle)*2}))
   .find(point=>!navigation.blocked(point,.42)&&app.query.visible(point,boss));
  if(!entry)throw Error('No clear starting lane for '+storyBoss.id);
  player.x=entry.x;player.z=entry.z;player.hp=player.maxHp;
  app.positionCamera(1);

  const bossHealth=protectHealth(boss),playerHealth=protectHealth(player);
  const restore=()=>{bossHealth.restore();playerHealth.restore();};
  const phase=()=>bossCombatPhase(boss,profile)+1;
  const phasePath=[phase()];
  let releases=[],casts=new Set(),bossHits=0,playerHits=0,interrupted=false,startBossFloor=0,startPlayerFloor=0;
  const begin=()=>{
   releases=[];casts.clear();bossHits=playerHits=0;interrupted=false;
   startBossFloor=bossHealth.intercepts();startPlayerFloor=playerHealth.intercepts();
  };
  const frame=()=>{if(phase()!==3||boss.bossReturning||boss.phase==='dead'||state.status!=='playing'||state.area!==storyBoss.area)interrupted=true;};
  const record=e=>{
   if(e.type==='hit'&&e.id===boss.id&&e.value>0)playerHits++;
   if(e.enemyId!==boss.id)return;
   if(e.type==='enemy_attack_hit'&&e.targetId==='player'&&e.value>0)bossHits++;
   if(e.type!=='enemy_attack_release'||!e.castId)return;
   const step=profile.attacks[e.moveId]?.steps[e.stepIndex];
   if(!(step?.baseDamage>0||(step?.zone?.tickBaseDamage??0)>0))return;
   casts.add(e.castId);releases.push(state.time-pilot.startTime);
  };
  const result=()=>{
   frame();
   const ends=[0,...releases,state.time-pilot.startTime];
   let maxReleaseGap=0;
   for(let i=1;i<ends.length;i++)maxReleaseGap=Math.max(maxReleaseGap,ends[i]-ends[i-1]);
   return {bossId:boss.bossId,hpFloor,phasePath:[...phasePath],endPhase:phase(),bossHp:boss.hp,playerHp:player.hp,
    bossFloorInterceptions:bossHealth.intercepts()-startBossFloor,playerFloorInterceptions:playerHealth.intercepts()-startPlayerFloor,
    releases:releases.length,casts:casts.size,bossHits,playerHits,maxReleaseGap,interrupted};
  };

  async function cross(threshold,wanted){
   // Skip the long health grind, leaving the threshold crossing to real hits.
   boss.hp=Math.floor(boss.maxHp*threshold)+1;
   const limit=performance.now()+25000;
   while(phase()<wanted&&performance.now()<limit){
    if(state.area!==storyBoss.area||state.status!=='playing'||boss.bossReturning)break;
    await new Promise(resolve=>setTimeout(resolve,50));
   }
   if(phase()!==wanted||boss.hp>boss.maxHp*threshold)throw Error('Boss did not cross into phase '+wanted+': '+storyBoss.id);
   phasePath.push(phase());
  }

  try{
   if(phasePath[0]!==1)throw Error('Expected a fresh phase I boss: '+storyBoss.id);
   await cross(.5,2);
   await cross(.25,3);
   boss.hp=hpFloor;player.hp=hpFloor;
   pilot.bossRun={begin,frame,record,result,restore};
   return {bossId:boss.bossId,spawn:boss.id,entry,phasePath:[...phasePath],hpFloor,bossMaxHp:boss.maxHp,playerMaxHp:player.maxHp};
  }catch(error){restore();throw error;}
 };
};

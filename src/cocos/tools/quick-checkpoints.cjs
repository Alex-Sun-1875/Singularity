// Build checkpoints against the game's real settlement and validation code.
// Kept outside assets: teleporting, resolving waves and granting XP are never runtime commands.
require('tsx/cjs');
const use=n=>require('../assets/scripts/'+n+'.ts');
const {GameSession}=use('core/GameSession'),{AREAS}=use('world/data/WorldData');
const {nextCampaignStage:next,nextCampaignStageAction:action,campaignStageActionDone}=use('journey/data/CampaignStages');
const {CAMPAIGN_EVENTS:ev}=use('campaign/data/CampaignEvents');
const w={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};

const {cumulativeXp}=use('progression/data/CampaignProgression');
function make(family,checkpoint){
 const g=new GameSession(217,w,()=>1767225600000),s=g.state;
 const go=id=>{if(!g.areaDef||s.area!==id)g.enter(AREAS[id]);};
 const pos=o=>{s.player.x=o.x;s.player.z=o.z;};
 const scenes=()=>{g.campaign.tick();for(const scene of g.campaign.pending())g.campaign.finish(scene.id);};
 function clear(boss=''){
  for(let i=0;i<14;i++){
   g.syncEarlyEnemies();
   const enemies=s.enemies.filter(e=>e.hp>0&&(!e.bossId||e.bossId===boss));
   if(!enemies.length&&g.campaign.battleReady())break;
   s.time+=5;for(const e of enemies)e.hp=0;g.deaths(false);
   for(const drop of [...s.groundLoot])if(drop.area===s.area&&!drop.item.startsWith("SUPPLY_"))g.collectGroundEquipment(drop);
   for(const id of [...g.bossLoot.waitingDice])g.bossLoot.claimDice(id);
   scenes();
  }
 }
 function touch(key,choice){
  const o=AREAS[s.area].objects.find(o=>o.action===key||o.eventId===key||o.id===key);
  if(!o)throw Error('no object '+key);
  pos(o);let events=g.interact(o);
  if(s.dialogue){
   const pick=choice||ev[key]?.choices?.find(c=>!c.retry)?.id||s.dialogue.options[0].id;
   events=g.choose(pick);
  }
  for(let i=0;i<8&&s.dialogue?.id.startsWith('treasure:');i++)g.choose(s.dialogue.options[0].id);
  if(s.dialogue)throw Error(JSON.stringify(s.dialogue));
  return events.map(e=>e.message).slice(-3);
 }
 go('S01-T1');checkpoint(g,'opening');
 for(const cmd of ['profession','family:'+family,'weapon','roll'])if(!g.advanceOpening(cmd))throw Error(cmd);
 if(!g.claimOpeningWeapon()||!g.advanceOpening('start'))throw Error('opening');
 touch('offer','accept');
 for(let i=0;i<240;i++){
  g.syncCampaignStages();
  const stage=next(s);
  if(!stage){checkpoint(g,'complete');return;}
  const a=action(s,stage),key=a.eventId||a.taskId||a.flag||a.objectId;
  go(a.area);
  if(a.kind==='boss')clear();
  checkpoint(g,key);
  let result;
  if(a.kind==='boss')clear(a.flag.split(':')[1]);
  else if(a.kind==='task'){
   if(key==='highland-hunt'){clear();for(const id of ['quarry-survey','quarry-witness'])g.chapterTwo.perform(id);}
   else if(key==='highland-ridge')g.chapterTwo.perform('ridge-parley');
   else if(key==='highland-oath')for(const id of ['oath-read','oath-north','oath-west','oath-east'])g.chapterTwo.perform(id);
   else if(!g.journey.ready(g.journey.currentTask()))clear();
   if(!g.journey.complete(key))throw Error(key+' '+JSON.stringify(g.journey.currentTask()));
   g.campaign.task(key);
  }else if(a.eventId||a.objectId){
   if(a.eventId&&!g.campaignEventAvailability(key).available)clear();
   result=touch(key);
  }else if(key==='workers_departed'){
   const exit=AREAS[s.area].exits.find(e=>e.to==='U1-04');pos(exit);g.travel(exit);go('U1-04');
  }else{
   clear();
   if(key==='workers_released')touch('disable_trap');
   result=touch(({recovered:'recover',read_letter:'letter',meeting:'meeting',workers_released:'release_workers',gate_raised:'captain_gate'})[key],({meeting:'cooperate',read_letter:'read_letter'})[key]);
  }
  if(!campaignStageActionDone(s,a))throw Error([key,result,a.eventId?g.campaignEventAvailability(key).reason:'',s.enemies.filter(e=>e.hp>0).map(e=>e.id)].join(' '));
  g.syncCampaignStages();scenes();
 }
 throw Error('stage loop');
}
const {freshProgression,awardXp}=use('progression/common/Progression');
const {recommendedAttributeSpend}=use('combat/common/ClassResource');
const {journeyGuidance}=use('journey/common/JourneyGuide');
const {recommendedEquipmentChange}=use('equipment/common/EquipmentRecommendation');
const {encodeJourneySnapshot,decodeJourneySnapshot}=use('persistence/common/JourneySnapshot');
const {Navigation}=use('navigation/runtime/Navigation');
function position(game){
 const s=game.state,a=AREAS[s.area],nav=new Navigation(a.width,a.depth,a.obstacles);
 const target=a.spawn;
 for(let r=0;r<=24;r++)for(let i=0;i<32;i++){
  const x=target.x+Math.cos(i*Math.PI/16)*r,z=target.z+Math.sin(i*Math.PI/16)*r;
  if(nav.blocked({x,z},.45))continue;
  s.player.x=x;s.player.z=z;
  if(game.canApproachInteraction()&&(r===0||nav.path(s.player,target).length))return nav;
 }
 throw Error('unsafe '+s.area);
}
const nodes=[
 ["opening",1,1,"新旅程","序章尚未完成","选择外观和职业"],
 ["c1-warning",2,1,"渡口示警","已核对渡口足迹","确定居民撤离方向"],
 ["border-mill",3,1,"夺回断轮磨坊","渡口已示警","救出磨坊被困者"],
 ["border-hunt",4,1,"猎场反击","磨坊救援已完成","阻止先头兽群"],
 ["c1-sluice-council",5,1,"调查地窖","已处理猎场危机","与居民商议撤离"],
 ["boss_defeated:BOSS_NAILOS",6,1,"奈洛斯首战前","地窖通路已开，首胜未领","挑战奈洛斯"],
 ["c1-nailos-key",6,1,"奈洛斯首胜后","奈洛斯已击败","取回闸钥"],
 ["border-camp",7,1,"灰披营地攻坚","磨坊已重新亮灯","核验扣押名册"],
 ["meeting",8,1,"长桌会面","已核验旧军命令","听取伊芙琳与弥菈的解释"],
 ["c1-exit-anchor",9,1,"工匠撤离","工匠已获释，尚未撤离","核验出口与安全线"],
 ["boss_defeated:BOSS_R1",10,1,"莫德兰首战前","工匠已撤离，首胜未领","挑战莫德兰"],
 ["gate_raised",10,1,"莫德兰首胜后","已击败莫德兰，横杆未抬","亲手抬起横杆"],
 ["highland-front",11,2,"战火中的山驿","第一章已收尾","与伊妲核对撤离名册"],
 ["highland-workers",12,2,"工位保卫战","已查验征用令","保护撤离通道"],
 ["h03-evacuate",13,2,"工位停机","工位守卫战已结束","核验东西工位"],
 ["highland-hunt",14,2,"采坑救援","已完成散热试验","选择证人或货签路线"],
 ["highland-ridge",15,2,"石梁前哨","证人路线已完成接应","决定如何通过前哨"],
 ["c2-command-source",16,2,"号令与旧档","前哨放行，善后已完成","对照事故报告与旧军刻令"],
 ["boss_defeated:BOSS_GARETH",17,2,"加雷斯首战前","召回信号已定，首胜未领","挑战加雷斯"],
 ["c2-gareth-banner",17,2,"加雷斯首胜后","加雷斯已击败","放走撤离船，取回军令"],
 ["highland-oath",18,2,"三誓阵的回应","已取回加雷斯的军令","处理三誓阵"],
 ["u107-pressure",19,2,"深炉侧翼的退路","三誓阵善后已完成","逐段泄压停炉"],
 ["boss_defeated:BEAST_HRAG",20,2,"赫拉格首战前","矿桥已开，已商定救援分工","挑战赫拉格，首胜奖励未领"],
 ["c2-hrag-aftermath",20,2,"赫拉格首胜后","首胜已结算，尚未交接","在干阶核对撤离情况"],
 ["river-wind",20,3,"第三章开篇","第二章已收尾，外闸钥匙已交接","风道上的两行脚印"],
 ["c2-interlock-check",20,2,"断岳前堡","军令与沉钟钥已取得","核对联锁图"],
 ["river-roll",21,3,"归帆镇的空船","已查明北岸脚印","核对两张船票"],
 ["river-bells",22,3,"逆风的钟声","灯坊已完成遮光试验","扫清钟基守兵"],
 ["river-stairs",23,3,"钟底的干阶","已核对退出协议","清出护送通路"],
 ["u204-recipe",24,3,"被水淹过的名字","下殿档案已读","找回养护簿"],
 ["u206-angle-one",25,3,"凿痕的先后","深闸已开启","核对正光与侧光下的原刻"],
 ["boss_defeated:BEAST_SAILS",26,3,"渊潮巨兽首战前","镜阵已关，原图已取得","挑战东北水道的渊潮巨兽"],
 ["river-reeds",26,3,"渊潮巨兽首胜后","已解开船客引航索","清理芦苇迷湾"],
 ["river-reeds",27,3,"芦苇里的回声","引航索已解开","沿引航索查找船客"],
 ["river-seals",28,3,"被涂黑的封签","沉船墓场已复秤","夺回仓院并核对封签"],
 ["b11-open-arm",29,3,"吊臂下的桥","已查清封签来源","清理吊臂台，放下接近桥"],
 ["boss_defeated:BOSS_R3",30,3,"焚潮统领首战前","接近桥已放下，首胜未领","挑战焚潮统领"],
 ["m6-verify-cargo",30,3,"焚潮统领首胜后","已击败焚潮统领","核验宝匣并决定保存的印记"],
 ["river-home",30,3,"回镇交名册","宝匣已核验","交还名册，完成本章"],
 ["complete",30,3,"通关等待更新","已满级，当前主线全部完成","等待新增主线"]
];
function bake(family){
 const result=[];
 make(family,(g,key)=>{
  for(const [id,level,chapter,name,before,goal] of nodes.filter(n=>n[0]===key)){
   if(g.state.progression.level<level)g.gainExperience('quick:balance:'+level,cumulativeXp(level)-g.state.progression.totalXp);
   const copy=GameSession.restore(g.snapshot(),w,()=>1767225600000),s=copy.state;
   const p=freshProgression();
   for(const [source,amount] of Object.entries(s.progression.xpReceipts))awardXp(p,source,amount,false,level);
   p.ultimateGiftClaimed=p.secondChapter;s.progression=p;
   copy.enter(AREAS[s.area],AREAS[s.area].spawn);
   const nav=position(copy);
   copy.setCheckpoint();
   copy.allocateAutomaticProgression();
   const {primary,secondary,primaryPoints,secondaryPoints}=recommendedAttributeSpend(family,p.unspentPoints);
   if(primaryPoints)copy.allocateAttribute(primary,primaryPoints);
   if(secondaryPoints)copy.allocateAttribute(secondary,secondaryPoints);
   for(let i=0;i<12;i++){const change=recommendedEquipmentChange(copy);if(!change||!copy.equip(change.id,change.slot))break;}
   s.player.hp=s.player.maxHp;s.player.focus=s.player.maxFocus;
   if(key==='complete')copy.journey.waitForMainStory();
   const stage=next(s);
   if(key!=='opening'&&key!=='complete'){
    const world={...w,visible:(from,to)=>nav.visible(from,to),path:(from,to)=>nav.path(from,to)};
    const guide=journeyGuidance(copy,AREAS,world,undefined,'task',chapter,{finite:true,automatic:true});
    if(!guide||guide.blocked||!nav.path(s.player,guide.point).length)throw Error('No safe next step for '+key);
   }
   const payload=JSON.parse(JSON.stringify(encodeJourneySnapshot(copy.snapshot())));
   try{GameSession.restore(decodeJourneySnapshot(payload),w);}catch(e){throw Error(key+' '+e.message);}
   if(p.level!==level||p.unspentPoints||level>1&&s.combat.family!==family||copy.bossLoot.waitingDice.length)throw Error(key+' '+[p.level,p.unspentPoints,s.combat.family,copy.bossLoot.waitingDice.length]);
   result.push({node:{id:key+'@'+level,stage:stage?.id??'',level,chapter,name,before,goal,area:s.area,skills:p.skillPoints},payload});
  }
 });
 if(result.length!==nodes.length)throw Error('Missing checkpoints '+result.length);
 return result;
}
function diff(previous,current,path,out){
 if(previous===current)return;
 if(previous&&current&&typeof previous==='object'&&typeof current==='object'&&!Array.isArray(current)&&!Array.isArray(previous)){
  for(const key of new Set([...Object.keys(previous),...Object.keys(current)]))diff(previous[key],current[key],[...path,key],out);
 }else if(current===undefined)out.push([path]);
 else if(JSON.stringify(previous)!==JSON.stringify(current))out.push([path,current]);
}
function generate(){
 let catalog;
 const packs={};
 for(const family of ['WAR','BOW','FIR','THU']){
  const data=bake(family);
  catalog??=data.map(d=>d.node);
  if(JSON.stringify(catalog)!==JSON.stringify(data.map(d=>d.node)))throw Error("Inconsistent route: "+family);
  let previous={};
  const changes=data.map(({payload})=>{
   const out=[];diff(previous,payload,[],out);previous=payload;return out;
  });
  const compressed=require('node:zlib').deflateRawSync(JSON.stringify(changes),{level:9});
  packs[family]=Array.from(compressed,b=>String.fromCharCode(256+b)).join('');
 }
 const content=require('node:crypto').createHash('sha256').update(JSON.stringify(packs)).digest('hex').slice(0,16);
 return "export const QUICK_CONTENT='quick-routes-v1-"+content+"';\n"+'export const CHECKPOINTS:Checkpoint[]='+JSON.stringify(catalog)+';\nexport const ROUTES:Record<string,string>='+JSON.stringify(packs)+';\n';
}
module.exports={generate};

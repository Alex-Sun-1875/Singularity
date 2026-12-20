// Build checkpoints against the game's real settlement and validation code.
// Kept outside assets: teleporting, resolving waves and granting XP are never runtime commands.
require('tsx/cjs');
const use=n=>require('../assets/scripts/'+n+'.ts');
const {GameSession}=use('core/GameSession'),{AREAS}=use('data/world/WorldData');
const {availableRoute}=use('automation/common/AutomationRoute');
const {nextCampaignStage}=use('data/journey/CampaignStages');
const {escortSteps}=use('data/chapters/chapter-01/EggRoad');
const {encodeJourneySnapshot,decodeJourneySnapshot}=use('persistence/common/JourneySnapshot');
const w={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0,path:(a,b)=>[a,b]};

function bake(family){
 const game=new GameSession(217,w,()=>1767225600000),s=game.state,result=[];
 function record(id,name,before){
  const stage=nextCampaignStage(s);
  const payload=JSON.parse(JSON.stringify(encodeJourneySnapshot(game.snapshot())));
  GameSession.restore(decodeJourneySnapshot(payload),w);
  result.push({node:{id:id+'@1',stage:stage?.id??'',level:1,chapter:1,name,before,
   goal:stage?.name??'自由探索',area:s.area,skills:s.progression.skillPoints},payload});
 }
 game.enter(AREAS['S01-T1']);
 record('opening','新旅程','尚未创建角色');
 for(const cmd of ['profession','family:'+family,'weapon','roll'])if(!game.advanceOpening(cmd))throw Error(cmd);
 if(!game.claimOpeningWeapon()||!game.advanceOpening('start'))throw Error('opening');
 game.campaign.tick();
 for(const scene of game.campaign.pending())game.campaign.finish(scene.id);
 for(const [i,step] of escortSteps.entries()){
  const area=AREAS[step.area],clue=area.objects.find(o=>o.id===step.id);
  if(s.area!==step.area||!clue)throw Error(step.id);
  record(step.id,area.name,i?'已完成'+escortSteps[i-1].label:'与弥菈见面');
  Object.assign(s.player,{x:clue.x,z:clue.z});
  game.interact(clue);
  if(!s.flags[step.id])throw Error('Unresolved '+step.id);
  const next=escortSteps[i+1];
  if(!next)break;
  const route=availableRoute(game,AREAS,next.area);
  if(!route)throw Error('Unreachable '+next.area);
  for(const exit of route){
   Object.assign(s.player,{x:exit.x,z:exit.z});
   if(!game.travel(exit).some(e=>e.type==='travel'))throw Error(exit.id);
   game.enter(AREAS[exit.to],exit.entry);
  }
 }
 record('complete','护送完成','已在关外驯兽营结清报酬');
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
 return "export const QUICK_CONTENT='egg-road-v1-"+content+"';\n"+'export const CHECKPOINTS:Checkpoint[]='+JSON.stringify(catalog)+';\nexport const ROUTES:Record<string,string>='+JSON.stringify(packs)+';\n';
}
module.exports={generate};

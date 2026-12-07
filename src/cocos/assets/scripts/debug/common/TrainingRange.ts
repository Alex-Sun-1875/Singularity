import {CAMPAIGN_MAX_LEVEL,attributePointBudget} from '../../progression/data/CampaignProgression';
import type {AreaDef,GameEvent,Point,WorldQuery} from '../../core/Contracts';
import {GameSession} from '../../core/GameSession';
import {synchronizeResource} from '../../combat/common/ClassResource';
import {COMBAT_SKILLS,COMBAT_SKILL_LIST} from '../../combat/data/PureSkills';
import {COMBAT_LOADOUTS,prepareCombatLoadout} from '../../progression/common/CombatLoadouts';
import {baseMaxHp,cumulativeXp,unlockSkills,skillRankSpent,totalSkillPoints} from '../../progression/common/Progression';
import {AREAS} from '../../world/data/WorldData';

export type TargetFormation='single'|'cluster'|'line'|'horde';
export const TRAINING_MONSTER_COUNTS=[5,10,20] as const;
export const TRAINING_DISTANCES=[1.5,4,8,12] as const;
const START:Point={x:0,z:-8};
/** Kept outside the campaign atlas and persistence: entering is a session swap. */
export const TRAINING_AREA:AreaDef={id:'TRAINING',name:'技能靶场',subtitle:'独立试放 · 临时角色',kind:'interior',palette:'stone',width:48,depth:48,spawn:START,atlas:{x:0,z:0},checkpoint:true,exits:[],objects:[],buildings:[],obstacles:[],enemies:Array.from({length:5},(_,i)=>({id:`training:target:${i}`,kind:'raider',trainingDummy:true,level:CAMPAIGN_MAX_LEVEL,hp:1000000,x:0,z:0}))};

const GROUP_AREAS:Record<number,AreaDef>=Object.fromEntries(TRAINING_MONSTER_COUNTS.map(count=>[count,{...TRAINING_AREA,enemies:Array.from({length:count},(_,i)=>({id:`training:monster:${i}`,kind:(["raider","raider","shield","raider","archer"] as const)[i%5],trainingEnemy:true,level:CAMPAIGN_MAX_LEVEL,x:0,z:0}))}]));
export const TRAINING_MAPS=[
 {id:TRAINING_AREA.id,start:START},
 {id:'S01',start:{x:-19,z:-14}},
 {id:'S05',start:{x:0,z:-10}},
 {id:'H04',start:{x:0,z:-24}},
 {id:'U2-01',start:{x:2,z:-25}},
] as const;

const CLUSTER:readonly Point[]=[{x:0,z:0},{x:-1.4,z:0},{x:1.4,z:0},{x:-.7,z:1.5},{x:.7,z:1.5}];
const LINE:readonly Point[]=Array.from({length:5},(_,i)=>({x:0,z:i*2}));
const HORDE:readonly Point[]=Array.from({length:20},(_,i)=>({x:((i%5)-2)*1.6,z:Math.floor(i/5)*1.8}));
const PROBE_TARGETS=TRAINING_DISTANCES.flatMap(distance=>[...CLUSTER,...LINE,...HORDE].map(offset=>({x:offset.x,z:distance+offset.z})));
const HEADINGS=[0,Math.PI/2,-Math.PI/2,Math.PI];

export function trainingMapArea(id:string){return id===TRAINING_AREA.id?TRAINING_AREA:AREAS[id];}

/** Test all supported formations so changing distance keeps the same staging site. */
function findTrainingSite(anchor:Point,clear:(from:Point,to:Point)=>boolean){
 const candidates=[anchor];
 for(const metres of [5,10,16])for(let i=0;i<8;i++){
  const angle=i*Math.PI/4;
  candidates.push({x:anchor.x+Math.cos(angle)*metres,z:anchor.z+Math.sin(angle)*metres});
 }
 for(const start of candidates)for(const angle of HEADINGS){
  const sin=Math.sin(angle),cos=Math.cos(angle);
  if(PROBE_TARGETS.every(p=>clear(start,{x:start.x+p.x*cos+p.z*sin,z:start.z-p.x*sin+p.z*cos})))return {start,angle};
 }
 return undefined;
}

/** Only practice sessions own dummies. Damage, accuracy, projectiles, statuses
 * and displacement still run through GameSession / PureCombat unchanged. */
export class TrainingRange {
 returnNotice?:string;
 mapNotice?:string;
 private selectedMap:(typeof TRAINING_MAPS)[number]=TRAINING_MAPS[0];
 private site={start:START,angle:0};
 monsterCount:number=10;
 get groupMode(){return this.formation==='horde';}
 get map(){return trainingMapArea(this.selectedMap.id);}
 get gridMap(){return this.selectedMap.id===TRAINING_AREA.id;}
 readonly session:GameSession;
 individualEchoDamage=true;
 formation:TargetFormation='single';distance=4;unlimitedResource=true;retaliate=false;
 damage=0;echoDamage=0;echoHits=0;hits=0;misses=0;criticalHits=0;lastDamage=0;lastSkill='';
 private startedAt:number|null=null;
 private targets=new Set<string>();
 readonly framingPoints:Point[]=[];
 constructor(world:WorldQuery){
  const game=this.session=new GameSession(73014,world),s=game.state,p=s.progression;
  p.totalXp=cumulativeXp(CAMPAIGN_MAX_LEVEL);p.xpReceipts['training']=p.totalXp;p.level=CAMPAIGN_MAX_LEVEL;p.ultimateGiftClaimed=true;
  // A stable, legal attribute budget makes rank comparisons reproducible.
  const budget=attributePointBudget(p.level),each=Math.floor(budget/4);
  p.attributes={strength:10+each,dexterity:10+each,intellect:10+each,vitality:10+budget-3*each};p.unspentPoints=0;
  unlockSkills(p,true);
  for(const skill of COMBAT_SKILL_LIST)p.learned[skill.id]=1;
  p.skillPoints=totalSkillPoints(p)-Object.values(p.learned).reduce((n,r)=>n+skillRankSpent(r),0);
  s.inventory.W01=1;s.inventory.W07=1;s.inventory.W11=1;
  s.provenance.W01=s.provenance.W07=s.provenance.W11='training';
  s.equipment.weapon=COMBAT_LOADOUTS.FIR.weapon;prepareCombatLoadout(s.combat,s.equipment.weapon,p,'FIR');
  s.player.maxHp=baseMaxHp(p);this.reset();
  game.setTrainingNoCooldown(true);
 }
 selectMap(id:string){
  const map=TRAINING_MAPS.find(option=>option.id===id);
  if(!map||!trainingMapArea(id)||map===this.selectedMap)return false;
  this.selectedMap=map;return true;
 }
 placeOnMap(clear:(from:Point,to:Point)=>boolean){
  const site=this.gridMap?{start:START,angle:0}:findTrainingSite(this.selectedMap.start,clear);
  if(!site)return false;
  this.site=site;return true;
 }
 reset(){
  const game=this.session,s=game.state;
  const template=this.groupMode?GROUP_AREAS[this.monsterCount]??GROUP_AREAS[10]:TRAINING_AREA;
  const offsets=this.groupMode?HORDE.slice(0,template.enemies.length):this.formation==='single'?CLUSTER.slice(0,1):this.formation==='line'?LINE:CLUSTER;
  const {start,angle}=this.site,sin=Math.sin(angle),cos=Math.cos(angle),{width,depth}=this.map;
  const enemies=template.enemies.map((enemy,i)=>{
   const offset=offsets[i];if(!offset)return {...enemy,...start};
   const z=this.distance+offset.z;
   return {...enemy,x:start.x+offset.x*cos+z*sin,z:start.z-offset.x*sin+z*cos,trainingAttacks:this.groupMode||this.retaliate};
  });
  // The rendering world keeps its real map ID. The isolated combat session has
  // the same bounds, with only its training roster and no campaign destinations.
  game.resetCombatTransient();s.flags[`visited:${TRAINING_AREA.id}`]=false;
  game.enter({...template,width,depth,spawn:start,enemies},start);
  s.status='playing';s.player.angle=angle;s.player.hp=s.player.maxHp;s.player.shield=0;
  synchronizeResource(s);s.player.focus=s.player.maxFocus;s.player.hurtTime=0;
  s.effectCounters={};s.movedDistance=0;s.player.healthPotions=3;s.player.staminaPotions=2;s.player.manaPotions=2;s.player.focusPotions=2;
  s.cooldowns={};s.combat.cooldowns={};s.combat.ultimateLock=0;s.combat.charge=0;delete s.combat.engagement;
  s.groundLoot=[];s.fireZones=[];s.projectiles=[];s.enemyHazards=[];
  this.targets.clear();
  s.enemies.forEach((e,i)=>{
   const offset=offsets[i];e.hp=offset?e.maxHp:0;e.phase=offset?'idle':'dead';e.phaseTime=0;e.angle=angle+Math.PI;e.targetAngle=e.angle;e.combat=undefined;
   e.markedUntil=0;e.lightningUntil=0;e.pushImmuneUntil=0;e.staggerProtectedUntil=0;delete e.diedAt;
   if(offset)this.targets.add(e.id);
  });
  // Keep the initial wave in view throughout casts and deaths. Bounds change
  // only when the wave is reset; spell release never pumps the camera zoom.
  this.framingPoints.length=0;
  if(this.groupMode){const xs=s.enemies.map(e=>e.x),zs=s.enemies.map(e=>e.z);for(const x of [Math.min(...xs),Math.max(...xs)])for(const z of [Math.min(...zs),Math.max(...zs)])this.framingPoints.push({x,z});}
  this.clearStats();s.revision++;
 }
 clearStats(){
  this.damage=0;this.hits=0;this.misses=0;this.criticalHits=0;
  this.echoDamage=0;this.echoHits=0;this.lastDamage=0;this.lastSkill='';this.startedAt=null;
 }
 prepareFrame(){
  const s=this.session.state;if(this.unlimitedResource)s.player.focus=s.player.maxFocus;
  // Infinite health without a death/reward cycle. Real damage events retain hpLost.
  if(!this.groupMode)for(const e of s.enemies)if(this.targets.has(e.id))e.hp=e.maxHp;
 }
 observe(events:readonly GameEvent[]){
  for(const event of events){
   if(event.type==='skill_release')this.lastSkill=COMBAT_SKILLS[String(event.skillId)]?.name??String(event.skillId);
   if(!this.targets.has(String(event.id)))continue;
   if(event.type==='hit'){
    const value=Number(event.hpLost);if(!Number.isFinite(value)||value<=0)continue;
    this.startedAt??=this.session.state.time;this.damage+=value;if(event.source==='echo'){this.echoDamage+=value;this.echoHits++;}this.lastDamage=value;this.hits++;if(event.critical===true)this.criticalHits++;
   }else if(event.type==='miss')this.misses++;
  }
 }
 get elapsed(){return this.startedAt===null?0:Math.max(0,this.session.state.time-this.startedAt);}
 get dps(){return this.damage/Math.max(1,this.elapsed);}
 get targetCount(){return this.targets.size;}
 get remainingMonsters(){return this.session.state.enemies.filter(e=>this.targets.has(e.id)&&e.hp>0).length;}
 get defeatedMonsters(){return this.targetCount-this.remainingMonsters;}
}

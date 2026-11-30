import type {ItemDef,EquipmentSlot} from './Equipment';
import {equipmentText} from '../locales';
import {WEAPON_DAMAGE_BONUS,weaponPowerBonusPercent,type WeaponDamagePassive} from './WeaponPower';
import {CAMPAIGN_PHASES,campaignPhase,combatBudgetLevel} from '../../progression/data/CampaignProgression';
import {mainStoryBoss} from '../../chapters/data/MainStoryBosses';

export type LootStyle='WAR'|'BOW'|'FIR'|'THU';
export const BOSS_RESPAWN_SECONDS=60*60;
export function mainBossChapter(bossId:string|undefined):1|2|undefined {
 const boss=mainStoryBoss(bossId);
 return boss?.final?boss.chapter:undefined;
}
export type LifecycleQuality='史诗'|'传奇';
export interface LifecycleGroup {id:string;chapter:number;route:'task'|'battle';quality:LifecycleQuality;name:string;slot:EquipmentSlot;requiredLevel:number;task?:string;rewardStage?:'midChapter'|'chapterBoss';rewardTask?:string;items:string[]}
export const LIFECYCLE_PHASES=CAMPAIGN_PHASES;
/** Only the first two content phases are released. Levels never open future maps. */
export const releasedEquipmentChapter=(level:number)=>Math.min(campaignPhase(level).chapter,Math.max(...CAMPAIGN_PHASES.filter(phase=>phase.released).map(phase=>phase.chapter)));
export const lifecyclePhase=campaignPhase;
const STYLES=[
 {id:'WAR' as const,kind:'sword' as const,family:'单手剑',art:'W05',suffix:'剑'},
 {id:'BOW' as const,kind:'bow' as const,family:'双手弓',art:'W10',suffix:'弓'},
 {id:'FIR' as const,kind:'staff' as const,family:'双手火杖',art:'W12',suffix:'火杖'},
 {id:'THU' as const,kind:'staff' as const,family:'双手雷杖',art:'W14',suffix:'雷杖'},
];
const SET_TEXT={oath:'守誓2件：最大生命 +8',wind:'疾风2件：暴击率 +1%',ember:'余烬2件：攻击/技能伤害 +1.5%',bell:'钟鸣2件：攻击/技能伤害 +1.5%'} as const;
export const LIFECYCLE_ITEMS:ItemDef[]=[];
export const LIFECYCLE_GROUPS:LifecycleGroup[]=[];
type GroupOptions={task?:string;weapon?:{power:number;passive?:WeaponDamagePassive}};
function group(chapter:number,route:'task'|'battle',quality:LifecycleQuality,tag:string,name:string,slot:EquipmentSlot,requiredLevel:number,options:GroupOptions={}){
 const id=`LC${chapter}_${route==='task'?'T':'B'}_${tag}`,items:string[]=[],weapon=slot==='weapon';
 const budget=combatBudgetLevel(requiredLevel),tier=Math.min(5,Math.ceil(budget/8)),{task}=options;
 const midChapter=id==='LC1_T_E'||id==='LC2_T_E';
 const d:LifecycleGroup={id,chapter,route,quality,name,slot,requiredLevel,task,items,...(route==='task'?{rewardStage:midChapter?'midChapter':'chapterBoss',...(midChapter?{rewardTask:task}:{})}:{})};LIFECYCLE_GROUPS.push(d);
 const source=midChapter?`完成主线任务「${chapter===1?'夺回断轮磨坊':'熔镜工位保卫战'}」后固定获得`:route==='task'?equipmentText('loot.mainBossSource'):'本章随机掉落；不保证获得指定款式';
 const grows=weapon&&quality==='传奇';
 const description=`第${chapter}章 · ${quality} · ${grows?'武器随角色等级成长至 Lv80。':'阶段装备，基础数值不随人物等级成长。'}\n${source}`;
 if(weapon){
  if(!options.weapon)throw new Error('Missing weapon attributes for '+id);
  const {power,passive}=options.weapon,bonus=passive?WEAPON_DAMAGE_BONUS[passive]*100:0;
  const effect=passive==='recovery-strike'?`\n破阵：直接攻击命中恢复或失衡中的敌人，伤害 +${bonus}%。`:passive==='steady-strike'?`\n稳攻：普攻与主动招式直接伤害 +${bonus}%。`:'';
  for(const style of STYLES){
   const key=`${id}_${style.id}`,set=style.id==='WAR'?'oath':style.id==='BOW'?'wind':style.id==='FIR'?'ember':'bell';
   items.push(key);
   const strength=grows?'':`\n武器强度 ${power} · 攻击/技能威力 +${Number(weaponPowerBonusPercent(power).toFixed(1))}%`;
   LIFECYCLE_ITEMS.push({id:key,name:name+style.suffix,kind:style.kind,slot,level:tier,quality,set,weaponFamily:style.family,twoHanded:style.kind!=='sword',artSource:style.art,requiredLevel,power,chapter,growthMode:'fixed',lifecycleGroup:id,passive,description:`${description}${strength}${effect}\n${SET_TEXT[set]}（同主题跨章节计数）`,source});
  }
 }else{
  const kind=slot==='ringLeft'?'ring' as const:slot==='necklace'?'necklace' as const:'armor' as const;
  const plannedDefense=chapter>=3&&['head','feet','offhand'].includes(slot);
  const defenseBudget=plannedDefense?Math.max(21,budget):budget;
  const maxHp=plannedDefense?Math.round(slot==='head'?8+1.1*defenseBudget:slot==='feet'?6+defenseBudget:12+1.2*defenseBudget):Math.round((10+budget)*(quality==='传奇'?1:0.8));items.push(id);
  const armor=plannedDefense?(slot==='head'?3+Math.floor((defenseBudget-21)/6):slot==='feet'?2+Math.floor((defenseBudget-21)/8):5+Math.floor((defenseBudget-21)/6)):slot==='chest'?3:slot==='hands'?1:quality==='传奇'?1:0;
  const artSource=slot==='head'?'A01':slot==='feet'?'A13':slot==='offhand'?'W15':slot==='ringLeft'?'J03':slot==='necklace'?'J06':slot==='hands'?'A09':'A02';
  const set=slot==='chest'?'oath':slot==='necklace'?'wind':slot==='ringLeft'?'bell':'ember';
  LIFECYCLE_ITEMS.push({id,name,kind,slot,level:tier,quality,set,requiredLevel,chapter,growthMode:'fixed',lifecycleGroup:id,maxHp,armor,artSource,...(slot==='offhand'?{weaponFamily:'副手盾'}:{}),passive:quality==='传奇'?(slot==='ringLeft'?'oath-guard':'hunt-renewal'):undefined,description:`${description}\n最大生命 +${maxHp}${armor?` · 护甲 +${armor}`:''}${quality==='传奇'?slot==='ringLeft'?'\n誓守：受到的直接伤害降低2%。':'\n猎归：直接击杀回复已损失生命的3%，间隔5秒。':''}\n${SET_TEXT[set]}（同主题跨章节计数）`,source});
 }
}
group(1,'task','史诗','E','守夜者之约','weapon',6,{task:'border-mill',weapon:{power:48}});
group(1,'task','传奇','L','石桥誓戒','ringLeft',8,{task:'border-watch'});
group(1,'battle','史诗','E','猎场守卫甲','chest',8);
group(1,'battle','传奇','L','暮林猎坠','necklace',8);
group(2,'task','史诗','E','熔镜护手','hands',14,{task:'highland-workers'});
group(2,'task','传奇','L','断岳之誓','weapon',16,{task:'highland-oath',weapon:{power:63,passive:'steady-strike'}});
group(2,'battle','史诗','E','矿火征途','weapon',16,{weapon:{power:72}});
group(2,'battle','传奇','L','山桥破阵','weapon',18,{weapon:{power:69,passive:'recovery-strike'}});
const taskNames=['沉钟余响','无眠誓约','诸城盟誓','城垣余烬','长夜守望','破晓之誓'];
const battleNames=['河湾破阵','王座裁决','裂旗破阵','黑冠终令','斩翼黎明','永夜终结'];
const futureWeaponStrength=[
 {task:96,field:90,boss:118},
 {task:139,field:129,boss:159},
 {task:186,field:173,boss:212},
 {task:247,field:230,boss:281},
 {task:323,field:301,boss:366},
 {task:419,field:391,boss:472},
];
for(const phase of LIFECYCLE_PHASES.slice(2)){
 const c=phase.chapter,l=phase.level,mid=Math.floor((l+phase.endLevel)/2),end=phase.endLevel,power=futureWeaponStrength[c-3];
 group(c,'task','史诗','E1',taskNames[c-3]+'护甲','chest',l);
 group(c,'task','史诗','E2',taskNames[c-3]+'指环','ringLeft',l);
 group(c,'task','传奇','L1',taskNames[c-3],'weapon',mid,{weapon:{power:power.task,passive:'steady-strike'}});
 group(c,'task','传奇','L2',taskNames[c-3]+'护手','hands',end);
 group(c,'battle','史诗','E1',battleNames[c-3]+'护甲','chest',l);
 group(c,'battle','史诗','E2',battleNames[c-3],'weapon',mid,{weapon:{power:power.field}});
 group(c,'battle','传奇','L1',battleNames[c-3]+'战坠','necklace',mid);
 group(c,'battle','传奇','L2',battleNames[c-3],'weapon',end,{weapon:{power:power.boss,passive:'recovery-strike'}});
 // Future chapter data only; these use the existing random-equipment pool.
 // Released chapters, maps, source proofs and reward triggers stay unchanged.
 group(c,'battle','史诗','E3',battleNames[c-3]+'战盔','head',l);
 group(c,'battle','史诗','E4',battleNames[c-3]+'战靴','feet',mid);
 group(c,'battle','史诗','E5',battleNames[c-3]+'护盾','offhand',end);
}
export const LIFECYCLE_BY_ID:Record<string,ItemDef>=Object.fromEntries(LIFECYCLE_ITEMS.map(d=>[d.id,d]));
export const lifecycleGroup=(id:string)=>LIFECYCLE_GROUPS.find(g=>g.id===id);
export const lifecycleTaskSource=(id:string)=>`lifecycle:task:${id}`;
export function lifecycleBattlePool(chapter:number,quality:LifecycleQuality,style:LootStyle){
 return LIFECYCLE_GROUPS.filter(g=>g.chapter===chapter&&g.route==='battle'&&g.quality===quality).flatMap(g=>g.slot==='weapon'?g.items.filter(id=>id.endsWith('_'+style)):g.slot==='offhand'&&style!=='WAR'?[]:g.items);
}

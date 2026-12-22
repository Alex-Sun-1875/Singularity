import {BOSS_DAMAGE,BOSS_DROPS,bossChances} from '../../assets/scripts/data/treasure/BossChests';
import {COMBAT_SKILL_ICONS} from '../../assets/scripts/combat/runtime/CombatSkillIcons';
import {PROFILES} from '../../assets/scripts/data/combat/CombatParameters';
import {PET_SKILLS,PET_RESEARCH_COSTS,PET_PROMOTIONS,petSignatureGrowth,PET_POLICY} from '../../assets/scripts/data/pets/Pets';
// A calculator supplies controls and returns values, never markup or game mutations.
import {AREAS} from '../../assets/scripts/data/world/WorldData';
import {ENEMY_COMBAT_PROFILES} from '../../assets/scripts/data/combat/EnemyCombat';
import {guildSource,guildLoot} from '../../assets/scripts/treasure/common/GuildVault';
import {CHESTS,chestName} from '../../assets/scripts/data/treasure/TreasureCatalog';
import {chestDiceCount} from '../../assets/scripts/data/treasure/ChestRewards';
import {chestRolls} from '../../assets/scripts/treasure/common/ChestDraw';
import {chestReward,mapChestRolls,chestScore} from '../../assets/scripts/treasure/common/TreasureRules';
import {EQUIPMENT} from '../../assets/scripts/data/equipment/Equipment';
import {GUILD_BOARDS} from '../../assets/scripts/data/automation/GuildPostings';
import {CHEST_GRADES,bountyContents,postingChest} from '../../assets/scripts/data/treasure/BountyChests';
import {mercenaryText} from '../../assets/scripts/journey/locales/MercenaryText';
import {bountyGold,bountyBands,bountyRoll,guildTerms,BOUNTY_LEVEL,BOUNTY_LIMIT} from '../../assets/scripts/automation/common/Bounty';
import {GEM_SYNTHESIS_FEES,GEM_TRADE_CHAPTERS,CHAPTER_ECONOMY} from '../../assets/scripts/data/economy/Economy';
import {GEM_POLICY,GEM_TIER_LEVELS,GEM_STATS,GEM_STAT_NAMES,gemSocketCapForLevel,gemValueText,gemSynthesisOutcome,gemSynthesisCap,gemTierForLevel} from '../../assets/scripts/data/gems/Gems';
import {gemSynthesisScore} from '../../assets/scripts/gems/common/GemSynthesis';
import {equipmentD20,equipmentRandomWord} from '../../assets/scripts/equipment/common/EquipmentRandom';
import {WELCOME,WELCOME_STACKS} from '../../assets/scripts/data/treasure/WelcomeChests';
import {SPIRIT_RULES,spiritBoost,spiritCosts} from '../../assets/scripts/data/pets/SpiritBestiary';
import {spiritLabels} from '../../assets/scripts/pets/locales/SpiritBestiaryText';
import {spiritTarget} from '../../assets/scripts/economy/common/WelcomeDraw';
import {forgingPool,forgingRolls,forgingRange,forgingAmount,forgingValue,FORGING_STAT_NAMES,forgingCost,forgingThreshold,FORGING_RANK_LEVELS,forgingAffixCount} from '../../assets/scripts/data/crafting/EquipmentForging';
import {CAMPAIGN_MAX_LEVEL,CAMPAIGN_PHASES,PLAYER_MAX_LEVEL,PLAYER_MAX_XP,xpToNext,cumulativeXp,attributePointBudget} from '../../assets/scripts/data/progression/CampaignProgression';
import {huntingExperienceView} from '../../assets/scripts/progression/common/HuntingExperience';
import {huntingKillExperience,dailyCombatExperienceCap} from '../../assets/scripts/data/progression/HuntingExperience';
import {resolveDamage,resolvePlayerDamage,defensePenetration} from '../../assets/scripts/data/combat/CombatBalance';
import {COMBAT_SKILL_LIST} from '../../assets/scripts/data/combat/PureSkills';
import {M,evaluate,limit} from '../../../../tools/design/gem-simulation.cjs';
const num=(key,label,value,min,max)=>({key,label,value,min,max});
const choose=(key,label,options,value=options[0][0])=>({key,label,value,options});
const toggle=(key,label,on=true)=>choose(key,label,[[true,'开启'],[false,'关闭']],on);
const range=n=>Array.from({length:n},(_,i)=>i+1);
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const pct=x=>+(100*x).toFixed(2)+'%';
const d20=range(20);
const score=choose('score','预览点数',d20.map(i=>[i,i+' 点']),20);
const level=num('level','角色等级',20,1,CAMPAIGN_MAX_LEVEL);
const ring=toggle('ring','幸运之戒');
const chapters=CAMPAIGN_PHASES.map(p=>[p.chapter,'第 '+p.chapter+' 章'+(p.released?'':' · 规划')]);
const ch=choose('chapter','所在章节',chapters,2);
const guildBoxes=[5,4,3,2].map(tier=>({id:'guild:'+tier,tier,guild:true,name:['','','白银','黄金','龙纹','神铸'][tier]+'宝箱'}));
const boxSite=id=>guildBoxes.find(c=>c.id===id)??CHESTS.find(c=>c.id===id);
const siteList=CHESTS.map(c=>[c.id,(AREAS[c.area]?.name||c.area)+' · '+chestName(c)+
 (CHESTS.some(other=>c.id!==other.id&&other.area===c.area&&other.tier===c.tier)?' ('+c.at.x+', '+c.at.z+')':'')]);
siteList.push(...guildBoxes.map(c=>[c.id,'行会 · '+c.name]));
const equipmentType=item=>item.slot==='weapon'?item.kind:item.slot;
const gear=Object.values(EQUIPMENT).filter(i=>i.slot&&i.maxEnhance>0).sort((a,b)=>b.maxEnhance-a.maxEnhance);
const planners=[];
const add=(id,name,icon,source,fields,calculate)=>planners.push({id,name,icon,source,fields,calculate});

add('bounty','悬赏收益','dice','automation/common/Bounty',[ch,{...level,min:BOUNTY_LEVEL,value:Math.max(level.value,BOUNTY_LEVEL)},num('orders','每日交单',BOUNTY_LIMIT,1,BOUNTY_LIMIT),num('days','计算天数',7,1,365),ring,toggle('spirit','灵宠悬赏',false),choose('board','悬赏榜',[['any','通缉与狩猎'],...GUILD_BOARDS.map(g=>[g.id,(g.legend?'传奇 · ':'')+mercenaryText(g.id)])])],
 ({level,chapter,orders,days,ring,seed,board,spirit})=>{
 const group=GUILD_BOARDS.find(g=>g.id===board),legend=!!group?.legend;
 const playerLevel=level;
 if(group)({level,chapter}=guildTerms(Math.max(group.level,level),group.jobs[0]));
 const terms='第 '+chapter+' 章 · '+(playerLevel<level?'未达门槛，按 '+level+' 级预览':playerLevel>level?'按榜单上限 '+level+' 级结算':level+' 级结算');
 if(legend)orders=1;
 const dice=spirit&&legend?1:(ring?2:1)+(legend?1:0),names=['',...CHEST_GRADES.map(key=>mercenaryText(key))];
 const count=days*orders,bands=bountyBands(legend,spirit);
 const top=bands.at(-1).tier;
 const rows=d20.map(face=>{
  const p=(face/20)**dice-((face-1)/20)**dice;
  const tier=bands.find(b=>face<=b.hi).tier;
  return {face,p,tier,gold:bountyGold(chapter,face)};
 });
 const gold=sum(rows.map(r=>r.p*r.gold));
 const rare=sum(rows.filter(r=>r.tier===top).map(r=>r.p));
 const tiers=bands.filter(({lo,hi})=>lo<=hi).map(({tier,lo,hi})=>{
  const probability=sum(rows.filter(r=>r.tier===tier).map(r=>r.p));
  return {tier,lo,hi,probability,expected:probability*count};
 });
 let sample;
 if(seed!=null){
  const rolls=range(count).map(serial=>{
   const {first,score,tier,gold}=bountyRoll(seed,{serial,...(spirit?{spiritRule:2}:{}),...(legend&&spirit?{reward:'spiritBox'}:{}),kind:spirit&&!legend?(group?.jobs.find(j=>postingChest(j)==='spiritBox')??'hunt'):group?.jobs[0],area:'',level,chapter,lucky:ring,policy:'safe'});
   return {first,score,tier,gold};
  });
  sample={rolls,gold:sum(rolls.map(r=>r.gold)),counts:tiers.map(t=>rolls.filter(r=>r.tier===t.tier).length)};
 }
 return {
  legend,dice,tiers,sample,count,terms,chapter,level,averageGold:gold,levelCap:PLAYER_MAX_LEVEL,
  stats:[['预计金币',gold*count,'金币'],['宝箱总数',count,'箱'],['预计'+names[top]+'宝箱',rare*count,'箱'],['开孔材料',count,'份']],
  columns:['点数','命中概率','单次金币','箱阶','预计次数','预计金币','宝箱品质'],
  rows:rows.map(r=>[r.face,pct(r.p),r.gold,r.tier,r.p*count,r.p*r.gold*count,names[r.tier]]),
  chestRules:tiers.map(t=>({grade:names[t.tier],rows:d20.map(face=>bountyContents(t.tier,face,Math.min(level,chapter*10),chapter))})),
  note:terms+'，交差 '+dice+' 骰取高。'+(spirit?'灵宠单不追赏，每箱对应品阶随机 1～5 片。':legend?'传奇每日限 1 单，自选宝箱类别。':(group?group.jobs:['wanted','hunt']).map(k=>mercenaryText(k)+'领'+mercenaryText(postingChest(k))).join('，')+'。')+'按不追赏测算，开箱另外掷骰。'
 };
});

// Use the first guild delivery as a reproducible sample, with every slot eligible.
function chestFaces(seed,site,ring){
 if(site.blueprint)return [];
 const pair=chestDiceCount(site.tier,ring)===2;
 return site.guild?chestRolls(seed,guildSource('b1'),pair):mapChestRolls(seed,site.id,pair);
}
function chestRow(seed,site,level,face){
 const loot=site.guild?guildLoot({seed},{id:'b1',tier:site.tier,level},{rolls:[face],bow:false,mask:0x7fff,index:0}):
  chestReward(seed,site,{level,score:face??undefined});
 const gems=range(5).map(tier=>loot.gems.filter(t=>t===tier).length);
 const gemText=gems.flatMap((n,i)=>n?[i+1+' 级 × '+n]:[]).join(' / ')||'—';
 const item=EQUIPMENT[loot.item],name=loot.chooseItem?'自选'+loot.quality+'装备':item?.name??'—';
 const reward={item:loot.chooseItem||!item?null:equipmentType(item),tier:gems.findLastIndex(n=>n>0)+1,gems,chooseItem:loot.chooseItem,chooseGem:loot.chooseGem};
 return {reward,row:[face,loot.gold,name,loot.quality??'—',gemText,loot.iron,loot.runes,loot.cores,loot.healthPotions]};
}
add('chest','宝箱试投','box','treasure/common/TreasureRules',[
 choose('id','宝箱位置',siteList,CHESTS.find(c=>c.tier===5&&c.chapter===2).id),level,num('seed','随机种子',42,1,2147483646),score,
 {...ring,single:siteList.map(([id])=>id).filter(id=>boxSite(id).blueprint||boxSite(id).tier===5)}],
 ({id,level,seed,score,ring})=>{
 const site=boxSite(id),draws=chestFaces(seed,site,ring),natural=Math.max(...draws);
 const faces=site.blueprint?[null]:d20;
 const rewards=[];
 const rows=faces.map(face=>{
  const {row,reward}=chestRow(seed,site,level,face);
  rewards.push(reward);
  return row;
 });
 const picked=site.blueprint?0:score-1,r=rows[picked];
 return {
  dice:draws.length,site:site.guild?site:{name:chestName(site),area:AREAS[site.area]?.name||site.area,tier:site.tier,chapter:site.chapter,at:site.at,blueprint:!!site.blueprint},
  rewards,natural:site.blueprint?null:natural,
  stats:site.blueprint?[['铁料',r[5]],['符文',r[6]],['核心',r[7]],['生命药水',r[8]]]:
   [['金币',r[1],'金币'],['获得装备',r[2]],['装备品质',r[3]],['获得宝石',r[4]==='—'?'无':r[4]]],
  columns:['点数','金币','装备','品质','宝石','铁料','符文','核心','药水'],rows,picked,
  note:site.guild?'这里仅测算藏宝图宝箱。悬赏分类宝箱请查看「悬赏收益」。按入箱等级试算，使用固定种子、全装备池，未计职业和已持有装备限制。自选奖励只展示可选类型。':site.blueprint?'图纸箱使用钥匙开启，种子决定额外材料，无需掷骰。':'按发现等级与来源章节上限取低值。试算使用全装备池，未计已持有装备、重复折算与强开折损。'
 };
});

const gemTargets=range(GEM_TIER_LEVELS.length-2).map(i=>[i+1,(i+1)+' 级']);
const releasedCap=gemSynthesisCap(gemTierForLevel(PLAYER_MAX_LEVEL),Math.max(...CAMPAIGN_PHASES.filter(p=>p.released).map(p=>p.chapter)));
const gemResults={failed:'失败',normal:'成功',jump:'满点跳级',capped:'满点触顶'};
add('welcome','启程赠礼','box','data/treasure/WelcomeChests',[
 choose('tier','宝箱品质',CHEST_GRADES.map((name,i)=>[i+1,mercenaryText(name)])),{...ring,value:false}
],({tier,ring})=>{
 const dice=chestDiceCount(tier,ring),stacks=WELCOME_STACKS.filter(s=>s.tier===tier);
 const {level,chapter}=stacks[0].boxes[0];
 const prob=face=>(face/20)**dice-((face-1)/20)**dice;
 const rows=d20.map(face=>{
  const r=bountyContents(tier,face,level,chapter);
  return [face,pct(prob(face)),r.stoneTier,r.stones,r.chooseStat?'自选':'随机',spiritLabels.tiers[r.stars-1],'随机',spiritTarget(r.stars),r.pieces];
 });
 const average=sum(rows.map(row=>prob(row[0])*row[8]));
 let total=0;
 const contract=spiritCosts(tier).map((cost,i)=>[i+1,cost,total+=cost,spiritBoost(tier,i+1)+'%']);
 return {dice,contract,rate:SPIRIT_RULES.rate,counts:stacks.map(s=>s.boxes.length),stats:[['灵石宝箱',WELCOME.gems,'个'],['灵宠宝箱',WELCOME.pets,'个'],
  ['灵兽合成所需',spiritTarget(tier),'片'],['每箱平均碎片',+average.toFixed(2),'片']],
  columns:['点数','概率','宝石等级','宝石颗数','宝石属性','灵兽品阶','灵兽种类','合成所需碎片','同名碎片数'],rows,
  note:'新旅程只送灵石和灵宠宝箱，按首次启程等级和章节结算。灵宠箱只出对应品阶碎片，合成即一星，点数只决定同名碎片数量。'};
});
add('gems','宝石合成','gem','data/gems/Gems',[
 choose('cap','开放上限',gemTargets,Math.max(2,releasedCap)),choose('tier','常规目标',gemTargets),
 choose('stat','宝石属性',GEM_STATS.map(s=>[s,GEM_STAT_NAMES[s]])),
 num('n','合成次数',10,1,10000),{...score,label:'指定点数'}],
 ({tier,cap=releasedCap,stat,n,score,seed})=>{
 tier=Math.min(tier,cap);
 const {inputGems}=GEM_POLICY;
 const fee=GEM_SYNTHESIS_FEES[tier-1],level=GEM_TIER_LEVELS[tier],chapter=GEM_TRADE_CHAPTERS[tier];
 const outcomes=d20.map(face=>gemSynthesisOutcome(face,tier-1,cap));
 const bands=[];
 for(const face of d20){
  const result=outcomes[face-1],last=bands.at(-1);
  if(last?.kind===result.kind)last.high=face;
  else bands.push({low:face,high:face,...result});
 }
 for(const band of bands)band.percent=(band.high-band.low+1)*100/d20.length;
 const successRate=100-bands[0].percent;
 let simulation;
 if(seed!=null){
  const scores=range(n).map(attempt=>gemSynthesisScore(seed,stat,tier-1,attempt));
  const counts={};
  let total=0,successes=0,fullRolls=0;
  for(const face of scores){
   const reward=outcomes[face-1];
   if(!reward.count)continue;
   successes++;
   if(face===20)fullRolls++;
   counts[reward.tier]=(counts[reward.tier]??0)+reward.count;
   total+=reward.count;
  }
  simulation={seed,scores,counts,total,successes,failures:n-successes,fullRolls};
 }
 return {
  recipe:{tier,stat,attribute:GEM_STAT_NAMES[stat],level,chapter,releasedCap,cap,inputGems,fee,effect:gemValueText(stat,tier)},
  bands,outcomes,simulation,successRate,
  stats:[['消耗 '+(tier-1)+' 级宝石',n*inputGems,'颗'],[n===1?'每次工费':'总工费',fee*n,'金币'],['单次成功率',successRate+'%'],['单次失败率',bands[0].percent+'%']],
  columns:['点数','结果','获得等级','获得颗数','工费（金币）'],
  rows:outcomes.map((o,i)=>[i+1,gemResults[o.kind],o.count?o.tier+' 级':'—',o.count,fee]),picked:score-1,
  note:'每次都消耗 '+inputGems+' 颗材料和 '+fee+' 金币，失败也照常扣除。'};
});

add('forge','装备强化','forge','data/crafting/EquipmentForging',[
 choose('id','装备',gear.map(i=>[i.id,i.name+' · '+i.quality+' / '+i.id])),num('rank','目标阶数',4,1,FORGING_RANK_LEVELS.length)],
 ({id,rank,seed})=>{
 const item=EQUIPMENT[id],cap=Math.min(FORGING_RANK_LEVELS.length,item.maxEnhance),to=Math.min(rank,cap);
 const steps=range(cap).map(i=>forgingCost(item,i));
 const total=k=>sum(steps.slice(0,to).map(x=>x[k]));
 let enhancement;
 if(seed!=null){
  const rolls=forgingRolls(seed,item,to),last=rolls.at(-1);
  const band=forgingRange(item,last.stat,to);
  enhancement={rolls,stat:FORGING_STAT_NAMES[last.stat],added:last.added,score:last.score,
   gains:d20.map(face=>forgingValue(last.stat,forgingAmount(band,face)))};
 }
 const preview=forgingPool(item).map(stat=>{
  const band=forgingRange(item,stat,to);
  return {stat:FORGING_STAT_NAMES[stat],gains:d20.map(face=>forgingValue(stat,forgingAmount(band,face)))};
 });
 return {enhancement,preview,itemName:item.name,itemType:equipmentType(item),cap,levelCap:PLAYER_MAX_LEVEL,
  stats:[['累计金币',forgingThreshold(item,to),'金币'],['累计铁料',total('iron')],['累计符文',total('runes')],['累计核心',total('cores')]],
  columns:['阶数','所需等级','单阶金币','铁料','符文','核心','累计金币','词缀数'],
  rows:steps.map((v,i)=>[i+1,FORGING_RANK_LEVELS[i],v.gold,v.iron,v.runes,v.cores,forgingThreshold(item,i+1),forgingAffixCount(item,i+1)]),picked:to-1,
  note:item.name+' 从未强化升到 '+to+' 阶。该装备上限为 '+cap+' 阶。'+(to<rank?'已按装备上限计算。':'')};
});

add('combat','战斗伤害','swords','data/combat/CombatBalance',[
 num('damage','基础伤害',100,1,100000),num('rating','防御值',42,0,3000),num('strength','武器强度',20,0,3000),num('guard','减伤 %',0,0,50)],
 ({damage,rating,strength,guard})=>{
 const pen=defensePenetration(strength),hit=r=>resolveDamage(damage,r,pen,guard/100),hurt=r=>resolvePlayerDamage(damage,r,guard/100);
 return {stats:[['对敌伤害',hit(rating),'点'],['玩家承伤',hurt(rating),'点'],['防御穿透率',pct(pen)],['敌方合计减免',damage-hit(rating),'点']],
 columns:['防御值','无穿透伤害','含穿透伤害','玩家承伤'],
 rows:range(11).map(i=>{const r=Math.round(rating*(i-1)/5);return [r,resolveDamage(damage,r,0,guard/100),hit(r),hurt(r)];}),picked:5,
 note:'对敌与玩家承伤分别调用实装公式。两者使用相同的基础伤害与状态减伤，防御穿透由武器强度决定，仅用于对敌伤害。'};
});

add('skills','技能对比','bolt','data/combat/PureSkills',[
 choose('id','技能',COMBAT_SKILL_LIST.map(s=>[s.id,s.name+' / '+s.id])),choose('rank','查看阶数',range(Math.max(...COMBAT_SKILL_LIST.map(s=>s.ranks.length))).map(i=>[i,i+' 阶'])),num('power','技能强度 S',50,1,9999)],
 ({id,power,rank=1})=>{
 const s=COMBAT_SKILL_LIST.find(s=>s.id===id);
 const picked=Math.min(s.ranks.length,rank)-1,effects=s.ranks.map(r=>r.upgradeEffect),dealsDamage=s.ranks.some(r=>r.maxDamagePerTargetS>0);
 const skillArt=COMBAT_SKILL_ICONS[id],resource=PROFILES[s.style];
 const targets=r=>r.targetLimit??s.maxTargets??'范围内不限';
 const target=targets(s.ranks[picked]);
 if(s.type==='passive')return {skillArt,
  picked,effects,dealsDamage,passive:true,levelCap:PLAYER_MAX_LEVEL,
  stats:[['技能',s.name],['类型','被动'],['解锁等级',s.unlockLevel],['最高阶数',s.ranks.length]],
  columns:['阶数','技能解锁等级','效果'],rows:s.ranks.map(r=>[r.rank,s.unlockLevel,r.upgradeEffect]),
  note:'被动技能按各阶配置展示效果。输入技能强度不会改变被动效果。'
 };
 return {skillArt,resourceKind:resource?.kind,picked,effects,dealsDamage,passive:false,levelCap:PLAYER_MAX_LEVEL,
 stats:[['技能',s.name],[(resource?.name||'资源')+'消耗',s.resourceCost,'点'],['施放前摇',s.windupSeconds,'秒'],['目标上限',target,typeof target==='number'?'个':'']],
 columns:['阶数','技能解锁等级','单体倍率 S','理论伤害','冷却（秒）','施放距离（米）','半径（米）','目标上限'],
 rows:s.ranks.map(r=>[r.rank,s.unlockLevel,r.maxDamagePerTargetS,r.maxDamagePerTargetS*power,r.cooldownSeconds,r.castRangeMetres,r.radiusMetres,targets(r)]),
 note:(dealsDamage?'单体理论伤害上限按倍率乘技能强度计算，未计防御、暴击和命中。':'该技能没有直接伤害，技能强度不参与本页试算。')+(s.mechanic||'')};
});

add('growth','等级成长','trend','data/progression/CampaignProgression',[
 level,num('target','目标等级',PLAYER_MAX_LEVEL,1,CAMPAIGN_MAX_LEVEL),num('enemy','猎物等级',20,1,CAMPAIGN_MAX_LEVEL),toggle('elite','精英怪',false)],
 ({level,target,enemy,elite})=>{
 const xp=Math.max(0,cumulativeXp(target)-cumulativeXp(level));
 // A fresh day's remaining budget is zero at the test cap. Higher rows describe the eight-chapter plan.
 const daily=level>PLAYER_MAX_LEVEL?dailyCombatExperienceCap(level):Math.min(PLAYER_MAX_XP-cumulativeXp(level),huntingExperienceView({},0,level).remaining);
 const kill=Math.min(daily,huntingKillExperience(enemy,level,elite));
 return {levelCap:PLAYER_MAX_LEVEL,stats:[[target>PLAYER_MAX_LEVEL?'规划所需经验':'升级还需经验',xp],['当前每次击杀',kill,'经验'],['当日可获战斗经验',daily],['目标等级属性点',attributePointBudget(target),'点']],
 columns:['等级','累计经验','下级经验','属性点','可开孔数','宝石上限','同级普通怪经验'],
 rows:range(CAMPAIGN_MAX_LEVEL).map(l=>[l,cumulativeXp(l),l===PLAYER_MAX_LEVEL?0:xpToNext(l),attributePointBudget(l),gemSocketCapForLevel(l),gemTierForLevel(l),l===PLAYER_MAX_LEVEL||l===CAMPAIGN_MAX_LEVEL?0:huntingKillExperience(l,l)]),picked:target-1,
 note:'经验获得后立即结算。主线之外，可通过猎群、精英、支线和探索升级。测试档当前开放至 '+PLAYER_MAX_LEVEL+' 级，满级后不再获得战斗经验。更高等级仅用于规划。按刚升级、当日首次战斗计算，未计挂机衰减。'};
});

add('economy','章节经济','coins','data/economy/Economy',[ch,num('share','探索完成度 %',50,0,100)],
 ({chapter,share})=>{
 const r=CHAPTER_ECONOMY[chapter-1],expected=x=>x.main+x.boss+x.fixed+x.exploration*share/100;
 return {stats:[['本章预计金币',expected(r),'金币'],['完整预算',r.total,'金币'],['已计入探索',r.exploration*share/100,'金币'],['每次普通击杀',r.ordinaryGold,'金币']],
 columns:['章节','主线','首领','固定','探索上限','预计总额','状态'],
 rows:CHAPTER_ECONOMY.map(x=>[x.chapter,x.main,x.boss,x.fixed,x.exploration,expected(x),x.released?'测试开放':'规划中']),picked:chapter-1,
 note:'按各章完整预算计算，主线、首领、固定奖励计满。普通击杀、重复悬赏和商店支出另计。'};
});

add('boss-chests','首领宝箱','box','data/treasure/BossChests',[ch,choose('difficulty','首领难度',[[0,'普通'],[1,'困难'],[2,'史诗']],2)],
 ({chapter,difficulty})=>{
 const p=bossChances(difficulty,chapter);
 return {stats:[['首领伤害',BOSS_DAMAGE[difficulty],'%'],['三箱同时掉落',p.three,'%'],['史诗及以上武器',p.high,'%'],['神器',p.quality.神器,'%']],
 columns:['类别','未掉落','普通','精良','稀有','史诗','神铸'],
 rows:BOSS_DROPS[difficulty].map((r,i)=>[['武器','灵石','灵宠'][i],...r.map(n=>n*5+'%')]),
 note:'每行分别判定。武器基础概率按单次开箱计算，未计保底和首通附奖。'+Object.entries(p.quality).map(([q,n])=>q+' '+n+'%').join(' · ')};
});

add('maps','地图资源','map','data/world/WorldData',[choose('area','地点',Object.values(AREAS).map(a=>[a.id,a.name+' / '+a.id]),'S01-T1')],
 ({area})=>{
 const a=AREAS[area],chests=CHESTS.filter(c=>c.area===area);
 return {areaName:a.name,chestTiers:Object.fromEntries(chests.map(c=>[c.id,c.tier])),stats:[['建筑',a.buildings.length,'处'],['可进入建筑',a.buildings.filter(b=>b.enter).length,'处'],['敌人配置',a.enemies.length,'个'],['宝箱',chests.length,'个']],
 columns:['类型','名称或标识','X','Z','入口或详情','敌人名称'],
 rows:[...a.buildings.map(b=>['建筑',b.name,b.x,b.z,b.enter||'—','—']),...chests.map(c=>['宝箱',chestName(c),c.at.x,c.at.z,c.id,'—']),...a.objects.filter(o=>o.action!=='treasure_chest').map(o=>['交互',o.label,o.x,o.z,o.action,'—']),...a.enemies.map(e=>['敌人',e.id,e.x,e.z,e.level,ENEMY_COMBAT_PROFILES[e.templateId]?.name||ENEMY_COMBAT_PROFILES[e.contentId]?.name||e.id])],
 note:'使用当前测试档的场景定义，含已配置的条件内容。全图共 '+CHESTS.filter(c=>AREAS[c.area]).length+' 个宝箱，其中图纸箱 '+CHESTS.filter(c=>AREAS[c.area]&&c.blueprint).length+' 个。'};
});

add('pets','伙伴培养','gem','data/pets/Pets',[
 num('level','伙伴等级',20,1,10000),num('rank','手册目标阶',5,1,PET_RESEARCH_COSTS.length-1),num('books','手册数量',1,1,PET_SKILLS.length)],
 ({level,rank,books})=>{
 const cost=(key,to)=>books*sum(PET_RESEARCH_COSTS.slice(1,to+1).map(r=>r[key]));
 return {promotions:PET_PROMOTIONS,enabled:PET_POLICY.enabled,stats:[['研究总金币',cost('gold',rank),'金币'],['研究总精华',cost('essence',rank),'份'],['专属成长系数',pct(petSignatureGrowth(level))],['已达等级门槛',PET_PROMOTIONS.filter(p=>level>=p.level).length,'项']],
 columns:['手册阶数','本阶金币','本阶精华','累计金币','累计精华'],
 rows:PET_RESEARCH_COSTS.slice(1).map((r,i)=>[i+1,books*r.gold,books*r.essence,cost('gold',i+1),cost('essence',i+1)]),picked:rank-1,
 note:(PET_POLICY.enabled?'':'当前伙伴系统未开放。')+'假设每本手册均已发现，从 I 阶起算。晋升还需满足羁绊及材料条件。'};
});

add('proposal','宝箱收益','box','data/treasure/ChestRewards · V5.2',[
 choose('tier','宝箱等级',M.names.map((n,i)=>[i+1,n]),5),choose('source','来源',[['repeat','行会宝箱'],['map','地图探索']]),{...ch,value:8},{...level,value:80},score,ring],
 ({tier,source,chapter,level,score,ring})=>{
 const cfg={source,chapter,level,ring},r=M.reward(tier,score,cfg),mean=M.mean(tier,cfg);
 const dice=M.rollCount(tier,ring);
 return {name:M.names[tier-1],dice,odds:M.dice(dice),meanGold:mean.gold,
 stats:[['本次金币',r.gold,'金币'],['本次宝石',r.gems,'颗'],['每箱平均宝石',mean.gems,'颗'],['每箱神器概率',pct(mean.q5)]],
 columns:['点数','装备品质','金币','1 级宝石','2 级宝石','3 级宝石','4 级宝石','5 级宝石','铁料','符文','核心','药水'],
 rows:d20.map(p=>{const v=M.reward(tier,p,cfg);return [p,M.grade(v)+(v.gemChoice?' · 自选宝石属性':''),v.gold,v.g1,v.g2,v.g3,v.g4,v.g5,v.iron,v.runes,v.cores,v.potions];}),picked:score-1,
 note:'V5.2 实装奖励。宝石等级受记录等级和章节上限约束。此处的行会宝箱指藏宝图宝箱。'};
});

add('simulation','百日模拟','trend','data/treasure/ChestRewards · V5.2',[
 num('orders','每日交单',BOUNTY_LIMIT,1,BOUNTY_LIMIT),num('weekly','每周寻宝',2,0,3),choose('mode','合成策略',[['all','各级合成'],['priority','专合五级'],['direct','只用直掉']]),ring,toggle('bow','双手弓',false),toggle('legend','传奇悬赏')],
 params=>{
 const result=evaluate('',params,500);
 const day=n=>n>limit?'超过 '+limit+' 天':n+' 天';
 return {trials:500,limit,stats:[['半数达成用时',day(result.median)],['百日达成率',result.d100+'%'],['一成达成用时',day(result.p10)],['九成达成用时',day(result.p90)]],
 columns:['天数','已达成比例'],rows:[77,90,100,110,120].map(n=>[n,result['d'+n]+'%']),picked:2,
 note:'按八章规划测算 500 次。解锁寻物后按普通悬赏三类均分，传奇全选灵石，藏宝房单独计算。每日最多交 '+BOUNTY_LIMIT+' 单。'+(params.legend?'第二章通关后，传奇占每日交单中的 1 单。':'')+'凑齐宝石的中位时间为 '+day(result.ready)+'，平均工费 '+result.spent.toLocaleString('zh-CN')+' 金币。'};
});
// Resolve all input draws once, before playing the animation. Only commit them on reveal.
export function trialInputs(id,values,seed){
 const next={...values,seed};
 if(id==='chest'){
  next.faces=chestFaces(seed,boxSite(values.id),values.ring);
  next.score=next.faces.length?Math.max(...next.faces):1;
 }
 if(id==='proposal'){
  next.faces=range(M.rollCount(values.tier,values.ring)).map(i=>equipmentD20(seed,'proposal:'+values.tier+':'+i));
  next.score=Math.max(...next.faces);
 }
 return next;
}
export {planners,chestScore};

// Keep only the drawn outcome per record. Expand its 20 possible faces on demand for replay.
export function batchSamples(id,values,seed){
 const {calculate}=planners.find(p=>p.id===id);
 const site=id==='chest'?boxSite(values.id):null;
 const r=calculate({...values,seed,score:1});
 const records=[],histogram=site?.blueprint?[]:d20.map(()=>0);
 const totals={gold:0,gems:{},materials:[0,0,0,0],groups:{},equipment:0,boxes:0};
 const add=(map,key,n=1)=>{if(n)map[key]=(map[key]||0)+n;};
 const count=id==='bounty'?r.count:values.n;
 for(let i=0;i<count;i++){
  let entry;
  if(id==='bounty'){
   const {first:faces,gold,score,tier}=r.sample.rolls[i],box=r.rows[score-1][6];
   entry={faces,gold,tier,box};
   add(totals.groups,box);totals.boxes++;
  }else if(id==='gems'){
   const score=r.simulation.scores[i],outcome=r.outcomes[score-1];
   entry={faces:[score],...outcome};
   add(totals.groups,outcome.kind);
  }else{
   const draw=equipmentRandomWord(seed,'lab:'+id+':'+i)%2147483646+1;
   const {faces,score}=trialInputs(id,values,draw);
   if(id==='forge'){
    const item=EQUIPMENT[values.id],rank=r.picked+1;
    const roll=forgingRolls(draw,item,rank).at(-1);
    const stat=FORGING_STAT_NAMES[roll.stat],gain=forgingValue(roll.stat,roll.amount);
    entry={seed:draw,faces:[roll.score],stat,gain,added:roll.added};
    add(totals.groups,stat);
   }else if(site){
    const {row,reward}=chestRow(draw,site,values.level,site.blueprint?null:score);
    entry={seed:draw,faces:site.blueprint?[]:faces,gold:row[1],item:row[2],quality:row[3],gem:row[4],chooseGem:reward.chooseGem,chooseItem:reward.chooseItem,materials:row.slice(5)};
    reward.gems.forEach((n,j)=>add(totals.gems,j+1,n));
   }else{
    const row=r.rows[score-1];
    entry={seed:draw,faces,quality:row[1],gold:row[2],gems:row.slice(3,8),materials:row.slice(8)};
    entry.gems.forEach((n,j)=>add(totals.gems,j+1,n));
   }
  }
  if(entry.faces.length){
   entry.score=Math.max(...entry.faces);
   histogram[entry.score-1]++;
  }
  if(entry.quality&&entry.quality!=='—'){
   add(totals.groups,entry.quality.split(' · ')[0]);
   totals.equipment++;
  }
  totals.gold+=entry.gold||0;
  entry.materials?.forEach((n,j)=>totals.materials[j]+=n);
  records.push(entry);
 }
 if(id==='gems'){
  const {counts,successes,failures,fullRolls}=r.simulation;
  Object.assign(totals,{gems:counts,successes,failures,fullRolls});
  totals.costs={gems:r.recipe.inputGems*count,gold:r.recipe.fee*count};
 }
 if(id==='forge')totals.costs={gold:r.stats[0][1]*count,materials:r.stats.slice(1).map(row=>row[1]*count)};
 if(id==='bounty')totals.drills=count;
 return {seed,count,records,totals,histogram};
}

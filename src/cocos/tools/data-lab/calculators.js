import {PET_RESEARCH_COSTS,PET_PROMOTIONS,petSignatureGrowth,PET_POLICY} from '../../assets/scripts/data/pets/Pets';
// A calculator supplies controls and returns values, never markup or game mutations.
import {AREAS} from '../../assets/scripts/data/world/WorldData';
import {CHESTS,chestName} from '../../assets/scripts/data/treasure/TreasureCatalog';
import {chestReward,chestScore} from '../../assets/scripts/treasure/common/TreasureRules';
import {EQUIPMENT} from '../../assets/scripts/data/equipment/Equipment';
import {bountyGold,bountyBands,BOUNTY_LEVEL,BOUNTY_LIMIT} from '../../assets/scripts/automation/common/Bounty';
import {GEM_SYNTHESIS_FEES,GEM_TRADE_CHAPTERS,CHAPTER_ECONOMY} from '../../assets/scripts/data/economy/Economy';
import {GEM_POLICY,GEM_TIER_LEVELS,GEM_STATS,GEM_STAT_NAMES,GEM_SOCKET_LEVELS,GEM_OPEN_COST,gemAmount,gemSynthesisUnits,gemTierForLevel} from '../../assets/scripts/data/gems/Gems';
import {forgingCost,forgingThreshold,FORGING_RANK_LEVELS,forgingAffixCount} from '../../assets/scripts/data/crafting/EquipmentForging';
import {CAMPAIGN_MAX_LEVEL,CAMPAIGN_PHASES,PLAYER_MAX_LEVEL,xpToNext,cumulativeXp,attributePointBudget} from '../../assets/scripts/data/progression/CampaignProgression';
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
const score=num('score','指定点数',20,1,20);
const level=num('level','角色等级',20,1,CAMPAIGN_MAX_LEVEL);
const ring=toggle('ring','幸运之戒');
const chapters=CAMPAIGN_PHASES.map(p=>[p.chapter,'第 '+p.chapter+' 章'+(p.released?'':' · 规划')]);
const ch=choose('chapter','所在章节',chapters,2);
const siteList=CHESTS.map(c=>[c.id,(AREAS[c.area]?.name||c.area)+' · '+chestName(c)+' / '+c.id]);
const gear=Object.values(EQUIPMENT).filter(i=>i.slot&&i.maxEnhance>0).sort((a,b)=>b.maxEnhance-a.maxEnhance);
const planners=[];
const add=(id,name,icon,source,fields,calculate)=>planners.push({id,name,icon,source,fields,calculate});

add('bounty','悬赏收益','dice','automation/common/Bounty',[ch,{...level,min:BOUNTY_LEVEL},num('orders','每日交单',BOUNTY_LIMIT,1,BOUNTY_LIMIT),num('days','计算天数',7,1,365),ring],
 ({level,chapter,orders,days,ring})=>{
 const count=days*orders,bands=bountyBands(level);
 const top=bands.at(-1).tier;
 const rows=d20.map(face=>{
  const p=(face/20)**(ring?2:1)-((face-1)/20)**(ring?2:1);
  const tier=bands.find(b=>face<=b.hi).tier;
  return {face,p,tier,gold:bountyGold(chapter,face)};
 });
 const gold=sum(rows.map(r=>r.p*r.gold));
 const rare=sum(rows.filter(r=>r.tier===top).map(r=>r.p));
 return {
  stats:[['预计金币',gold*count],['宝石总数',count,'颗'],['预计 '+top+' 级宝石',rare*count,'颗'],['开孔材料',count,'份']],
  chart:{title:'D20 最终点数概率',values:rows.map(r=>r.p*100),unit:'%',highlight:rows.map(r=>r.tier===top)},
  columns:['点数','命中概率','单次金币','宝石等级','预计次数','预计金币'],
  rows:rows.map(r=>[r.face,pct(r.p),r.gold,r.tier,r.p*count,r.p*r.gold*count]),
  note:days+' 天共 '+count+' 单，按正常交付计算。'+(ring?'双投取高。':'单投 D20。')+'不含追击和提案宝箱。角色等级和章节可独立设置。'
 };
});

add('chest','宝箱试投','box','treasure/common/TreasureRules',[
 choose('id','宝箱位置',siteList,CHESTS.find(c=>c.tier===5&&c.chapter===2).id),level,num('seed','随机种子',42,1,2147483646),score],
 ({id,level,seed,score})=>{
 const site=CHESTS.find(c=>c.id===id),natural=chestScore(seed,id);
 const faces=site.blueprint?[null]:d20;
 const rows=faces.map(face=>{
  const r=chestReward(seed,site,{level,score:face??undefined});
  return [face??'固定',r.gold,r.item?EQUIPMENT[r.item].name:'—',r.item?EQUIPMENT[r.item].quality:'—',
   Object.entries(r.bank).map(([key,v])=>GEM_STAT_NAMES[key.split(':')[0]]+' '+r.gemTier+' 级 × '+(v/GEM_POLICY.exchangeUnits)).join(' / ')||'—',r.iron,r.runes,r.cores,r.healthPotions];
 });
 const picked=site.blueprint?0:score-1,r=rows[picked];
 return {
  stats:[['金币',r[1]],['装备',r[2]],['宝石',r[4]],['种子点数',site.blueprint?'—':natural]],
  columns:['点数','金币','装备','品质','宝石','铁料','符文','核心','药水'],rows,picked,
  note:site.area+' · '+site.id+' · 坐标 ('+site.at.x+', '+site.at.z+')。'+(site.blueprint?'图纸箱按钥匙结算，不掷骰。':'固定种子可复现同一件候选装备，指定点数用于比较各档奖励。未计重复折算和强开折损。')
 };
});

add('gems','宝石合成','gem','data/gems/Gems',[
 choose('tier','合成目标',range(GEM_TIER_LEVELS.length-2).map(i=>[i+1,(i+1)+' 级'])),choose('stat','属性',GEM_STATS.map(s=>[s,GEM_STAT_NAMES[s]])),num('n','合成次数',10,1,10000),score],
 ({tier,stat,n,score})=>{
 const input=GEM_POLICY.synthesisUnits*GEM_POLICY.inputGems,units=GEM_POLICY.exchangeUnits,fee=GEM_SYNTHESIS_FEES[tier-1];
 const results=d20.map(p=>gemSynthesisUnits(p));
 return {stats:[['合成工费',fee*n,'金币'],['消耗 '+(tier-1)+' 级',n*input/units,'颗'],['平均总产出',sum(results)/20*n/units,'颗'],['指定点数单次产出',results[score-1]/units,'颗']],
  chart:{title:'单次产出单位',values:results,highlight:d20.map(p=>p===score)},
  columns:['点数','产出单位','标准宝石','高于基础','每颗平均工费'],
  rows:results.map((v,i)=>[i+1,v,v/units,v-GEM_POLICY.synthesisUnits,fee*units/v]),picked:score-1,
  note:'需达到 '+GEM_TIER_LEVELS[tier]+' 级、第 '+GEM_TRADE_CHAPTERS[tier]+' 章。每颗 '+units+' 单位，标准部位增加 '+GEM_STAT_NAMES[stat]+' '+gemAmount(stat,tier)+'。平均产出按单骰 20 面计算。'};
});

add('forge','装备强化','forge','data/crafting/EquipmentForging',[
 choose('id','装备',gear.map(i=>[i.id,i.name+' · '+i.quality+' / '+i.id])),num('rank','目标阶数',4,1,FORGING_RANK_LEVELS.length)],
 ({id,rank})=>{
 const item=EQUIPMENT[id],cap=Math.min(FORGING_RANK_LEVELS.length,item.maxEnhance),to=Math.min(rank,cap);
 const steps=range(cap).map(i=>forgingCost(item,i));
 const total=k=>sum(steps.slice(0,to).map(x=>x[k]));
 return {stats:[['累计金币',forgingThreshold(item,to)],['铁料',total('iron')],['符文',total('runes')],['核心',total('cores')]],
  columns:['阶数','所需等级','单阶金币','铁料','符文','核心','累计金币','词缀数'],
  rows:steps.map((v,i)=>[i+1,FORGING_RANK_LEVELS[i],v.gold,v.iron,v.runes,v.cores,forgingThreshold(item,i+1),forgingAffixCount(item,i+1)]),picked:to-1,
  note:item.name+' 从未强化升到 '+to+' 阶。该装备上限为 '+cap+' 阶。'+(to<rank?'已按装备上限计算。':'')};
});

add('combat','战斗伤害','swords','data/combat/CombatBalance',[
 num('damage','基础伤害',100,1,100000),num('rating','防御值',42,0,3000),num('strength','力量',20,0,3000),num('guard','减伤 %',0,0,50)],
 ({damage,rating,strength,guard})=>{
 const pen=defensePenetration(strength),hit=r=>resolveDamage(damage,r,pen,guard/100),hurt=r=>resolvePlayerDamage(damage,r,guard/100);
 return {stats:[['对敌伤害',hit(rating)],['玩家承伤',hurt(rating)],['对敌穿透',pct(pen)],['防御减免',damage-hit(rating)]],
 columns:['防御值','无穿透伤害','含穿透伤害','玩家承伤'],
 rows:range(11).map(i=>{const r=Math.round(rating*(i-1)/5);return [r,resolveDamage(damage,r,0,guard/100),hit(r),hurt(r)];}),picked:5,
 note:'对敌与玩家承伤分别调用实装公式。两者使用相同的基础伤害与状态减伤，只有对敌伤害应用力量穿透。'};
});

add('skills','技能对比','bolt','data/combat/PureSkills',[
 choose('id','技能',COMBAT_SKILL_LIST.map(s=>[s.id,s.name+' / '+s.id])),num('power','技能强度 S',50,1,9999)],
 ({id,power})=>{
 const s=COMBAT_SKILL_LIST.find(s=>s.id===id);
 if(s.type==='passive')return {
  stats:[['技能',s.name],['类型','被动'],['解锁等级',s.ranks[0].requiredCharacterLevel],['最高阶数',s.ranks.length]],
  columns:['阶数','等级门槛','效果'],rows:s.ranks.map(r=>[r.rank,r.requiredCharacterLevel,r.upgradeEffect]),
  note:'被动技能按各阶配置展示效果。输入技能强度不会改变被动效果。'
 };
 return {stats:[['技能',s.name],['资源消耗',s.resourceCost],['前摇',s.windupSeconds,'秒'],['目标上限',s.maxTargets]],
 columns:['阶数','等级门槛','单体倍率 S','理论伤害','冷却秒数','距离','半径'],
 rows:s.ranks.map(r=>[r.rank,r.requiredCharacterLevel,r.maxDamagePerTargetS,r.maxDamagePerTargetS*power,r.cooldownSeconds,r.rangeMetres,r.radiusMetres]),
 note:'单体理论上限按技能配置的倍率与输入强度相乘，未计防御、暴击和命中。'+(s.mechanic||'')};
});

add('growth','等级成长','trend','data/progression/CampaignProgression',[
 level,num('target','目标等级',30,1,CAMPAIGN_MAX_LEVEL),num('enemy','猎物等级',20,1,CAMPAIGN_MAX_LEVEL),toggle('elite','精英怪',false)],
 ({level,target,enemy,elite})=>{
 const xp=Math.max(0,cumulativeXp(target)-cumulativeXp(level));
 return {stats:[['所需经验',xp],['单次狩猎',huntingKillExperience(enemy,level,elite),'经验'],['当日战斗上限',dailyCombatExperienceCap(level)],['目标属性点',attributePointBudget(target)]],
 columns:['等级','累计经验','下级经验','属性点','可开孔数','宝石上限'],
 rows:range(CAMPAIGN_MAX_LEVEL).map(l=>[l,cumulativeXp(l),xpToNext(l),attributePointBudget(l),GEM_SOCKET_LEVELS.filter(v=>v<=l).length,gemTierForLevel(l)]),picked:target-1,
 note:'测试档当前开放至 '+PLAYER_MAX_LEVEL+' 级。更高等级仅用于规划。所需经验按当前等级刚升级计算。'};
});

add('economy','章节经济','coins','data/economy/Economy',[ch,num('share','探索完成度 %',50,0,100)],
 ({chapter,share})=>{
 const r=CHAPTER_ECONOMY[chapter-1],expected=x=>x.main+x.boss+x.fixed+x.exploration*share/100;
 return {stats:[['预计金币',expected(r)],['完整预算',r.total],['探索贡献',r.exploration*share/100],['普通击杀',r.ordinaryGold,'金币']],
 columns:['章节','主线','首领','固定','探索上限','预计总额','状态'],
 rows:CHAPTER_ECONOMY.map(x=>[x.chapter,x.main,x.boss,x.fixed,x.exploration,expected(x),x.released?'测试开放':'规划中']),picked:chapter-1,
 note:'按各章完整预算计算，主线、首领、固定奖励计满。普通击杀、重复悬赏和商店支出另计。'};
});

add('maps','地图资源','map','data/world/WorldData',[choose('area','地点',Object.values(AREAS).map(a=>[a.id,a.name+' / '+a.id]),'S01')],
 ({area})=>{
 const a=AREAS[area],chests=CHESTS.filter(c=>c.area===area);
 return {stats:[['建筑',a.buildings.length],['可进入建筑',a.buildings.filter(b=>b.enter).length],['敌人配置',a.enemies.length],['宝箱',chests.length]],
 columns:['类型','名称或标识','X','Z','入口或详情'],
 rows:[...a.buildings.map(b=>['建筑',b.name,b.x,b.z,b.enter||'—']),...chests.map(c=>['宝箱',chestName(c),c.at.x,c.at.z,c.id]),...a.objects.filter(o=>o.action!=='treasure_chest').map(o=>['交互',o.label,o.x,o.z,o.action]),...a.enemies.map(e=>['敌人',e.id,e.x,e.z,e.level])],
 note:'使用当前测试档的场景定义，含已配置的条件内容。全图共 '+CHESTS.length+' 个宝箱，其中图纸箱 '+CHESTS.filter(c=>c.blueprint).length+' 个。'};
});

add('pets','伙伴培养','gem','data/pets/Pets',[
 num('level','伙伴等级',20,1,10000),num('rank','手册目标阶',5,1,PET_RESEARCH_COSTS.length-1),num('books','手册数量',1,1,8)],
 ({level,rank,books})=>{
 const cost=(key,to)=>books*sum(PET_RESEARCH_COSTS.slice(1,to+1).map(r=>r[key]));
 return {stats:[['研究金币',cost('gold',rank)],['研究精华',cost('essence',rank)],['专属成长系数',pct(petSignatureGrowth(level))],['达到晋升等级',PET_PROMOTIONS.filter(p=>level>=p.level).length,'次']],
 columns:['手册阶数','本阶金币','本阶精华','累计金币','累计精华'],
 rows:PET_RESEARCH_COSTS.slice(1).map((r,i)=>[i+1,books*r.gold,books*r.essence,cost('gold',i+1),cost('essence',i+1)]),picked:rank-1,
 note:(PET_POLICY.enabled?'':'当前伙伴系统未开放。')+'假设每本手册均已发现，从 I 阶起算。晋升还需满足羁绊及材料条件。'};
});

add('proposal','宝箱收益','box','V5.2 · 方案',[
 choose('tier','宝箱等级',M.names.map((n,i)=>[i+1,n]),5),choose('source','来源',[['repeat','重复任务'],['map','地图探索']]),{...ch,value:8},{...level,value:80},score,ring],
 ({tier,source,chapter,level,score,ring})=>{
 const cfg={source,chapter,level,ring},r=M.reward(tier,score,cfg),mean=M.mean(tier,cfg);
 return {stats:[['指定金币',r.gold],['指定宝石',r.gems,'颗'],['平均宝石',mean.gems,'颗'],['神器概率',pct(mean.q5)]],
 columns:['点数','装备品质','金币','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','铁料','符文','核心'],
 rows:d20.map(p=>{const v=M.reward(tier,p,cfg);return [p,M.grade(v),v.gold,v.g1,v.g2,v.g3,v.g4,v.g5,v.iron,v.runes,v.cores];}),picked:score-1,
 note:'设计提案，未实装。'+M.names[tier-1]+'按 '+M.rollCount(tier,ring)+' 骰取高。奖励等级受章节上限约束。'};
});

add('simulation','百日模拟','trend','V5.2 · 方案',[
 num('orders','每日交单',10,1,10),num('weekly','每周寻宝',2,0,3),choose('mode','合成策略',[['all','各级合成'],['priority','专合五级'],['direct','只用直掉']]),ring,toggle('bow','双手弓',false),toggle('legend','传奇悬赏')],
 params=>{
 const result=evaluate('',params,500);
 const day=n=>n>limit?'超过 '+limit+' 天':n+' 天';
 return {stats:[['全身五级中位数',day(result.median)],['百日达成率',result.d100+'%'],['较快 10%',day(result.p10)],['90% 达成',day(result.p90)]],
 columns:['天数','已达成比例'],rows:[77,90,100,110,120].map(n=>[n,result['d'+n]+'%']),picked:2,
 note:'设计提案，未实装。500 次固定种子模拟，按八章成长计划逐日计算。凑齐宝石的中位时间为 '+day(result.ready)+'，平均工费 '+result.spent.toLocaleString('zh-CN')+' 金币。'};
});
export {planners};

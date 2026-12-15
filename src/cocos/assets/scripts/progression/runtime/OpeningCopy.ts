import {echoCountForRank} from '../../combat/common/CombatEchoes';
import {warriorUltimateWaveCount} from '../../combat/common/WarriorUltimate';
import type {CombatSkillDef,CombatSkillRank} from '../../combat/data/PureSkills';

export const roles = {
  WAR:{weapon:'剑',tag:'近身连斩',style:'贴近敌人连续斩击，开盾接招后反攻。'},
  BOW:{weapon:'弓',tag:'远程射击',style:'拉开距离射出重箭，侧移引银隼掠过追兵。'},
  FIR:{weapon:'火杖',tag:'燃烧控场',style:'火核点燃目标，地面火域封住来路。'},
  THU:{weapon:'雷杖',tag:'直线雷击',style:'移动寻找射角，用雷矛和连锁电弧打击敌人。'},
};
export const hairNames={dante:'银白中长发',curly:'银白卷发',nero:'银白短碎发',vergil:'银白后梳发'};
type GrowthRow=readonly [label:string,value:(rank:CombatSkillRank)=>string];
type SkillPreview={
  description:string;
  rows:readonly [GrowthRow,GrowthRow];
  bonus?:readonly [effect:string,text:(value:number)=>string];
};
const percent=(fraction:number)=>Number((fraction*100).toFixed(2))+'%';
const duration=(seconds?:number)=>seconds?seconds+'秒':'—';
const bonusPercent=(value?:number)=>value?value+'%':'—';
const echoes:GrowthRow=['追击分身',r=>echoCountForRank(r.rank)+'道'];
const damageRatio=(r:CombatSkillRank)=>percent(r.maxDamagePerTargetS);
const damage:GrowthRow=['伤害倍率',damageRatio];
const range:GrowthRow=['射程',r=>r.castRangeMetres+'米'];
const targets:GrowthRow=['最多命中',r=>r.targetLimit+'个'];
const radius:GrowthRow=['作用半径',r=>r.radiusMetres+'米'];
const shield:GrowthRow=['护盾/生命上限',r=>r.shieldMaxHpPercent+'%'];
const area:GrowthRow=['长宽（米）',r=>r.geometry.widthMetres+'×'+r.geometry.depthMetres];
const hits:GrowthRow=['伤害段数',r=>r.authoredDamageHits+'段'];
const burning:GrowthRow=['燃烧目标增伤',r=>bonusPercent(r.upgradeEffects?.burningBonusPercent)];

// Compare the effects a player can see or use, using the same ranks as combat.
const previews:Record<string,SkillPreview>={
  WAR_01:{description:'贴身连斩一个敌人。',rows:[echoes,hits],
    bonus:['finisherBasicPercent',v=>'末段命中后，下次普攻增伤'+v+'%。']},
  WAR_02:{description:'突进至落点交叉斩击。',rows:[echoes,['突进距离',r=>r.castRangeMetres+'米']],
    bonus:['nextSlashBreakPercent',v=>'命中后，下次断空斩削韧提高'+v+'%。']},
  WAR_03:{description:'挡下攻击后，下次断空斩削韧增强。',rows:[shield,['削韧提升',r=>r.upgradeEffects.absorbBreakPercent+'%']],
    bonus:['brokenReductionPercent',v=>'起破盾后短暂减伤'+v+'%。']},
  WAR_04:{description:'回旋两圈，向前甩出刀气。',rows:[echoes,['回旋半径',r=>r.radiusMetres+'米']],
    bonus:['nextShieldPercent',v=>'命中后，下次护盾增强'+v+'%。']},
  WAR_05:{description:'两斩后释放半月剑气，分身随剑气出击。',rows:[echoes,['终结剑气',r=>warriorUltimateWaveCount(r.rank)+'道']],
    bonus:['shieldFinisherPercent',v=>'持盾终结增伤'+v+'%。']},
  WAR_P1:{description:'提高战技直接伤害，交替使用不同战技命中可额外增伤。',rows:[['战技增伤',r=>r.primaryValue+'%'],['交替增伤',r=>bonusPercent(r.upgradeEffects?.alternatePercent)]]},
  WAR_P2:{description:'持盾时减少直接物理伤害，升级后破盾仍可保留减伤。',rows:[['物理减伤',r=>r.primaryValue+'%'],['破盾后保留',r=>duration(r.upgradeEffects?.brokenLingerSeconds)]]},

  BOW_01:{description:'沿瞄准方向射出重箭，打击首个接触的敌人。',rows:[damage,range]},
  BOW_02:{description:'箭矢命中后转向附近未命中的敌人，每个敌人只命中一次。',rows:[targets,['转向半径',r=>r.radiusMetres+'米']]},
  BOW_03:{description:'穿云箭命中后，下次弓普攻对同一敌人连射。',rows:[['连射箭数',r=>r.authoredDamageHits+'支'],['额外总倍率',damageRatio]]},
  BOW_04:{description:'站稳后弓技命中自动标记目标。',rows:[['标记增伤',r=>r.markedDirectSkillBonusPercent+'%'],['标记时长',r=>duration(r.upgradeEffects?.markSeconds??8)]],
    bonus:['markBreakPercent',v=>'下次弓技命中削韧提高'+v+'%。']},
  BOW_05:{description:'朝选定区域连续发射三轮箭列，目标越多，箭矢越多。',rows:[area,damage]},
  BOW_06:{description:'风箭化隼，折返时锁定你的位置。3级一道风刃，5级两道。',rows:[['回程倍率',r=>percent(r.maxDamagePerTargetS-r.upgradeEffects!.outboundDamagePercent/100)],['回程减速',r=>percent(r.slowPercent!)]]},
  BOW_07:{description:'向后撤步，同时朝瞄准方向射出一箭，分身跟随追射。',rows:[echoes,range]},
  BOW_P1:{description:'远距弓技增伤，站稳后命中可标记。',rows:[['远距增伤',r=>r.primaryValue+'%'],['站稳削韧提升',r=>bonusPercent(r.upgradeEffects?.stationaryBreakPercent)]],
    bonus:['markedCriticalPercent',()=> '对标记目标更易暴击。']},
  BOW_P2:{description:'弓技命中后短时提速。',rows:[['移速提升',r=>r.primaryValue+'%'],['持续时间',r=>duration(r.upgradeEffects?.speedSeconds??2)]],
    bonus:['movingBasicPercent',v=>'提速时持续移动，下次普攻增伤'+v+'%。']},

  FIR_01:{description:'射出火核，命中首个敌人并点燃它。',rows:[damage,burning]},
  FIR_02:{description:'召下陨石打击周围敌人。',rows:[radius,hits],
    bonus:['refreshBurn',()=> '末段命中可刷新已有的燃烧。']},
  FIR_03:{description:'护盾吸收伤害，升级后可延长下次赤焰枪的燃烧。',rows:[shield,['燃烧延长',r=>duration(r.upgradeEffects?.shieldBurnSeconds)]],
    bonus:['shieldMeteorRefresh',()=> '也强化陨石。']},
  FIR_04:{description:'沿前方布下成列法阵，向上持续喷焰。',rows:[['喷焰宽度',r=>r.geometry.widthMetres+'米'],burning]},
  FIR_05:{description:'铺开火域，灼烧并减速敌人。',rows:[area,damage],
    bonus:['finalBurningPercent',v=>'末段对燃烧目标增伤'+v+'%。']},
  FIR_P1:{description:'延长自己施加的燃烧，升级后火技对燃烧目标造成更多伤害。',rows:[['燃烧延长',r=>duration(r.burnDurationBonusSeconds)],burning]},
  FIR_P2:{description:'范围火技直接击败敌人时，将燃烧传向附近敌人。',rows:[['传播半径',r=>(r.upgradeEffects?.spreadRadius??3)+'米'],['最多传播',r=>(r.upgradeEffects?.spreadTargets??2)+'个']]},

  THU_01:{description:'放出一道直线雷矛，击中首个敌人。',rows:[damage,range]},
  THU_02:{description:'雷弧从首个目标连向周围敌人，可短暂打断普通首目标。',rows:[targets,['连锁半径',r=>r.connectionRadiusMetres+'米']]},
  THU_03:{description:'移动后雷技命中，为三次普攻附雷。',rows:[['附雷时长',r=>duration(r.upgradeEffects?.buffSeconds??6)],['附雷总倍率',damageRatio]],
    bonus:['nextSpearPercent',()=> '第三击命中强化下次雷矛。']},
  THU_04:{description:'向指定区域释放两次扇形雷击。',rows:[targets,['扇形角度',r=>r.geometry.angleDegrees+'°']]},
  THU_05:{description:'在选定区域布下雷网，连续打击范围内的敌人三次。',rows:[targets,radius]},
  THU_06:{description:'展开护幕提高移速，减轻前两次直接命中的伤害。',rows:[['移速提升',r=>percent(r.speedPercent)],['首击基础减伤',r=>percent(r.reductionPercent)]]},
  THU_P1:{description:'持续移动强化下次雷技，命中后普攻附雷。',rows:[['所需移动时间',r=>duration(r.upgradeEffects?.movingSeconds??1.5)],['雷技增伤',r=>r.primaryValue+'%']],
    bonus:['speedPercent',v=>'命中提速'+v+'%。']},
  THU_P2:{description:'一次雷技命中多个敌人可获得护盾。',rows:[['所需目标',r=>(r.upgradeEffects?.enemyThreshold??3)+'个'],['护盾/生命上限',r=>r.primaryValue+'%']],
    bonus:['eliteSatisfies',()=> '单独命中首领也能触发。']},
};

export function openingSkillPreview(skill:CombatSkillDef){
  const {description,rows,bonus}=previews[skill.id];
  const unlock=bonus&&skill.ranks.find(r=>r.upgradeEffects?.[bonus[0]]);
  const extra=unlock?unlock.rank+'级'+bonus[1](unlock.upgradeEffects[bonus[0]]):'';
  return {description:description+extra,rows};
}

export const hairDescriptions={dante:'额前中分，银发沿脸侧自然垂落。',curly:'松卷层层叠起，发顶蓬松。',nero:'鬓角收紧，短碎发梢微微翘起。',vergil:'发丝整齐向后梳拢，露出额头。'};
export const topics = [
 {"id":"story","name":"主线与支线","title":"从南渡的足迹开始","caption":"第一章 · 石桥镇","intro":"在南渡码头调查爪痕，弄清兽群为何向石桥镇迁徙。与沿途居民交谈，也会遇到需要单独追查的支线。","facts":[["下一步","在任务日志选中主线，查看当前目标和所在地点。"],["现场行动","走近人物、痕迹或机关，进行交谈、调查或操作。"]]},
 {"id":"treasure","name":"寻宝与探险"},
 {"id":"combat","name":"实时战斗","title":"抓住敌人的收招时机","caption":"实时战斗","intro":"用左摇杆调整站位，右侧普攻和技能出手。敌人亮起攻击预警时，用独立闪避键避开，再找机会反击。","facts":[["瞄准","轻点技能可自动瞄准，按住并拖动可以调整方向。"],["补给","生命或职业资源不足时可用对应药水。回镇后可去旅店补充。"]]},
 {"id":"hunt","name":"狩猎与首领","title":"观察首领的出招","caption":"裂隘铁侯 · 莫德兰","intro":"野外巡猎会遇到游荡怪和精英。主线首领有独立招式和阶段变化，先看清突进方向和连招的收势。","facts":[["巡猎","在开放猎区击败怪物，获得经验并拾取地面掉落。"],["首领","部分主线首胜会给固定装备。靠近地面战利品即可拾取。"]]},
 {"id":"growth","name":"装备与成长","title":"把战利品带回石桥镇","caption":"石桥镇 · 洛恩铁匠铺","intro":"升级后可分配属性点和技能点。拿到新装备时，在背包比较属性，再决定穿戴或继续培养现有武器。","facts":[["强化与宝石","洛恩负责强化装备，琳娜负责宝石镶嵌。"],["调整职业","脱战后可切换职业，也可以重新分配点数。"]]},
 {"id":"dice","name":"奖励与掉落"},
 {"id":"navigation","name":"导航与挂机","title":"找到目标，再决定怎么走","caption":"区域地图","intro":"地图上可以查看目标区域。选中主线并出发，角色会沿实际道路前往目标。想自己探索时，可以随时接管。","facts":[["自动任务","沿所选任务赶路、战斗和拾取，随时可以手动接管。"],["挂机","留在当前场景刷怪并拾取掉落，挂机经验受每日额度限制。"]]},
];

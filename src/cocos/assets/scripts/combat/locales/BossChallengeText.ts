import {registerMessages} from '../../shared/i18n/Localization';
const zh={
 title:'首领挑战',detail:'掉落详情',start:'开始挑战',normal:'普通',hard:'困难',epic:'史诗',hit:'伤害 {n}%',
 plain:'留意蓄力动作，侧闪后反击',pursuit:'生命低于一半时，首领会更频繁地追击',flame:'残血时扑击会接火球，绕到侧面可打断',
 lock:'击败{d}难度的这位首领后解锁',locked:'尚未解锁',bonus:'首次通关另得一件史诗装备',
 rates:'史诗及以上武器 {n}%　·　神器 {p}%',all:'三类宝箱独立判定，同时掉落三箱的概率为 {n}%',
 source:'每次击败并开启武器箱的基础概率，神器已计入史诗及以上',
 box:'宝箱',miss:'未掉落',weaponBox:'武器宝箱',stoneBox:'灵石宝箱',spiritBox:'灵宠宝箱',always:'必掉',
 victory:'挑战胜利',store:'收入背包',bag:'首领宝箱',choose:'选择武器类型',open:'立即开启',openAll:'开启 {n} 箱',return:'返回',
 roll:'掷骰开箱',together:'本次开启 {n} 个宝箱，每箱分别掷骰',single:'获得一件所选类型的武器',result:'查看奖励',
 gem:'获得同一属性的宝石',pet:'获得同一只灵宠的碎片',select:'自选奖励',chooseGem:'选择宝石属性',chooseGear:'选择武器',
 confirm:'确认选择',take:'领取奖励',claimed:'获得奖励',ok:'确定',next:'继续开箱',pending:'待领取',change:'切换战利品',
 failed:'背包已满或保存失败，宝箱已保留',empty:'已全部领取',fragments:'{name}碎片',fixed:'首通附奖',extra:'额外奖励',
};
const en:Record<keyof typeof zh,string>={
 title:'Boss Challenge',detail:'Drop rates',start:'Challenge',normal:'Normal',hard:'Hard',epic:'Epic',hit:'Damage {n}%',
 plain:'Dodge the charge, then counter.',pursuit:'Pursuit intensifies below half health.',flame:'Flank the leap to stop the last-phase fireball.',
 lock:'Defeat this boss on {d} to unlock.',locked:'Locked',bonus:'First win grants bonus Epic gear.',
 rates:'Epic or higher {n}% · Artifact {p}%',all:'Independent rolls. Chance of all three chests {n}%.',
 source:'Base chance per win and weapon chest, including Artifacts in Epic or higher.',
 box:'Chest',miss:'None',weaponBox:'Weapon',stoneBox:'Gem',spiritBox:'Spirit',always:'Guaranteed',
 victory:'Victory',store:'Keep in bag',bag:'Boss chests',choose:'Choose weapon',open:'Open now',openAll:'Open {n}',return:'Back',
 roll:'Open chests',together:'Open {n} chests with independent rolls.',single:'Receive one weapon of the selected type.',result:'View rewards',
 gem:'Receive gems with the same stat.',pet:'Receive fragments of one spirit.',select:'Choose reward',chooseGem:'Choose stat',chooseGear:'Choose a weapon',
 confirm:'Confirm',take:'Claim',claimed:'Rewards',ok:'Done',next:'Continue',pending:'Pending',change:'Switch loot',
 failed:'Storage full or save failed. Chests kept.',empty:'All claimed',fragments:'{name} fragments',fixed:'First win',extra:'Bonus',
};
const message=registerMessages('bossChallenge',zh,en);
export const challengeText=(k:keyof typeof zh,values:Record<string,number|string>={})=>message(k,values,'zh-CN');
export const difficultyText=(n:number)=>challengeText(n===0?'normal':n===1?'hard':'epic');

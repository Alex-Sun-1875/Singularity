import type {Attribute} from '../../progression/common/Progression';
import type {CombatFamily,CombatSlots} from '../../progression/common/CombatLoadouts';
import type {SkillId} from '../../progression/common/SkillChecks';

export const COMBAT_LOADOUTS:Record<CombatFamily,{name:string;weapon:string;activeSlots:CombatSlots;ultimate:string}>={
 WAR:{name:'破军战技',weapon:'W01',activeSlots:['WAR_01','WAR_02','WAR_03','WAR_04'],ultimate:'WAR_05'},
 BOW:{name:'逐风弓术',weapon:'W07',activeSlots:['BOW_01','BOW_02','BOW_07','BOW_06'],ultimate:'BOW_05'},
 FIR:{name:'烈焰秘术',weapon:'W11',activeSlots:['FIR_01','FIR_04','FIR_03','FIR_05'],ultimate:'FIR_02'},
 THU:{name:'雷霆秘术',weapon:'W11',activeSlots:['THU_01','THU_02','THU_06','THU_04'],ultimate:'THU_05'},
};
export const ATTRIBUTES:Attribute[]=['strength','dexterity','intellect','vitality'];
export const SKILL_RANK_COSTS=[0,0,1,2,3,4] as const;
export const MAX_TOTAL_XP=10000000;
export const ACTION_NAMES:Record<SkillId,string>={insight:'察迹',persuasion:'对证',investigation:'寻痕',sleight:'拆械',athletics:'破障'};
export const SKILLS:Record<SkillId,{name:string;ability:string;modifier:number;proficiency:number}>={
 insight:{name:'洞悉',ability:'感知',modifier:1,proficiency:0},
 persuasion:{name:'游说',ability:'魅力',modifier:2,proficiency:2},
 investigation:{name:'调查',ability:'智力',modifier:1,proficiency:2},
 sleight:{name:'巧手',ability:'敏捷',modifier:2,proficiency:2},
 athletics:{name:'运动',ability:'力量',modifier:2,proficiency:0},
};
export const BASIC_KEYS=['slashBasic','shieldBasic','evadeBasic','hunterBasic'];

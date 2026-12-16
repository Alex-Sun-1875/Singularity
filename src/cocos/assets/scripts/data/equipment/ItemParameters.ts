import type {DefenseRatings} from '../combat/CombatBalance';
import type {EquipmentMessageKey} from '../../equipment/locales/zh-CN';

export const GEAR_GRADES=['普通','精良','稀有','史诗','传奇','神器'];
export const JEWELRY_RESISTANCE=[2,3,5,7,9,11];
export const ITEM_AFFINITY:Readonly<Record<string,Partial<Omit<DefenseRatings,'armor'>>>>={
 A03:{fire:5},'DR3-01':{fire:3},'DU1-01':{fire:3},
 J06:{lightning:-3,arcane:8},
};
export const ARTIFACT_POOL=['DG_A01','DG_A03','DG_A04','DG_A05','DG_A02'] as const;
export const NAMED_STORIES:Record<string,EquipmentMessageKey>={
 W06:'story.uncrownedOath',W14:'story.skyRift',L01:'story.stormTestament',L02:'story.astraLetter',
 DG_L01:'story.lastWatch',DG_L02:'story.moonString',DG_L03:'story.longCandle',DG_L04:'story.beforeRain',DG_L05:'story.lateReturn',DG_L06:'story.reverseClock',
 DG_A01:'story.royalDusk',DG_A02:'story.secondDawn',DG_A03:'story.royalStars',DG_A04:'story.royalEmbers',DG_A05:'story.royalThunder',
 LC2_T_L_WAR:'story.daybreak',LC2_T_L_BOW:'story.moonchaser',LC2_T_L_FIR:'story.firstFlame',LC2_T_L_THU:'story.thunderclap',
 LC1_T_L:'story.crownless',SQ_LUCKY_RING:'story.rebelStar',SQ_STAR_BRACERS:'story.starfall',
 SQ_DAWN_NECKLACE:'story.watcherMemory',
};
export const STAGE_STORIES:Record<string,EquipmentMessageKey>={
 '1T':'story.borderOath','1B':'story.duskHunt','2T':'story.mountainOath','2B':'story.bridgeBreak',
 '3T':'story.sunkenBell','3B':'story.riverBreak','4T':'story.sleeplessOath','4B':'story.throneJudgment',
 '5T':'story.cityPact','5B':'story.brokenBanner','6T':'story.wallEmbers','6B':'story.blackCrownOrder',
 '7T':'story.longWatch','7B':'story.winglessDawn','8T':'story.dawnOath','8B':'story.nightEnd',
};

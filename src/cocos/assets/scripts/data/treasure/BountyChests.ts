import {spiritPieces} from '../pets/SpiritBestiary';
import {GUILD_ROWS} from '../tables/Balance';
import type {ChestTier} from './TreasureCatalog';
import {qualityBands} from './ChestRewards';
import {gemSynthesisCap,gemTierForLevel} from '../gems/Gems';
import type {GuildJob} from '../automation/GuildPostings';

export const CHEST_TYPES=['stoneBox','weaponBox','spiritBox'] as const;
export type ChestType=typeof CHEST_TYPES[number];
export const CHEST_GRADES=['commonBox','fineBox','rareBox','epicBox','divineBox'] as const;
export const WEAPON_TYPES=['sword','bow','staff'] as const;
export type WeaponType=typeof WEAPON_TYPES[number];

// The posting's objective, not the enemy at a particular stop, determines its reward.
const categories:Record<GuildJob|'hunt'|'wanted',ChestType>={
 hunt:'spiritBox',wanted:'weaponBox',
 seal:'weaponBox',fang:'spiritBox',gear:'stoneBox',
 whistle:'spiritBox',sentry:'weaponBox',wages:'stoneBox',
 hearth:'stoneBox',lantern:'spiritBox',stamp:'weaponBox',
 bridge:'spiritBox',scale:'weaponBox',mine:'stoneBox',
 ridge:'spiritBox',sling:'stoneBox',badge:'weaponBox',
 rescue:'spiritBox',sails:'stoneBox',howl:'spiritBox',
 bell:'stoneBox',keeper:'spiritBox',pilot:'weaponBox',
 ferry:'spiritBox',reeds:'spiritBox',ticket:'weaponBox',
 kiln:'spiritBox',furnace:'stoneBox',forgery:'weaponBox',
 diver:'spiritBox',courier:'weaponBox',beacon:'spiritBox',
};
export const postingChest=(kind:keyof typeof categories)=>categories[kind];

export function bountyContents(tier:ChestTier,score:number,level:number,chapter:number){
 const row=GUILD_ROWS[tier-1];
 const stoneTier=Math.min(row.stoneCap,gemSynthesisCap(gemTierForLevel(level),chapter));
 const stones=score===20?row.perfect:score>10?row.bonus:row.base;
 const stars=tier;
 const quality=qualityBands(tier).find(b=>score<=b.high)!.quality;
 return {stoneTier,stones,stars,quality,pieces:spiritPieces(score),chooseSpirit:false,chooseStat:score===20,chooseWeapon:score===20};
}

// Fixed order keeps the locked candidate mask stable when equipment is added elsewhere.
export const BOUNTY_WEAPONS={
 普通:{sword:['W01'],bow:['W07'],staff:['W11']},
 精良:{sword:['GUILD_WAR_1'],bow:['GUILD_BOW_1'],staff:['GUILD_FIR_1','GUILD_THU_1']},
 稀有:{sword:['W02','DR3-03'],bow:['W08','W09'],staff:['W13','DR2-03','DU1-04']},
 史诗:{sword:['W05','DR4-03','DE06'],bow:['W10','DU2-04','DE02'],staff:['W12','LC1_T_E_FIR','LC1_T_E_THU']},
 传奇:{sword:['W06','L01','DG_L01'],bow:['L02','DG_L02'],staff:['W14','DG_L03','DG_L04']},
 神器:{sword:['DG_A01','LC2_T_L_WAR'],bow:['DG_A03','LC2_T_L_BOW'],staff:['DG_A04','DG_A05','LC2_T_L_FIR','LC2_T_L_THU']},
};
export const DUPLICATE_MATERIAL={普通:'iron',精良:'iron',稀有:'iron',史诗:'runes',传奇:'runes',神器:'cores'} as const;

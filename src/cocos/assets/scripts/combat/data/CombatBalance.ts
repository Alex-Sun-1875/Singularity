import type {EnemyDamageElement} from './EnemyCombat';

/** Normal-play economy. Content difficulty is authored independently of player gear. */
export const COMBAT_BALANCE={
 skillPowerBase:18,skillPowerPerLevel:1.05,basicPowerPerLevel:.01,
 primaryDamagePerPoint:.0045,
 basicAttackInterval:.5,
 bowTapDamage:18,bowChargedDamage:48,
 combatResourceRegen:4,restResourceRegen:16,
 potionHealthFraction:.3,potionMinimumHealth:30,potionCooldown:8,
 defenseReference:42,playerDefenseReference:30,elementalArmorFraction:.25,
 warriorHpPerVitality:3,hpPerVitality:2.5,fireBaseHealth:26,
 warriorRematchDamageScale:.90,
 critPerDexterity:.0006,bowHitFocus:2,bowChargedFocus:6,bowDamageAdjustment:-9,chargedArrowPoise:8,chargedPoisePerStrength:.003,
 fireRegenPerIntellect:.01,fireRegenBonusCap:1,wardPerIntellect:.0005,wardBonusCap:.04,wardFocus:8,
 penetrationReference:36,maximumPenetration:.65,
 armorPerVitality:.20,resistancePerIntellect:.12,thunderResistancePerIntellect:.065,
 statusReductionCap:.5,
} as const;

// Fire skill contacts refresh movement control. Periodic burn is damage only.
export const FIRE_SLOW={percent:.35,bossPercent:.10,contactSeconds:1.5} as const;

export const PROFESSION_ARMOR={
 WAR:{attribute:'strength',perPoint:.12},
 BOW:{attribute:'dexterity',perPoint:.04},
 FIR:{attribute:'intellect',perPoint:0},
 THU:{attribute:'intellect',perPoint:.265},
} as const;
export const PROFESSION_REMATCH_ARMOR={
 WAR:{attribute:'strength',perPoint:.07},
 BOW:{attribute:'dexterity',perPoint:.055},
 FIR:{attribute:'intellect',perPoint:.06},
 THU:{attribute:'dexterity',perPoint:.29},
} as const;
export const professionRematchDamageMultiplier=(family:string|undefined)=>family==='WAR'?COMBAT_BALANCE.warriorRematchDamageScale:1;

export type AttackRange=readonly [min:number,max:number];
export const attackRangeText=([min,max]:AttackRange)=>min===max?String(min):min+'–'+max;
export const damageRangeText=([min,max]:AttackRange)=>attackRangeText([Math.round(min),Math.round(max)]);
export const meanAttack=([min,max]:AttackRange)=>(min+max)/2;
export function attackRoll([min,max]:AttackRange,word:number){return min+Math.floor(word/4294967296*(max-min+1));}
export const primaryAttack=(value:number)=>Math.floor(Math.max(0,value-10)/5);

export type DefenseRatings=Record<Exclude<EnemyDamageElement,'physical'>,number>&{armor:number};
export const ELEMENTS=['fire','lightning','arcane'] as const;
/** Combat return of a displayed attribute above the starting ten. Raw points remain visible and refundable. */
export function attributeBenefit(value:number):number {
 const n=Math.max(0,value-10);return Math.min(n,80)+.5*Math.min(120,Math.max(0,n-80))+.25*Math.max(0,n-200);
}
export const offensiveAttributeMultiplier=(value:number)=>1+COMBAT_BALANCE.primaryDamagePerPoint*attributeBenefit(value);
export const typeForCombatFamily=(family:string):EnemyDamageElement=>family==='FIR'?'fire':family==='THU'?'lightning':'physical';

export function defenseRating(defense:DefenseRatings,element:EnemyDamageElement):number{
 return element==='physical'?defense.armor:Math.max(0,defense[element]+defense.armor*COMBAT_BALANCE.elementalArmorFraction);
}
export function defensePenetration(strength:number):number{
 const rating=Math.max(0,strength);
 return COMBAT_BALANCE.maximumPenetration*rating/(rating+COMBAT_BALANCE.penetrationReference);
}

/** Penetration discounts the matching rating. Duration-based effects and guard
 * multiply the remaining damage independently of equipment. */
export function damageTakenMultiplier(rating:number,penetration=0,status=0,ward=0,reference:number=COMBAT_BALANCE.defenseReference):number{
 const effective=Math.max(0,rating)*(1-penetration);
 const protection=Math.max(-.25,Math.min(COMBAT_BALANCE.statusReductionCap,status));
 return reference/(reference+effective)*(1-protection)*(1-Math.max(0,Math.min(.5,ward)));
}

export const playerDamageTakenMultiplier=(rating:number,status=0,ward=0)=>damageTakenMultiplier(rating,0,status,ward,COMBAT_BALANCE.playerDefenseReference);
const roundDamage=(damage:number,multiplier:number,unitsPerPoint:1|10=1)=>damage>0?Math.max(1,Math.round(damage*multiplier*unitsPerPoint)/unitsPerPoint):0;

export function resolveDamage(damage:number,rating:number,penetration=0,status=0,ward=0):number{
 return roundDamage(damage,damageTakenMultiplier(rating,penetration,status,ward));
}

export function resolvePlayerDamage(damage:number,rating:number,status=0,ward=0,unitsPerPoint:1|10=1):number{
 return roundDamage(damage,playerDamageTakenMultiplier(rating,status,ward),unitsPerPoint);
}

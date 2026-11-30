/** Native weapon strength has useful early gains and a bounded late-game curve.
 * All weapon descriptions and combat paths use the same diminishing return.
 */
export function weaponPowerMultiplier(power:number):number {
 const strength=Number.isFinite(power)?Math.max(0,power):0;
 return 1+strength/(100+strength/3);
}
export const weaponPowerBonusPercent=(power:number)=>(weaponPowerMultiplier(power)-1)*100;

export type WeaponDamagePassive='steady-strike'|'recovery-strike';
export type WeaponGrowthPoint=readonly [level:number,power:number,attribute:number];
export type WeaponGrowth=readonly [WeaponGrowthPoint,...WeaponGrowthPoint[]];

/** Strength of the fixed records imported from the historical catalog. */
export const LEGACY_WEAPON_STRENGTH:Readonly<Partial<Record<string,number>>>={
 W01:0,W02:30,W03:30,W04:30,W05:69,W06:74,W07:0,W08:18,
 W09:30,W10:50,W11:0,W12:50,W13:30,W14:74,
 'DR2-03':30,'DR3-03':30,'DR4-03':33,'DU1-04':30,'DU2-04':33,
 DE02:33,DE05:33,DE06:33,L01:35,L02:35,
};

export const WEAPON_DAMAGE_BONUS:Readonly<Record<WeaponDamagePassive,number>>={
 'steady-strike':.04,'recovery-strike':.08,
};

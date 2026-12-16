/** Only bows occupy the off hand. Use the same profile for every reward source. */
export const STYLE_WEAPONS={
 WAR:{kind:'sword',weaponFamily:'单手剑',twoHanded:false},
 BOW:{kind:'bow',weaponFamily:'双手弓',twoHanded:true},
 FIR:{kind:'staff',weaponFamily:'单手火杖',twoHanded:false},
 THU:{kind:'staff',weaponFamily:'单手雷杖',twoHanded:false},
} as const;

/** Native weapon strength has useful early gains and a bounded late-game curve.
 * All weapon descriptions and combat paths use the same diminishing return.
 */
export function weaponPowerMultiplier(power:number):number {
 const strength=Number.isFinite(power)?Math.max(0,power):0;
 return 1+strength/(100+strength/3);
}
export const weaponPowerBonusPercent=(power:number)=>(weaponPowerMultiplier(power)-1)*100;

type WeaponTier=readonly [number,number];
const WEAPON_ATTACK_ANCHORS:ReadonlyArray<readonly [number,readonly WeaponTier[]]>=[
 [1,[[5,8],[6,9],[7,10],[8,12],[9,13],[10,14]]],
 [6,[[8,12],[9,13],[10,14],[11,16],[12,18],[14,20]]],
 [10,[[10,15],[11,16],[12,18],[14,20],[15,22],[17,25]]],
 [16,[[14,20],[15,22],[17,24],[19,26],[21,30],[24,33]]],
 [20,[[16,23],[18,24],[19,27],[21,30],[24,34],[28,38]]],
 [80,[[52,71],[54,72],[55,75],[57,78],[60,82],[64,86]]],
];
const ATTACK_GRADES=['普通','精良','稀有','史诗','传奇','神器'];
export function weaponAttackAt(level:number,quality:string):WeaponTier{
 const grade=Math.max(0,ATTACK_GRADES.indexOf(quality)),l=Math.max(1,Math.min(80,level));
 for(let i=1;i<WEAPON_ATTACK_ANCHORS.length;i++){
  const [high,to]=WEAPON_ATTACK_ANCHORS[i];
  if(l>high)continue;
  const [low,from]=WEAPON_ATTACK_ANCHORS[i-1],t=(l-low)/(high-low);
  return [Math.round(from[grade][0]+(to[grade][0]-from[grade][0])*t),Math.round(from[grade][1]+(to[grade][1]-from[grade][1])*t)];
 }
 return WEAPON_ATTACK_ANCHORS[WEAPON_ATTACK_ANCHORS.length-1][1][grade];
}

export type WeaponDamagePassive='steady-strike'|'recovery-strike';
export type WeaponGrowthPoint=readonly [level:number,power:number,attribute:number];
export type WeaponGrowth=readonly [WeaponGrowthPoint,...WeaponGrowthPoint[]];

/** Shared level, strength and primary attribute curve for artifact weapons. */
export const ARTIFACT_WEAPON_GROWTH:WeaponGrowth=[
 [1,19,2],[6,46,3],[10,55,4],[16,74,5],[20,85,6],[30,125,7],
 [40,169,9],[50,225,10],[60,298,12],[70,388,13],[80,500,15],
];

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

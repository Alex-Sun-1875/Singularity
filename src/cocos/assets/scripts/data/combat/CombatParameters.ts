import {COMBAT_BALANCE} from './CombatBalance';

export const ENEMY_ARCHER_START_RANGE=14;
export const ENEMY_ARCHER_SHOT_RANGE=18;
export const DISENGAGEMENT_SECONDS={cleared:1,retreat:5} as const;
export const BASIC_ATTACK={
 sword:{rangeMetres:1.85,angleDegrees:110,baseDamage:24},
 bow:{rangeMetres:7.3,angleDegrees:0,baseDamage:COMBAT_BALANCE.bowTapDamage},
 staff:{rangeMetres:5.9,angleDegrees:0,baseDamage:16},
} as const;
export const LOOT_PICKUP_RADIUS=1.35;
export const CORPSE_SECONDS=30;
export const ACCURACY_RULES={baseAccuracy:100,perFocusCapacity:.25,baseEvasion:5,perDexterity:.08,bowPerDexterity:.16,bowRematchPerDexterity:.22,bowProjectileEvasion:13,maxEvasion:25,minHitChance:.6,maxHitChance:1} as const;
export const ENEMY_EVASION={raider:3,shield:1,archer:8,captain:5} as const;
export const RESOURCE_RULES={base:100,perAttribute:1,combatRegen:COMBAT_BALANCE.combatResourceRegen,restRegen:COMBAT_BALANCE.restResourceRegen,potionFraction:.45,potionCooldown:COMBAT_BALANCE.potionCooldown} as const;
export const PROFILES={
 WAR:{kind:'stamina',name:'体力',attribute:'strength',potion:'体力药水',stock:'staminaPotions',icon:'potion-stamina',feedback:'resource.stamina'},
 BOW:{kind:'focus',name:'专注',attribute:'dexterity',potion:'专注药水',stock:'focusPotions',icon:'potion-focus',feedback:'resource.focus'},
 FIR:{kind:'mana',name:'法力',attribute:'intellect',potion:'法力药水',stock:'manaPotions',icon:'potion-mana',feedback:'resource.mana'},
 THU:{kind:'mana',name:'法力',attribute:'intellect',potion:'法力药水',stock:'manaPotions',icon:'potion-mana',feedback:'resource.mana'},
} as const;
export const ACTOR_BEATS=new Set(['WAR_01','WAR_02','WAR_04','WAR_05','BOW_03','BOW_05','THU_04','THU_05']);
export const BOSS_LEVEL_WINDOW=5,BOSS_NOTICE_SECONDS=10;
export const BOSS_LOOT_NOTICE_SECONDS=12,BOSS_NOTICE_GAP_SECONDS=3;
export const BOSS_NOTICE_RANGE=48;
export const FALCON_TURN_SECONDS=.18;
export const FALCON_RETURN_SPEED=16;
export const GUARD_CONTACT_SECONDS=.06;
export const GUARD_BRACE_SECONDS=.20;
export const MELEE_COMBO=[
 {stage:1,duration:.38,release:.12,active:.10,clip:'attack_sword',reverse:false,strength:1,damageMultiplier:.85},
 {stage:2,duration:.38,release:.12,active:.10,clip:'attack_sword_2',reverse:true,strength:1.3,damageMultiplier:.95},
 {stage:3,duration:.56,release:.22,active:.10,clip:'attack_sword_3',reverse:false,strength:1.9,damageMultiplier:1.2},
] as const;
export const MELEE_CHAIN_GAP=.45,MELEE_INPUT_BUFFER=.12;
export const WHIRLWIND={windup:.18,segmentSeconds:.48,spinSeconds:.96,finishSeconds:.36,recoverySeconds:.36,baseRadius:2.15,fractions:[.28,.28,.44] as readonly number[]};

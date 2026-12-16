import type {EnemyAttackDef,EnemyCombatProfile} from './EnemyCombat';

export function createBeastCombatProfile(id:string,name:string,attacks:EnemyAttackDef[],speed:number,extra:Partial<EnemyCombatProfile>={}):EnemyCombatProfile{
 return {
  id,name,route:'profile',body:'beast',
  movement:{speed,turnRate:3.2,preferredRange:1.3,awarenessRange:14,damagedAwarenessRange:30},
  attackSlotCost:1,cycle:attacks.map(attack=>attack.id),attacks:Object.fromEntries(attacks.map(attack=>[attack.id,attack])),
  policy:{playerForcedDisplacement:0,hitReactionMovesEnemy:false,teleport:false,spawnReinforcements:false,idleBetweenMoves:.25,offscreenTellSeconds:1},
  source:{
   catalog:'docs/design/monster-ecology-v1.md',
   catalogSha256:'d0bb11f8a541bc7c31463922f768330bffc4fbd1f5dffd7482dc83ee62b996ef',
   description:'User-requested organic monsters and an optional monster boss; existing authored geometry, movement, attack-slot and reward primitives.',
   adapterTuning:['Six actually drawn poses in four directions. Windup/active/recovery select their own authored poses.','Fixed instance levels; wildlife never spawns in safe settlements or the protected ancient-beast observation sites.'],
  },
  ...extra,
 };
}

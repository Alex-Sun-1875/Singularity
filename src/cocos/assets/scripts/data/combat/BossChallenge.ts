import type {EnemyCombatProfile} from './EnemyCombat';
import {HRAG_MOVES} from '../chapters/chapter-01/bosses/hrag/Hrag';
import {MAIN_STORY_BOSSES} from '../chapters/MainStoryBosses';

// Profiles are also used by cast restoration and presentation. Do not edit
// the normal profile in place or slip a new attack into the five-move kit.
const epicProfiles=new WeakMap<EnemyCombatProfile,EnemyCombatProfile>();
export function epicHrag(p:EnemyCombatProfile):EnemyCombatProfile{
 if(p.id!==MAIN_STORY_BOSSES.hrag.id)return p;
 const cached=epicProfiles.get(p);if(cached)return cached;
 const leap=p.attacks[HRAG_MOVES.hunt],shot=p.attacks[HRAG_MOVES.fireball].steps[0];
 const follow={...shot,id:'pounce-fireball',windup:.65,lock:.32,bossImpactMultiplier:.32,bossEndsChain:true as const,
  bossFollowUp:{minRange:2.6,maxRange:14,maxAngleDegrees:43,minPhase:2 as const,otherwise:'skip' as const}};
 const challenge={...p,attacks:{...p.attacks,[leap.id]:{...leap,steps:[leap.steps[0],follow,...leap.steps.slice(1)]}}};
 epicProfiles.set(p,challenge);return challenge;
}
export const CHALLENGE_PURSUIT={distance:3.35,retreatSpeed:.45,extraSpeed:.8} as const;

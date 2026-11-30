import type {EnemyCombatProfile} from './EnemyCombat';

export function applyEarlyChapterProfiles(profiles:Record<string,EnemyCombatProfile>){
 // Complete first-chapter templates use the same authoritative tell geometry
 // as later enemies. Actors without a content template retain the legacy path.
 for(const id of ['R1-1','R1-2','R1-3']){
  profiles[id].route='profile';
  profiles[id].source.adapterTuning.push('Use the existing authored normal-enemy profile, including anticipation, direction lock and geometry. The tutorial move stays interruptible; HP, damage, XP and loot are unchanged.');
 }
}

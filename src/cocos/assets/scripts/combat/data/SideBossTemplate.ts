import type {EnemyCombatProfile,EnemyAttackDef} from './EnemyCombat';
import {SIDE_BOSSES} from '../../chapters/chapter-02/data/SideBosses';

const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
export function createSideBossProfile(id:string,template:EnemyCombatProfile):EnemyCombatProfile{
 const profile=copy(template),boss=SIDE_BOSSES.find(b=>b.bossId===id)!;
 profile.id=id;profile.name=boss.name;profile.route='profile';profile.attackSlotCost=2;
 profile.recoveryDamageMultiplier=1.25;profile.staggerDamageMultiplier=1.35;
 profile.source.adapterTuning.push('Independent optional-boss tactics: 25% recovery and 35% stagger openings; HP, damage scaling, first-victory and rematch loot stay on their existing owners.');
 return profile;
}

export function copySideBossCharge(template:EnemyAttackDef,id:string,label:string,distance:number):EnemyAttackDef{
 const move=copy(template);move.id=id;move.label=label;
 move.minRange=3.5;move.interruptible=false;
 move.steps[0].selfMove={mode:'charge',distance,duration:.65,collisionStops:true,collisionStaggerSeconds:1.8};
 return move;
}

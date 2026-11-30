import type {EnemyAttackStep,EnemyCombatProfile} from './EnemyCombat';

function isCloseStrike(step:EnemyAttackStep){
 return step.baseDamage>0&&!step.projectile&&!step.selfMove&&!step.zone&&step.geometry.every(g=>
  g.origin==='caster'&&(g.kind==='fan'||g.kind==='circle'||g.kind==='rectangle'));
}

export function tuneOrdinaryEnemyAttacks(profiles:Record<string,EnemyCombatProfile>){
 for(const profile of Object.values(profiles)){
  if(profile.route!=='profile'||profile.bossEncounter||profile.bossTactics||profile.attackSlotCost!==1||profile.id.endsWith('_ALPHA'))continue;
  profile.policy.idleBetweenMoves=(profile.body==='beast'||profile.id.startsWith('MACHINE_')) ? .15 : .3;
  if(!profile.movement.stationary&&profile.movement.preferredRange<=3){
   profile.movement.speed=Math.min(4,profile.movement.speed+.35);
   profile.movement.turnRate=Math.max(3.5,profile.movement.turnRate);
  }
  for(const attack of Object.values(profile.attacks)){
   if(attack.requiresLivingAllies||attack.steps.some(step=>!!step.zone))continue;
   const opening=attack.steps[0];
   if(isCloseStrike(opening))attack.maxRange+=.65;
   if(opening.selfMove?.mode==='charge')attack.maxRange+=.9;
   attack.recovery=Math.max(.5,attack.recovery*.85);
   for(const step of attack.steps){
    step.windup=Math.min(step.windup,Math.max(.5,step.windup*.9));
    step.lock=Math.min(step.lock,Math.max(.18,step.lock*.85));
    if(isCloseStrike(step)){
     if(!profile.movement.stationary)step.advanceDuringWindup=true;
     for(const g of step.geometry){
      if(g.radiusMetres!==undefined)g.radiusMetres+=.65;
      if(g.lengthMetres!==undefined)g.lengthMetres+=.65;
      if(g.widthMetres!==undefined)g.widthMetres+=.3;
     }
    }
    if(step.selfMove?.mode==='charge')step.selfMove.distance+=.9;
    if(step.projectile){
     step.projectile.previousSpeed=step.projectile.speed;
     step.projectile.speed*=1.375;
     for(const g of step.geometry)if(g.kind==='line'&&g.origin==='caster'){
      g.lengthMetres=step.projectile.range;
     }
    }
   }
  }
 }
}

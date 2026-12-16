import type {EnemyState,GameSession} from '../../../../../core/GameSession';
import {enemyActiveGeometry} from '../../../../../combat/common/EnemyCombat';
import type {EnemyAttackStep} from '../../../../../data/combat/EnemyCombat';
import {dist,local,type BossVisualContext,type BossVisuals} from '../../../../../combat/runtime/BossVisuals';
import {SIDE_BOSS_ORDERS} from '../../../../../data/chapters/chapter-02/SideBosses';

export class ChainwellEffects implements BossVisuals {
 constructor(private readonly context:BossVisualContext){}

 update(game:GameSession){
  const {state}=game;
  const lock=state.enemyHazards?.find(hazard=>hazard.profileId===SIDE_BOSS_ORDERS&&
   hazard.anchorKind==='chainLock'&&hazard.hp>0&&hazard.remaining>0);
  if(!lock)return;
  const owner=state.enemies.find(enemy=>enemy.id===lock.ownerId&&enemy.hp>0&&!enemy.bossReturning);
  if(!owner||owner.combat?.castId!==lock.castId||dist(owner,lock)<.7)return;
  const {ground,height,visible}=this.context;
  const aim=Math.atan2(lock.x-owner.x,lock.z-owner.z);
  const base=local(owner,aim,0,.53),span=dist(base,lock);
  const baseHeight=height(base)+.36,lockHeight=height(lock)+.55;
  ground.grid('ironLinks',6,2,.92,false,(u,v,point)=>{
   const p=local(base,aim,(v-.5)*.25,u*span);
   point.set(p.x,baseHeight+(lockHeight-baseHeight)*u-.12*Math.sin(Math.PI*u),p.z);
  },undefined,p=>visible(base,p));
 }

 active(enemy:EnemyState,step:EnemyAttackStep,progress:number){
  const cast=enemy.combat;
  if(cast?.moveId==='command-chain'&&step.id==='recall'){
   const {ground,visible}=this.context;
   for(const shape of cast.geometry){
    const wave=enemyActiveGeometry(shape,step,cast.stepElapsed);
    if(wave.kind!=='ring')continue;
    const base=local(enemy,wave.angle,0,.53);
    ground.chainTether(base,wave,progress,p=>visible(base,p));
   }
  }
  return false;
 }
}

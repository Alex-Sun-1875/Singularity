import type {Camera,Vec3} from 'cc';
import type {GameEvent,Point} from '../../core/Contracts';
import type {EnemyState,GameSession,ProjectileState} from '../../core/GameSession';
import type {EnemyResolvedGeometry} from '../common/EnemyCombat';
import type {EnemyAttackStep} from '../../data/combat/EnemyCombat';
import type {BossGroundEffects} from './BossGroundEffects';
import type {SkillVfxHost} from './NativeSkillVfx';

export interface BossVisualContext {
 ground:BossGroundEffects;
 host:SkillVfxHost;
 camera?:Camera;
 paintedPoint?(enemyId:string,name:string):Vec3|undefined;
 height(p:Point):number;
 visible(a:Point,b:Point,fromGround?:number,toGround?:number):boolean;
 groundVisibility(origin:EnemyResolvedGeometry): (point:Point,floor:number)=>boolean;
 now():number;
 reducedMotion():boolean;
}

export interface BossVisuals {
 /** Return true to replace the shared effect for this event. */
 active?(enemy:EnemyState,step:EnemyAttackStep,progress:number):boolean;
 release?(enemy:EnemyState,step:EnemyAttackStep,event:GameEvent,geometry:EnemyResolvedGeometry|undefined,from:Point,angle:number):boolean;
 update?(game:GameSession):void;
 healed?(enemy:EnemyState):void;
 arrowIntercept?(enemy:EnemyState,p:ProjectileState):{blade:Vec3;distance:number}|undefined;
 readonly projectileTrailMetres?:number;
 projectile?(p:ProjectileState,length:number,path:readonly Point[]):boolean;
 clear?():void;
}

export type CreateBossVisuals=(context:BossVisualContext)=>Readonly<Record<string,BossVisuals>>;

export const local=(p:Point,a:number,side:number,f:number):Point=>({x:p.x+Math.cos(a)*side+Math.sin(a)*f,z:p.z-Math.sin(a)*side+Math.cos(a)*f});
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

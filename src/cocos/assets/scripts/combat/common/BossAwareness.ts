import {BOSS_NOTICE_RANGE} from '../../data/combat/CombatParameters';
export {BOSS_NOTICE_RANGE};
import type {EnemyState,GameSession} from '../../core/GameSession';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../../data/campaign/Campaign';
import {enemyProfile} from './EnemyCombat';
import {trainingText} from '../../debug/locales';
import {HUNT_VARIANTS} from '../../data/world/MonsterEcology';
import {sideBossText} from '../../chapters/chapter-02/locales/SideBossText';
import {SIDE_BOSS_ORDERS} from '../../data/chapters/chapter-02/SideBosses';
import {mainStoryBoss} from '../../data/chapters/MainStoryBosses';

export type BossKind='boss'|'elite';
export function bossKind(enemy:Pick<EnemyState,'bossId'|'templateId'|'kind'>):BossKind|null {
 const id=enemy.bossId??enemy.templateId??'';
 if(mainStoryBoss(enemy.bossId))return 'boss';
 return enemy.bossId||enemy.kind==='captain'||id.startsWith('ELITE_')||HUNT_VARIANTS.some(v=>v.id===id&&v.elite)?'elite':null;
}
// All world labels resolve the same authored identity, including training targets.
export const enemyDisplayName=(enemy:EnemyState)=>enemy.bossId===SIDE_BOSS_ORDERS?sideBossText('orders.warrior'):enemy.trainingDummy?trainingText('target'):enemy.trainingEnemy?trainingText('monster.'+enemy.kind):CAMPAIGN_ENEMY_TEMPLATES[enemy.bossId??enemy.templateId??enemy.contentId??'']?.name??enemyProfile(enemy)?.name??(bossKind(enemy)==='elite'?'精英守卫':enemy.kind==='captain'?'灰披队长':'游荡敌人');
export const bossName=enemyDisplayName;
/** A presentation-only radar contact. Never wakes enemies or reveals terrain. */
export function nearestBoss(game:GameSession,range=BOSS_NOTICE_RANGE):EnemyState|undefined {
 const s=game.state;if(s.status==='dead'||s.player.hp<=0)return;
 let nearest:EnemyState|undefined,best=Infinity;
 for(const enemy of s.enemies){const kind=bossKind(enemy);if(enemy.hp<=0||!kind)continue;const distance=Math.hypot(enemy.x-s.player.x,enemy.z-s.player.z);if(distance>range)continue;
  const score=distance+(kind==='elite'?range+1:0);if(score<best){nearest=enemy;best=score;}
 }
 return nearest;
}

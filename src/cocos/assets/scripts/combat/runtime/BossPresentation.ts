import type {BossEntry} from '../common/BossDirectory';
import {bossClock} from '../common/BossDirectory';
import type {FeedbackRole} from '../../shared/ui/FeedbackPalette';
import {bossText as tr} from '../locales/bosses';
import {sideBossById} from '../../chapters/chapter-02/data/SideBosses';
import {bossRewardKind} from '../../equipment/common/BossLoot';
import {encounterText} from '../../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {BOSS_PORTRAITS} from '../../chapters/data/BossAssets';

const portraits:Record<string,string>={BOSS_R1:'captain',ELITE_05:'golem',BEAST_THORN_ALPHA:'alpha',BEAST_ASH_ALPHA:'alpha'};
export function bossPortrait(row:BossEntry){
 const id=row.spawn.bossId??row.spawn.templateId??'';
 return BOSS_PORTRAITS[id]??'ui/boss-awareness/'+(sideBossById(id)?.portrait??portraits[id]??'boss-entry');
}
export function bossStatus(row:BossEntry):{primary:string;secondary:string;role:FeedbackRole}{
 const reward=bossRewardKind(row.spawn),kind=reward==='fixed'||reward==='random'?encounterText('boss.kindMain'):sideBossById(row.spawn.bossId??'')?encounterText('boss.kindSide'):tr(row.spawn.respawnSeconds?'wild':row.kind==='elite'?'elite':'boss');
 if(row.state==='cooldown')return {primary:bossClock(row.remaining),secondary:tr(row.spawn.respawnSeconds?'wildAfter':'after'),role:'text.secondary'};
 return {primary:tr(row.state==='alive'?'alive':row.state==='ready'?'ready':row.state==='waiting'?'waiting':'explore'),secondary:kind,role:row.state==='ready'||row.state==='alive'?'state.success':'text.secondary'};
}

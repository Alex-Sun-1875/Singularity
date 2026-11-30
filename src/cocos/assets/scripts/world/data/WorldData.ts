import {installEconomyRewards} from '../../economy/common/EconomyRewards';
import {installEarlyChapterContent} from '../../campaign/data/EarlyChapterContent';
import {installCampaignExperience} from '../../progression/data/CampaignExperience';
import type { AreaDef, Point } from '../../core/Contracts';
import {installJourney} from '../../journey/data/ChapterJourney';
import {installCampaign} from './CampaignWorld';
import {CAMPAIGN_EVENTS} from '../../campaign/data/CampaignEvents';
import {CAMPAIGN_ENEMY_TEMPLATES} from '../../campaign/data/Campaign';
import {FIELD_DISCOVERIES} from '../../campaign/data/FieldQuests';
import {worldText} from '../locales';
import {installCampaignScenes} from '../../cinematics/data/CampaignScenes';
import {installMonsterEcology} from './MonsterEcology';
import {installGrowingSources,GROWING_SCENES} from '../../equipment/data/GrowingEquipment';
import {installCampaignCombat} from '../../campaign/data/CampaignBattles';
import {installSideBosses,placeSideBossRematches} from '../../chapters/chapter-02/data/SideBosses';
import {installPetJourneys} from '../../pets/data/PetJourneys';
import {installTreasure} from '../../treasure/data/TreasureCatalog';
import {installHighlandErrands} from '../../chapters/chapter-02/common/HighlandErrands';

// Local coordinates are metres: +X east and +Z north. Atlas coordinates are
// composition references only; each scene has its own continuous walking space.
import {BORDER_AREAS,R1_ROADS} from '../../chapters/chapter-01/data/Areas';
import {installHragEncounter} from '../../chapters/chapter-01/bosses/hrag/data/Hrag';
import {BELL_VAULT_AREAS} from '../../chapters/chapter-03/data/Areas';
import {p} from './AreaDefinitions';
export {R1_ROADS} from '../../chapters/chapter-01/data/Areas';

export const AREAS:Record<string,AreaDef>={...BORDER_AREAS,...BELL_VAULT_AREAS};

type Side = 'north'|'east'|'south'|'west';
function sideToward(from: AreaDef, to: AreaDef): Side {
  const dx = to.atlas.x - from.atlas.x, dz = to.atlas.z - from.atlas.z;
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : (dz > 0 ? 'north' : 'south');
}
function borderPoint(area: AreaDef, side: Side, along: number, inset: number): Point {
  return side === 'east' ? p(area.width/2-inset,along) : side === 'west' ? p(-area.width/2+inset,along)
    : side === 'north' ? p(along,area.depth/2-inset) : p(along,-area.depth/2+inset);
}

// Road gates are at actual scene borders. Distinct ports on the same side leave
// broad, visible approach space; loading places the walker behind the matching
// reciprocal gate rather than at an unrelated scene centre.
const roadPorts = new Map<string,{ at: Point; entry: Point }>();
for (const current of Object.values(AREAS).filter(a => /^S\d\d$/.test(a.id))) {
  for (const side of ['north','east','south','west'] as Side[]) {
    const neighbors = R1_ROADS.flatMap(([a,b]) => a === current.id ? [b] : b === current.id ? [a] : []).filter(id => sideToward(current,AREAS[id]) === side)
      .sort((a,b) => (side === 'north' || side === 'south') ? AREAS[a].atlas.x-AREAS[b].atlas.x : AREAS[a].atlas.z-AREAS[b].atlas.z);
    neighbors.forEach((id,i) => {
      const length = side === 'north' || side === 'south' ? current.width : current.depth;
      const along = neighbors.length === 1 ? 0 : (i-(neighbors.length-1)/2)*Math.min(20,length/(neighbors.length+2));
      roadPorts.set(`${current.id}:${id}`, { at:borderPoint(current,side,along,2),entry:borderPoint(current,side,along,6) });
    });
  }
}
for (const [a,b] of R1_ROADS) {
  const ap = roadPorts.get(`${a}:${b}`)!, bp = roadPorts.get(`${b}:${a}`)!;
  AREAS[a].exits.push({ id:`road-${a}-${b}`,to:b,label:`前往${AREAS[b].name}`, ...ap.at, entry:bp.entry });
  AREAS[b].exits.push({ id:`road-${b}-${a}`,to:a,label:`返回${AREAS[a].name}`, ...bp.at, entry:ap.entry });
}

function passage(a: string, b: string, aPoint: Point, bPoint: Point, id: string, aLabel: string, bLabel: string, flag?: string): void {
  const landing = (definition: AreaDef, gate: Point): Point => {
    const target = definition.spawn, length = Math.hypot(target.x-gate.x,target.z-gate.z);
    return length < 3.5 ? {...target} : p(gate.x+(target.x-gate.x)/length*3.5,gate.z+(target.z-gate.z)/length*3.5);
  };
  AREAS[a].exits.push({ id:`${id}-${a}`,to:b,...aPoint,label:aLabel,entry:landing(AREAS[b],bPoint),...(flag ? {unlock:flag} : {}) });
  AREAS[b].exits.push({ id:`${id}-${b}`,to:a,...bPoint,label:bLabel,entry:landing(AREAS[a],aPoint),...(flag ? {requires:flag} : {}) });
}

// Actual doors in the town exterior; interior passages preserve the T1–T6
// walking graph, while every district also has its own visible street door.
for (const [n,door] of [[1,p(-35,-20)],[2,p(35,20)],[3,p(-35,20)],[4,p(35,-20)],[5,p(0,44)],[6,p(0,-44)]] as [number,Point][]) {
  const insideDoor = n === 6 ? p(22.4,0) : p(0,-AREAS[`S01-T${n}`].depth/2+1.6);
  passage('S01',`S01-T${n}`,door,insideDoor,`door-town-${n}`,`进入${AREAS[`S01-T${n}`].name}`,'回到石桥镇街面');
}
passage('S01-T1','S01-T2',p(16.4,0),p(-15.4,0),'town-lane-12','沿后巷去行会','沿后巷回旅店');
passage('S01-T2','S01-T6',p(0,13.4),p(0,-18.4),'town-lane-26','步行前往广场','回行会办事处');
passage('S01-T6','S01-T3',p(-22.4,0),p(18.4,0),'town-lane-63','穿过广场去铁匠街','沿石路回广场');
passage('S01-T3','S01-T4',p(0,14.4),p(0,16.4),'town-lane-34','沿坡街去仓院','沿坡街回工坊');
passage('S01-T4','S01-T1',p(20.4,0),p(-16.4,0),'town-lane-41','沿渡口街去旅店','回渡口街仓院');
passage('S01-T5','S01-T2',p(-14.4,0),p(15.4,0),'town-lane-52','沿值房侧道去行会','沿侧道去拘留所');
passage('S01-T5','S01-T6',p(0,13.4),p(0,18.4),'town-lane-56','由正门去广场','走向拘留所值房');

passage('S07','U1-01',p(-15,32),p(0,-54),'E01','拉开普通插销，走下磨坊地窖','沿干阶回废磨坊村','e01_open');
passage('S13','U1-03',p(-14,32),p(0,54),'E02','从上方放下固定梯，进入采掘廊','攀梯回旧石场','e02_open');
passage('U1-02','S17',p(16,30),p(15,30),'E03','从内侧解开石门，走向峭壁洞窟','通过已解开的石门回声洞','e03_open');
passage('S15','U2-01',p(-15,30),p(0,-50),'E04','沿稳定干阶进入西北前厅','沿干阶回古渠泵院');
passage('U1-01','U1-02',p(-66,0),p(62,0),'u1-corridor-0102','沿岩廊去回声洞','沿岩廊回地下货栈');
passage('U1-01','U1-03',p(66,0),p(-70,0),'u1-corridor-0103','进入分段支护的采掘廊','沿装卸道回地下货栈');
passage('U1-01','U1-04',p(0,56),p(0,-62),'u1-corridor-0104','顺着面包气味去工匠旧居','沿公共通道回地下货栈');
passage('U1-02','U1-04',p(0,56),p(-70,0),'u1-corridor-0204','沿干坡去工匠旧居','从居所侧门去回声洞');
passage('U1-04','U1-05',p(70,0),p(-72,0),'u1-corridor-0405','穿过工作带去囚工监区','沿检修通道回工匠旧居');

installCampaign(AREAS);
installHragEncounter(AREAS);
installMonsterEcology(AREAS);
installCampaignCombat(AREAS);
installSideBosses(AREAS);
installGrowingSources(AREAS);
placeSideBossRematches(AREAS);
installJourney(AREAS);
installCampaignScenes(AREAS);
installEarlyChapterContent(AREAS);
installPetJourneys(AREAS);
installTreasure(AREAS);
installHighlandErrands(AREAS);
// Prerequisites name their real source and location rather than internal flag IDs.
for(const event of Object.values(CAMPAIGN_EVENTS))for(const flag of [...event.requires??[],...event.requiresAny??[]]){
 if(event.prerequisiteHints?.[flag])continue;
 const source=Object.values(CAMPAIGN_EVENTS).find(e=>e.sets?.includes(flag)||e.choices?.some(c=>c.sets.includes(flag)));
 const legacy:Record<string,string>={workers_released:'release_workers',gate_raised:'captain_gate'};
 const clue=Object.values(AREAS).flatMap(area=>area.objects.filter(o=>o.evidence===flag||legacy[flag]&&o.action===legacy[flag]).map(object=>({area,object})))[0];
 const area=source?AREAS[source.area]:clue?.area,label=source?.label??clue?.object.label;
 const boss=flag.startsWith('boss_defeated:')?flag.slice(14):'',arena=boss?Object.values(AREAS).find(a=>a.enemies.some(e=>e.bossId===boss)):undefined;
 const discovery=FIELD_DISCOVERIES.find(d=>d.flag===flag),scene=GROWING_SCENES.find(s=>s.flag===flag);
 const hint=area&&label?worldText('interaction.prerequisite',{area:area.name,label}):arena?worldText('interaction.defeat',{area:arena.name,label:CAMPAIGN_ENEMY_TEMPLATES[boss]?.name??arena.name}):discovery?worldText('interaction.discovery',{chapter:discovery.chapter,name:discovery.name}):scene?worldText('interaction.investigate',{area:AREAS[scene.area].name,label:scene.label}):flag==='workers_returned'?worldText('interaction.returnWorkers'):undefined;
 if(hint)(event.prerequisiteHints??={})[flag]=hint;
}


installCampaignExperience(AREAS);
installEconomyRewards(AREAS);

export function getArea(id: string): AreaDef {
  const found = AREAS[id];
  if (!found) throw new Error(`Unknown or unbuilt area: ${id}`);
  return found;
}

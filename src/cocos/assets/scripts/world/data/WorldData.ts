import {installEconomyRewards} from '../../economy/common/EconomyRewards';
import {installEarlyChapterContent} from '../../campaign/data/EarlyChapterContent';
import {installCampaignExperience} from '../../progression/data/CampaignExperience';
import type { AreaDef, ExitDef, Point } from '../../core/Contracts';
import {NAILOS_TRAIL_OPEN} from '../../chapters/data/MainStoryBosses';
import {installJourney} from '../../journey/data/ChapterJourney';
import {installCampaign} from './CampaignWorld';
import {undergroundAccessPiers} from './UndergroundAccess';
import {installRiverFields} from '../../chapters/chapter-03/data/RiverFields';
import {installUndercityPassages} from './UndercityPassages';
import {installPalaceDungeons} from './PalaceDungeons';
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

function passage(a: string, b: string, aPoint: Point, bPoint: Point, id: string, aLabel: string, bLabel: string, flag?: string): ExitDef {
  const landing = (definition: AreaDef, gate: Point): Point => {
    if(definition.kind==='interior'){
      // Arrive straight through the opening, clear of the threshold and adjacent counters.
      return Math.abs(gate.x)>definition.width/2-2 ? p(gate.x-Math.sign(gate.x)*1.9,gate.z) : p(gate.x,gate.z-Math.sign(gate.z)*1.9);
    }
    const target = definition.spawn, length = Math.hypot(target.x-gate.x,target.z-gate.z);
    return length < 3.5 ? {...target} : p(gate.x+(target.x-gate.x)/length*3.5,gate.z+(target.z-gate.z)/length*3.5);
  };
  const outward:ExitDef={id:`${id}-${a}`,to:b,...aPoint,label:aLabel,entry:landing(AREAS[b],bPoint),...(flag ? {unlock:flag} : {})};
  AREAS[a].exits.push(outward);
  AREAS[b].exits.push({ id:`${id}-${b}`,to:a,...bPoint,label:bLabel,entry:landing(AREAS[a],aPoint),...(flag ? {requires:flag} : {}) });
  return outward;
}

// All six public buildings share the street's coordinate frame. The named
// interior remains a save/quest district, while every opening leads outdoors.
for(const building of AREAS.S01.buildings){
  if(!building.enter)continue;
  const room=AREAS[building.enter],town=AREAS.S01;
  const footprint=town.obstacles.find(o=>o.kind==='building'&&o.x===building.x&&o.z===building.z)!;
  building.width=room.width;building.depth=room.depth;
  footprint.width=room.width-3;footprint.depth=room.depth-3;
  // The street navmesh sees the same perimeter as the room, with openings at the doors.
  for(const wall of room.obstacles.filter(o=>o.kind==='wall'&&(Math.abs(o.x)>room.width/2-.5||Math.abs(o.z)>room.depth/2-.5)))
    town.obstacles.push({...wall,x:building.x+wall.x,z:building.z+wall.z,kind:'building'});
  const front=(building.rotation??0)===180?'north':'south';
  const sides:Side[]=[front,...(['north','east','south','west'] as Side[]).filter(side=>side!==front)];
  for(const side of sides){
    const n=side==='east'?p(1,0):side==='west'?p(-1,0):side==='north'?p(0,1):p(0,-1);
    const edge=(n.x?room.width:room.depth)/2;
    const wallPoint=p(n.x*(edge-.3),n.z*(edge-.3));
    if(room.obstacles.some(o=>o.kind==='wall'&&Math.abs(wallPoint.x-o.x)<o.width/2&&Math.abs(wallPoint.z-o.z)<o.depth/2))continue;
    const local=(offset:number)=>p(n.x*(edge+offset),n.z*(edge+offset));
    const street=(offset:number)=>p(building.x+n.x*(edge+offset),building.z+n.z*(edge+offset));
    const id='door-town-'+room.id.slice(-1)+(side===front?'':'-'+side);
    const entry=side===front?'街门':'侧门';
    town.exits.push({id:id+'-S01',to:room.id,label:'走进'+room.name,...street(.58),entry:local(-1.55),doorway:{threshold:street(-.55),direction:p(-n.x,-n.z)}});
    room.exits.push({id:id+'-'+room.id,to:'S01',label:'从'+entry+'走上镇街',...local(-1.15),entry:street(1.45),doorway:{threshold:local(-.51),direction:n}});
  }
}

passage('S07','U1-01',p(-15,32),p(0,-54),'E01','拉开普通插销，走下磨坊地窖','沿干阶回废磨坊村','e01_open');
passage('S13','U1-03',p(-14,32),p(0,54),'E02','从上方放下固定梯，进入采掘廊','攀梯回旧石场','e02_open');
passage('U1-02','S17',p(16,30),p(15,30),'E03','从内侧解开石门，走向峭壁洞窟','通过已解开的石门回声洞','e03_open');
passage('S15','U2-01',p(-15,30),p(0,-50),'E04','沿稳定干阶进入西北前厅','沿干阶回古渠泵院');
const sluiceDoor=passage('U1-01','U1-11',p(-20,-55),p(0,-54),'u1-bell-sluice','沿暗仓南侧干阶进入沉钟闸室','沿原路返回暗仓货栈');
sluiceDoor.requires=NAILOS_TRAIL_OPEN;
sluiceDoor.storyGate=true;
passage('U1-01','U1-02',p(-66,0),p(62,0),'u1-corridor-0102','沿岩廊去回声洞','沿岩廊回地下货栈');
passage('U1-01','U1-03',p(66,0),p(-70,0),'u1-corridor-0103','进入分段支护的采掘廊','沿装卸道回地下货栈');
passage('U1-01','U1-04',p(0,56),p(0,-62),'u1-corridor-0104','顺着面包气味去工匠旧居','沿公共通道回地下货栈');
passage('U1-02','U1-04',p(0,56),p(-70,0),'u1-corridor-0204','沿干坡去工匠旧居','从居所侧门去回声洞');
passage('U1-04','U1-05',p(70,0),p(-72,0),'u1-corridor-0405','穿过工作带去囚工监区','沿检修通道回工匠旧居');

installCampaign(AREAS);
installUndercityPassages(AREAS);
for(const area of Object.values(AREAS))for(const exit of area.exits)area.obstacles.push(...undergroundAccessPiers(exit));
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
installRiverFields(AREAS);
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
installPalaceDungeons(AREAS);

export function getArea(id: string): AreaDef {
  const found = AREAS[id];
  if (!found) throw new Error(`Unknown or unbuilt area: ${id}`);
  return found;
}

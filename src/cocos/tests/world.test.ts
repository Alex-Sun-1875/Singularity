import {VISITS,visitFor} from '../assets/scripts/data/world/VisitCatalog';
import {getMapArt,mapArtSurface} from '../assets/scripts/data/world/MapArt';
import {courtOffsetZ,townGround} from '../assets/scripts/data/world/StonebridgeTown';
import {roomCameraFrame,visitCameraFrame} from '../assets/scripts/navigation/runtime/RoomCamera';
import {innBoard} from '../assets/scripts/world/runtime/ThirdCupInn';
import {crossedDoor,townFooting,TOWN_FLOOR_RISE} from '../assets/scripts/world/runtime/DoorThreshold';
import {playableArea} from '../assets/scripts/data/journey/ChapterJourney';
import {EGG_ORDER} from '../assets/scripts/data/chapters/chapter-01/EggRoad';
import {SHOP_SERVICES} from '../assets/scripts/data/trading/Shops';
import {riverDistrict} from '../assets/scripts/data/chapters/chapter-03/RiverFields';
import {RIVER_PINS} from '../assets/scripts/data/chapters/chapter-03/RiverPins';
import test from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, R1_ROADS, getArea } from '../assets/scripts/data/world/WorldData';
import type { AreaDef, Point, WorldQuery } from '../assets/scripts/core/Contracts';
import {PALACE_SITES,PALACE_SCALE} from '../assets/scripts/data/world/PalaceSites';
import {PALACE_DUNGEONS,dungeonPlan} from '../assets/scripts/data/world/PalaceDungeons';
import { Navigation } from '../assets/scripts/navigation/runtime/Navigation';
import { GameSession } from '../assets/scripts/core/GameSession';
import {CAMPAIGN_BOSSES,CAMPAIGN_LEVEL_LIST} from '../assets/scripts/data/campaign/Campaign';
import {CAMPAIGN_EVENTS} from '../assets/scripts/data/campaign/CampaignEvents';
import {awardXp,cumulativeXp} from '../assets/scripts/progression/common/Progression';
import {visits1} from '../assets/scripts/data/chapters/chapter-01/Visits';
import {MAIN_STORY_BOSSES} from '../assets/scripts/data/chapters/MainStoryBosses';
import {EARLY_CONTENT_PACKS,earlyEnemyActive,earlyPendingSpawns} from '../assets/scripts/data/campaign/EarlyChapterContent';

const edge = (a: string, b: string) => [a, b].sort().join('|');
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const objects = () => Object.values(AREAS).flatMap(area => area.objects.map(object => ({ area: area.id, ...object })));

test('the original twenty border maps retain all 33 bidirectional roads', () => {
  const links=new Set(R1_ROADS.map(([a,b])=>edge(a,b)));
  assert.equal(links.size,33);
  assert.equal(Object.keys(AREAS).filter(id=>/^S\d\d$/.test(id)).length,20);
  for (const [a, b] of R1_ROADS) {
    assert.equal(getArea(a).exits.filter(exit => exit.to === b).length, 1, `${a}→${b}`);
    assert.equal(getArea(b).exits.filter(exit => exit.to === a).length, 1, `${b}→${a}`);
  }
  for (const area of Object.values(AREAS)) for (const exit of area.exits) {
    assert.ok(AREAS[exit.to], `${area.id} must not teleport to unbuilt ${exit.to}`);
    assert.ok(AREAS[exit.to].exits.some(back => back.to === area.id), `${area.id}→${exit.to} has a return`);
    if (/^S\d\d$/.test(area.id) && /^S\d\d$/.test(exit.to)) assert.ok(links.has(edge(area.id, exit.to)));
  }
});

test('town districts and the first underground loop preserve the geography graph', () => {
  const rooms=Object.values(AREAS).filter(area=>/^S01-T[1-6]$/.test(area.id));
  assert.equal(rooms.length,6);
  for(const room of rooms){
    const street=room.exits.filter(e=>e.to==='S01');
    assert.ok(street.length>=2&&street.every(e=>e.doorway),room.id);
    assert.deepEqual(room.exits.filter(e=>e.to!=='S01').map(e=>e.to),[]);
  }
  const underground = new Set(Object.values(AREAS).filter(area => area.id.startsWith('U1-')&&!dungeonPlan(area.id)).flatMap(area => area.exits.filter(exit => exit.to.startsWith('U1-')&&!dungeonPlan(exit.to)).map(exit => edge(area.id, exit.to))));
  assert.deepEqual([...underground].sort(),['01|02','01|03','01|04','01|11','02|04','03|06','03|09','04|05','05|06','05|07','06|07','06|09','07|08','08|09','08|10'].map(pair=>pair.split('|').map(id=>'U1-'+id).join('|')));
  assert.deepEqual(Object.keys(AREAS).sort(),[...CAMPAIGN_LEVEL_LIST.map(area=>area.id),...Object.keys(VISITS),...Object.keys(PALACE_DUNGEONS).filter(id=>AREAS[PALACE_DUNGEONS[id].parent])].sort());
  for(const [id,visit] of Object.entries(visits1)){
    assert.ok(getArea(visit.parent).exits.some(exit=>exit.to===id&&exit.visit==='enter'));
    assert.deepEqual(getArea(id).exits.map(exit=>exit.to),[visit.parent]);
  }
  assert.ok(!objects().some(object=>object.action==='boundary'));
});

test('portals can only first open from the prescribed side without quest locks', () => {
  const exit = (from: string, to: string) => getArea(from).exits.find(e => e.to === to)!;
  for (const [from, to, flag] of [['S07','U1-01','e01_open'],['S13','U1-03','e02_open'],['U1-02','S17','e03_open']]) {
    assert.equal(exit(from, to).unlock, flag);
    assert.equal(exit(from, to).requires, undefined);
    assert.equal(exit(to, from).requires, flag);
    assert.equal(exit(to, from).unlock, undefined);
  }
});

test('escort characters appear at their new landmarks and old story actions remain retired', () => {
  const all=objects();
  for(const [actor,locations] of Object.entries({mira:['S01-T1','S09'],nightqi:['S09'],lorn:['S01-T3'],hesha:['S01']})){
   assert.deepEqual(all.filter(o=>o.actor===actor).map(o=>o.area).sort(),locations);
  }
  assert.ok(!all.some(o=>['recover','letter','captain_gate','finish','release_workers'].includes(o.action)));
  assert.equal(new Set(all.filter(object => object.evidence).map(object => object.evidence)).size, all.filter(object => object.evidence).length);
});

test('fixed map rewards and merchant anchors match the active chapters', () => {
  const caches = objects().filter(object => object.action === 'cache' && object.item && /^[WAJT]\d\d$/.test(object.item));
  const sources: Record<string,string> = {J01:'B04',W12:'B08',A03:'B08',J02:'H13',A15:'U2-07'};
  assert.deepEqual(caches.map(object => object.item).sort(), Object.keys(sources).sort());
  for (const cache of caches) assert.equal(cache.area, sources[cache.item!]);
  assert.ok(!caches.some(cache=>cache.item?.startsWith('T')));
  const mill=getArea('S07').objects;
  assert.ok(mill.some(o=>o.id==='egg-road-rope'));
  assert.ok(mill.some(o=>o.action==='treasure_chest'&&o.eventId==='military-pay'));
  assert.ok(!mill.some(o=>o.eventId==='s07-skill-archive'));
  assert.ok(!objects().some(object => object.action === 'cache' && ['A10','A13','J03','W02','T03'].includes(object.item!)));
  assert.deepEqual(objects().filter(object => object.merchant).map(object => [object.area,object.merchant]).sort(), Object.entries(SHOP_SERVICES).filter(([,s])=>AREAS[s.area]).map(([id,s])=>[s.area,id]).sort());
});

// Test real navigation: a 0.6m radius walker must reach every interactive point,
// spawn, exit and reciprocal entry without passing through a collider.
function walkable(area: AreaDef, point: Point): boolean {
  return Math.abs(point.x) <= area.width / 2 - 0.7 && Math.abs(point.z) <= area.depth / 2 - 0.7 && !area.obstacles.some(obstacle => Math.abs(point.x - obstacle.x) < obstacle.width / 2 + 0.7 && Math.abs(point.z - obstacle.z) < obstacle.depth / 2 + 0.7);
}
function reachableCells(area: AreaDef): Set<string> {
  const start = { x: Math.round(area.spawn.x), z: Math.round(area.spawn.z) };
  assert.ok(walkable(area, start), `${area.id} has a safe spawn`);
  const queue = [start], seen = new Set([`${start.x},${start.z}`]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const next = { x: current.x + dx, z: current.z + dz }, key = `${next.x},${next.z}`;
      if (!seen.has(key) && walkable(area, next)) { seen.add(key); queue.push(next); }
    }
  }
  return seen;
}

test('all local points and return entries are collision free and physically reachable', () => {
  const ids: string[] = [];
  for (const area of Object.values(AREAS)) {
    const district=riverDistrict(area.id),dungeon=dungeonPlan(area.id),minSpan=dungeon?45:area.kind==='interior'?10:90;
    assert.ok(district?area.width===360&&area.depth===240:area.width >= minSpan && area.width <= 160 && area.depth >= minSpan && area.depth <= 160, `${area.id} has usable landmark space`);
    if(dungeon)assert.ok(dungeon.rooms.length>=4&&dungeon.walls.length>=16&&area.obstacles.some(o=>o.kind==='dungeon-plinth'),`${area.id} has connected interior rooms and a physical shrine`);
    else if(district)assert.equal(Object.keys(RIVER_PINS[district.key]).length,20);
    else if (area.kind !== 'interior') assert.ok(area.buildings.length >= 2, `${area.id} has several landmark spaces`);
    const cells = reachableCells(area);
    for (const object of [...area.objects, ...area.exits, ...area.enemies]) {
      ids.push(object.id);
      assert.ok(walkable(area, object), `${area.id}/${object.id} is outside obstacles`);
      assert.ok(cells.has(`${Math.round(object.x)},${Math.round(object.z)}`), `${area.id}/${object.id} has an actual walking approach`);
    }
    for (const exit of area.exits) {
      const destination = getArea(exit.to);
      assert.ok(walkable(destination, exit.entry), `${area.id}/${exit.id} return entry is safe`);
      const pin=visitFor(exit.to)?.landing??(district&&RIVER_PINS[district.key][district.exits[exit.to]]);
      assert.ok(district?pin&&pin[0]===exit.x&&pin[1]===exit.z:Math.abs(exit.x) >= area.width / 2 - 3 || Math.abs(exit.z) >= area.depth / 2 - 3 || exit.id.includes('door') || exit.id.includes('E0'), `${area.id}/${exit.id} is on an actual border or doorway`);
      for (const other of area.exits) if (other.id !== exit.id) assert.ok(distance(exit,other) > 3, `${area.id} has distinct walking thresholds for ${exit.id} and ${other.id}`);
    }
    for (const building of area.buildings) {
      if(area.id==='S01'&&building.enter){
        const room=getArea(building.enter),townNav=new Navigation(area.width,area.depth,area.obstacles);
        for(const exit of room.exits.filter(e=>e.to===area.id)){
          const outside=area.exits.find(e=>e.to===room.id&&e.id.replace(/-S01$/,'')===exit.id.replace(/-S01-T[1-6]$/,''));
          assert.ok(outside?.doorway&&exit.doorway&&exit.to===area.id,exit.id);
          const threshold={x:building.x+exit.doorway.threshold.x,z:building.z+exit.doorway.threshold.z};
          assert.ok(distance(threshold,outside.doorway.threshold)<.1&&!townNav.blocked(threshold,.32),exit.id);
        }
      }else if(PALACE_SITES[area.id]?.landmark===building.name&&['armory','reflector'].includes(PALACE_SITES[area.id]!.kind)){
        const nav=new Navigation(area.width,area.depth,area.obstacles),{x,z}=building;
        for(let offset=-Math.ceil(building.depth/2);offset<=0;offset++)assert.ok(!nav.blocked({x,z:z+offset},.32)&&cells.has(`${x},${z+offset}`),`${area.id} has an accessible central aisle`);
        assert.ok(nav.blocked({x,z:z+4.4*PALACE_SCALE},.32),`${area.id} rear dais is solid`);
        for(const side of [-1,1])assert.ok(nav.blocked({x:x+side*(area.id==='U1-06'?8:7.25)*PALACE_SCALE,z:z-4.25*PALACE_SCALE},.32),`${area.id} stone pier is solid`);
      }else assert.ok(area.obstacles.some(obstacle => obstacle.kind === 'building' && obstacle.x === building.x && obstacle.z === building.z && obstacle.width === building.width && obstacle.depth === building.depth), `${area.id}/${building.name} has matching collision`);
    }
    for (const obstacle of area.obstacles) assert.ok(Math.abs(obstacle.x) + obstacle.width / 2 <= area.width / 2 && Math.abs(obstacle.z) + obstacle.depth / 2 <= area.depth / 2, `${area.id} collider remains inside bounds`);
    assert.ok(area.objects.every(object => object.description.length > 12), `${area.id} interactions explain a distinct situation`);
  }
  assert.equal(ids.length, new Set(ids).size, 'all objects, enemies and exits have stable globally unique identities');
});

test('visit cameras keep the painted wall and exit in view without showing the black border', () => {
  const upZ=27/Math.hypot(27,22);
  for(const [id,{style}] of Object.entries(VISITS)){
    const room=getArea(id),bell=style==='bell-hall'||style==='bell-crypt';
    const side=bell?0:style==='lamp'?40:16,top=bell?0:style==='lamp'?104:16;
    const corners=[{x:-room.width/2,z:-room.depth/2},{x:room.width/2,z:room.depth/2}];
    for(const aspect of [4/3,16/9,844/390,21/9])for(const zoom of [3.6,13.5]){
      for(const p of [...corners,room.spawn,...room.exits]){
        const {height,focus}=visitCameraFrame(room,style,p,aspect,upZ,zoom);
        const w=height*aspect,h=height/upZ;
        assert.ok(Math.abs(focus.x)+w<=room.width*(.5-side/1536)+1e-6,id);
        assert.ok(focus.z-h>=room.depth*(top/1024-.5)-1e-6,id);
        assert.ok(focus.z+h<=room.depth*(.5-(bell?0:52)/1024)+1e-6,id);
        if(!corners.includes(p))assert.ok(Math.abs(p.x-focus.x)<w&&Math.abs(p.z-focus.z)<h,id);
      }
    }
  }
});

test('the Third Cup notice stays clear of the tracker without moving the interaction out of the aisle', () => {
  const room=getArea('S01-T1'),notice=innBoard(room)!;
  assert.equal(notice.approach.id,'journey-board:S01-T1');
  assert.ok(notice.mount.x<notice.approach.x && notice.mount.z<notice.approach.z);
  const right={x:1,z:0};
  const pitch=11.8/Math.hypot(18,11.8);
  const camera={node:{right,up:{x:right.z*pitch,z:-right.x*pitch}}} as Parameters<typeof roomCameraFrame>[0];
  for(const aspect of [4/3,16/9,844/390,21/9]){
    const center={x:0,z:0};
    assert.deepEqual(roomCameraFrame(camera,room,center,aspect,5,notice),roomCameraFrame(camera,room,center,aspect,5));
    for(const offset of [-1.2,0,1.2]){
      const player={x:notice.approach.x+offset,z:notice.approach.z};
      const {height,focus}=roomCameraFrame(camera,room,player,aspect,5,notice);
      const left=(q:Point)=>aspect/2+((q.x-focus.x)*right.x+(q.z-focus.z)*right.z)/(2*height);
      assert.ok(left(notice.mount)>.58,'the board clears the upper left HUD');
      assert.ok(left(player)>.84 && left(player)<aspect-.4,'space for a touch action before the minimap');
    }
  }
});

test('town thresholds cover the walkable opening in both directions without side or reverse triggers',()=>{
  for(const area of Object.values(AREAS).filter(a=>a.id==='S01'||a.id.startsWith('S01-T'))){
    const nav=new Navigation(area.width,area.depth,area.obstacles,true);
    const game=new GameSession(123,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:(a,b)=>nav.visible(a,b),height:()=>0});
    game.state.flags[EGG_ORDER]=true;
    for(const exit of area.exits){
      if(!exit.doorway)continue;
      const {threshold:t,direction:n}=exit.doorway;
      const at=(along:number,across:number)=>({x:t.x+n.x*along+n.z*across,z:t.z+n.z*along-n.x*across});
      const cross=(a:Point,b:Point)=>crossedDoor(area.exits,a.x,a.z,b);
      for(const side of [-.979,-.96,0,.96,.979]){
        const from=at(-.05,side),to=at(.04,side);
        // Some other shops have an interior partition beside a side entrance.
        if(!nav.visible(from,to,.32)){
          assert.ok(side!==0&&area.id!=='S01-T1'&&exit.to!=='S01-T1',exit.id);
          continue;
        }
        assert.equal(cross(from,to),exit,exit.id);
        assert.equal(cross(at(-.05,side*.94),to),exit,exit.id);
        assert.equal(cross(to,from),undefined);
        assert.equal(cross(to,at(.04,0)),undefined);
        game.enter(area,from);
        Object.assign(game.state.player,to);
        assert.ok(game.travel(exit).some(event=>event.type==='travel'),exit.id);
      }
      assert.equal(cross(at(-.1,1.1),at(.1,1.1)),undefined);
    }
  }
});

test('the inn stops at each closed leaf and recovers a save past the sill once the escort is accepted',()=>{
  const room=getArea('S01-T1');
  for(const exit of room.exits){
    const {threshold:t,direction:n}=exit.doorway!;
    const game=new GameSession(123,{move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0});
    const stuck={x:t.x+.14*n.x,z:t.z+.14*n.z};
    game.enter(room,stuck);
    const player=game.state.player;
    const along=()=>(player.x-t.x)*n.x+(player.z-t.z)*n.z;
    game.advance(.1,n);
    assert.ok(along()<-.32);
    assert.match(game.exitRequirement(exit)!,/弥菈/);
    assert.ok(!game.travel(exit).some(e=>e.type==='travel'));
    game.state.flags[EGG_ORDER]=true;
    game.enter(room,stuck);
    assert.ok(along()<0);
    const {x,z}=player;
    game.advance(1/30,n);
    assert.equal(crossedDoor(room.exits,x,z,player),exit);
    assert.ok(game.travel(exit).some(e=>e.type==='travel'));
  }
});

test('Stonebridge feet follow the treads and keep their height across both door triggers', () => {
  const street=getArea('S01'),outside=townFooting(street,AREAS);
  for(const b of street.buildings){
    if(!b.enter)continue;
    const room=getArea(b.enter),inside=townFooting(room,AREAS);
    for(const e of room.exits){
      if(!e.doorway)continue;
      const {threshold:t,direction:n}=e.doorway;
      const local=(d:number,side=0)=>({x:t.x+n.x*d+n.z*side,z:t.z+n.z*d-n.x*side});
      const step=(d:number,side=0)=>{
        const p=local(d,side);
        return outside({x:b.x+p.x,z:b.z+p.z},0);
      };
      for(const side of [-.85,0,.85]){
        for(const d of [-.04,0,.04]){
          assert.ok(Math.abs(step(d,side)-.4)<1e-6,e.id);
          assert.ok(Math.abs(step(d,side)-inside(local(d,side),0)-TOWN_FLOOR_RISE)<1e-6,e.id);
        }
        assert.equal(inside(local(-1,side),0),0);
        assert.equal(step(1.8,side),0);
      }
      assert.equal(step(.7,2.75),0);
      const inn=room.id==='S01-T1';
      const treads=inn?[[.26,.4],[.65,.28]]:[[.04,.4],[.59,.358],[1,.2835]];
      if(e.id==='door-town-1-S01-T1')treads.push([1.04,.16]);
      for(const [d,top] of treads)assert.ok(step(d)>=top-1e-6,e.id);
      let last=step(0);
      for(let i=1;i<=90;i++){
        const y=step(i*.02,i*.008);
        assert.ok(y<=last+1e-6&&last-y<.04,e.id);
        last=y;
      }
    }
  }
});

test('town interiors are furnished rooms at human scale with walls and reachable door openings', () => {
  for (const building of getArea('S01').buildings) {
    const door = getArea('S01').exits.find(exit => exit.to === building.enter)!;
    const angle = (building.rotation ?? 0) * Math.PI / 180;
    const inFront = -(door.x-building.x)*Math.sin(angle)-(door.z-building.z)*Math.cos(angle);
    assert.ok(inFront > building.depth / 2, `${building.name} has its walking threshold in front of the visible door`);
    const apron=mapArtSurface(getMapArt(getArea(door.to)),'RoomFoundationStone');
    assert.equal(apron?.resource,townGround.court.resource);
    assert.equal(apron?.tileMetres,townGround.court.metres);
    if(door.to==='S01-T1')assert.equal(apron?.tint,'#FFFFFF');
    assert.ok((door.z-building.z)*courtOffsetZ(building)>0,building.name);
  }
  for (let n = 1; n <= 6; n++) {
    const room = getArea(`S01-T${n}`);
    assert.ok(room.width <= 20 && room.depth <= 16, `${room.id} is a room or compact courtyard, not a field`);
    assert.ok(room.obstacles.filter(o => o.kind === 'wall').length >= 4+room.exits.filter(e=>e.doorway).length, `${room.id} has perimeter and internal walls`);
    assert.ok(room.obstacles.filter(o => ['desk','counter','table','bench','shelf','forge'].includes(o.kind!)).length >= 3, `${room.id} has usable room furnishings`);
    for (const merchant of room.objects.filter(o=>o.merchant)) {
      const staff=merchant.staffPosition;
      assert.ok(staff,`${merchant.id} has a staffed work area`);
      const nav=new Navigation(room.width,room.depth,room.obstacles);
      assert.ok(!nav.blocked(staff,.32) && nav.path(room.spawn,merchant).length,`${merchant.id} has space on both sides`);
      if(merchant.merchant==='lorn'){
        const forge=room.obstacles.find(o=>o.kind==='forge')!;
        for(const point of [staff,merchant]){
          const dx=Math.max(0,Math.abs(point.x-forge.x)-forge.width/2),dz=Math.max(0,Math.abs(point.z-forge.z)-forge.depth/2);
          assert.ok(Math.hypot(dx,dz)<1.1,'both the smith and customer stand within reach of the hearth');
        }
        assert.ok(nav.visible(merchant,staff),'the smith can receive the player directly beside the furnace');
        continue;
      }
      const middle={x:(merchant.x+staff.x)/2,z:(merchant.z+staff.z)/2};
      assert.ok(room.obstacles.some(o=>o.kind==='counter' && o.width>=4 && Math.abs(middle.x-o.x)<o.width/2 && Math.abs(middle.z-o.z)<o.depth/2),`${merchant.id} serves across a long counter`);
    }
    for (const exit of room.exits) assert.ok(walkable(room, exit), `${exit.id} goes through a physical wall opening`);
  }
});

test('rendered movement navigation can approach actual content and every return landing', () => {
  for (const area of Object.values(AREAS)) {
    const nav = new Navigation(area.width,area.depth,area.obstacles);
    for (const target of [...area.objects,...area.exits]) assert.ok(nav.path(area.spawn,target).length, `${area.id} production navigation reaches ${target.id}`);
    for (const incoming of Object.values(AREAS).flatMap(from => from.exits.filter(exit => exit.to === area.id))) assert.ok(nav.path(incoming.entry,area.spawn).length, `${area.id} can walk inward after ${incoming.id}`);
  }
});

test('encounters leave safe entrances, NPC positions and checkpoints and keep the captain solo', () => {
  for (const area of Object.values(AREAS)) {
    const ordinary=area.enemies.filter(enemy=>earlyEnemyActive(enemy.id,{}));
    const authoredStart=new Set(EARLY_CONTENT_PACKS.filter(pack=>pack.area===area.id&&!pack.requires.length).flatMap(pack=>pack.enemies.map(enemy=>enemy.id)));
    const base=ordinary.filter(enemy=>!authoredStart.has(enemy.id));
    assert.equal(ordinary.length-base.length,authoredStart.size,`${area.id} starts authored packs without prerequisites`);
    assert.ok(base.filter(enemy=>!enemy.respawnSeconds).length<=8&&base.length<=29,`${area.id} keeps its base fixed and hunting budgets`);
    const fixedLimit=Math.max(8,ordinary.filter(enemy=>!enemy.respawnSeconds).length);
    const latent=area.enemies.filter(enemy=>!earlyEnemyActive(enemy.id,{}));
    assert.ok(latent.every(enemy=>EARLY_CONTENT_PACKS.some(pack=>pack.area===area.id&&pack.enemies.some(def=>def.id===enemy.id))),`${area.id} only adds declared, dormant optional packs`);
    const triggers=Object.fromEntries(EARLY_CONTENT_PACKS.filter(pack=>pack.area===area.id).flatMap(pack=>pack.requires.map(key=>[key,true])));
    let present=ordinary.map(enemy=>({...enemy,hp:1}));
    for(let pass=0;pass<4;pass++){
      const spawned=earlyPendingSpawns(area,triggers,{},present);
      present.push(...spawned.map(enemy=>({...enemy,hp:1})));
      assert.ok(present.filter(enemy=>!enemy.respawnSeconds&&enemy.hp>0).length<=fixedLimit,`${area.id} defers latent squads above the simultaneous fixed-combat budget`);
    }
    const safePoints = [...area.exits, ...area.objects.filter(object => object.actor || object.action === 'checkpoint')];
    for (const enemy of area.enemies) {
      assert.ok(distance(enemy, area.spawn) >= 12, `${area.id}/${enemy.id} does not attack the checkpoint`);
      for (const point of safePoints) assert.ok(distance(enemy, point) >= 10, `${area.id}/${enemy.id} avoids ${'id' in point ? point.id : 'safe point'}`);
    }
  }
  const boss = getArea('S10');
  assert.deepEqual(boss.enemies.map(enemy => enemy.kind), ['captain']);
  const {hrag,nailos}=MAIN_STORY_BOSSES;
  for(const [id,areaId] of [...CAMPAIGN_BOSSES.filter(def=>def.arena&&playableArea(def.arena)).map(def=>[def.id,def.arena!] as const),[hrag.id,hrag.area] as const]){
    const arena=getArea(areaId);
    const spawn=arena.enemies.find(enemy=>enemy.bossId===id);
    assert.ok(spawn,`${id} appears in its real arena`);
    if(id===nailos.id){
      const navigation=new Navigation(arena.width,arena.depth,arena.obstacles);
      assert.equal(arena.kind,'underground');
      assert.equal(arena.enemies.length,1,'Nailos has a dedicated battle space');
      assert.ok(navigation.path(arena.spawn,spawn).length>1,'the dry platform is reachable from the cellar');
      const returnDoor=arena.exits.find(exit=>exit.to==='U1-01');
      assert.ok(returnDoor&&!returnDoor.requires);
      assert.ok(navigation.path(arena.spawn,returnDoor).length>1,'the underground retreat stays open');
      continue;
    }
    assert.deepEqual(arena.obstacles.filter(obstacle=>obstacle.kind==='pillar').map(obstacle=>[obstacle.x,obstacle.z]).sort(),[[-11,12],[11,12]]);
    assert.ok(arena.obstacles.filter(obstacle=>obstacle.kind!=='pillar').every(obstacle=>Math.abs(obstacle.x)-obstacle.width/2>=18||Math.abs(obstacle.z-15)-obstacle.depth/2>=13),`${id} has 36×26m firing floor with sparse cover`);
  }
});

test('S08 rolls equipment once for clearing its fixed enemies and T1 is a safe opening checkpoint', () => {
  const pass = getArea('S08'), eligible = Object.values(AREAS).flatMap(area => area.enemies.filter(enemy => enemy.id.includes('warden')).map(enemy => ({area:area.id,...enemy})));
  assert.deepEqual(eligible.map(enemy => [enemy.area,enemy.id,enemy.kind]), [['S08','s08-pass-warden','raider']]);
  assert.equal(pass.enemies.filter(enemy=>!enemy.templateId?.startsWith('BEAST_')).length,3,'the retained human encounter contains one controller and two melee enemies');
  const nav = new Navigation(pass.width,pass.depth,pass.obstacles);
  const game = new GameSession(73013,{move:(from,delta) => ({x:from.x+delta.x,z:from.z+delta.z}),visible:(from,to) => nav.visible(from,to),height:() => 0});
  game.enter(pass,{x:35,z:-7});
  const guard = game.state.enemies.find(enemy => enemy.id === 's08-pass-warden')!;
  for (let n = 0; n < 300 && guard.hp > 0 && game.state.status !== 'dead'; n++) {
    const player=game.state.player,x=guard.x-player.x,z=guard.z-player.z,distance=Math.hypot(x,z);
    if(player.hp<player.maxHp*.5)game.useConsumable('health');
    game.advance(.05,{x:distance>1.4?x/distance:0,z:distance>1.4?z/distance:0,aim:Math.atan2(x,z),attack:true});
  }
  assert.equal(guard.hp,0,'normal sword attacks defeat the actual content guard');
  assert.ok(game.state.receipts['kill:S08:s08-pass-warden']);
  assert.equal(Object.keys(game.state.dropRolls).length,0,'the guard alone does not roll equipment');
  for(const enemy of game.state.enemies)if(!enemy.respawnSeconds)enemy.hp=0;
  const rolls=game.advance(.02,{x:0,z:0}).filter(event=>event.type==='loot_roll'&&String(event.id).startsWith('regional:'));
  assert.equal(rolls.length,1,'clearing the fixed enemies rolls once');
  const first = JSON.stringify(game.state.dropRolls);
  game.enter(pass);game.advance(.05,{x:0,z:0});
  assert.equal(JSON.stringify(game.state.dropRolls),first,'reentering the pass does not roll again');
  const opening = new GameSession(1,{move:(from,delta) => ({x:from.x+delta.x,z:from.z+delta.z}),visible:()=>true,height:()=>0});
  opening.enter(getArea('S01-T1'));
  assert.equal(opening.state.checkpoint.area,'S01-T1');
  assert.deepEqual({x:opening.state.checkpoint.x,z:opening.state.checkpoint.z},getArea('S01-T1').spawn);
});

test('hunt-contract interaction reports its prerequisite, commits once, and restores its completed state',()=>{
 const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
 const g=new GameSession(19,world);awardXp(g.state.progression,'fixture',cumulativeXp(18));
 const rockwood=getArea('H14'),action=rockwood.objects.find(o=>o.eventId==='h14-cancel-hunt')!;
 g.enter(rockwood,action);
 const unavailable=g.campaignEventAvailability(action.eventId!);
 assert.equal(unavailable.available,false);assert.equal(unavailable.completed,false);
 assert.match(unavailable.reason,/湿林庄园/);assert.match(unavailable.reason,/被转卖的猎径副图/);
 const hp=g.state.enemies.map(e=>e.hp),blocked=g.interact(action);
 assert.ok(blocked.some(e=>e.type==='notice'&&e.text?.includes('被转卖的猎径副图')));
 assert.equal(g.state.receipts['campaign:h14-cancel-hunt'],undefined);assert.equal(g.state.flags.h14_hunt_cancelled,undefined);assert.deepEqual(g.state.enemies.map(e=>e.hp),hp);
 const estate=getArea('S14'),clue=estate.objects.find(o=>o.evidence==='s14-huntroute')!;
 g.enter(estate,clue);g.interact(clue);assert.equal(g.state.flags['s14-huntroute'],true);
 g.enter(rockwood,action);const ready=g.campaignEventAvailability(action.eventId!);
 assert.equal(ready.available,true);assert.equal(ready.confirmLabel,'缴销猎契');
 const wildlife=g.state.enemies.filter(e=>e.respawnSeconds).map(e=>({id:e.id,hp:e.hp})),done=g.interact(action);
 assert.equal(g.state.flags.h14_hunt_cancelled,true);assert.equal(g.state.receipts['campaign:h14-cancel-hunt'],true);
 assert.ok(g.state.enemies.filter(e=>!e.respawnSeconds).every(e=>e.hp===0));
 assert.deepEqual(g.state.enemies.filter(e=>e.respawnSeconds).map(e=>({id:e.id,hp:e.hp})),wildlife);
 assert.ok(done.some(e=>e.type==='quest'&&e.id==='h14-cancel-hunt'&&e.text?.includes('封锁已解除')));
 const rewards=()=>JSON.stringify({gold:g.state.player.gold,iron:g.state.player.iron,xp:g.state.progression.totalXp,inventory:g.state.inventory,rolls:g.state.dropRolls}),paid=rewards();
 assert.equal(g.campaignEventAvailability(action.eventId!).completed,true);assert.equal(g.approachInteractionVisible(action),false);
 assert.ok(g.interact(action).some(e=>e.type==='inspect'));assert.equal(rewards(),paid,'repeat confirmation never pays again');
 const restored=GameSession.restore(g.snapshot(),world);restored.enter(rockwood,action);
 assert.equal(restored.campaignEventAvailability(action.eventId!).completed,true);
 assert.equal(restored.campaignEventAvailability(action.eventId!).available,false);
 assert.match(restored.campaignEventAvailability(action.eventId!).reason,/猎契已缴销/);
});

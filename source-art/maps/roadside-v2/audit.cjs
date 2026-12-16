/** Count authored placements, including inactive quests, without touching a player's save. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../src/cocos');
const project = require('node:module').createRequire(path.join(root,'package.json'));
project('tsx/cjs');
const { AREAS } = project('./assets/scripts/data/world/WorldData.ts');
const { interactionArt, clueArt } = project('./assets/scripts/data/world/InteractionArt.ts');
const { getMapArt } = project('./assets/scripts/data/world/MapArt.ts');
const { highlandProp, highlandSites } = project('./assets/scripts/data/world/HighlandSites.ts');
const { dungeonPlan } = project('./assets/scripts/data/world/PalaceDungeons.ts');
const { earlyWorldStates, isEarlyStateProp } = project('./assets/scripts/campaign/common/EarlyChapterState.ts');
const { sprites } = project('./assets/resources/flat2d/terrain-v1/manifest.json');
const states = fs.readFileSync(path.join(root, 'assets/scripts/campaign/runtime/EarlyChapterPresentation.ts'), 'utf8');
const assets = Object.fromEntries(Array.from(states.matchAll(/(\w+):\{asset:'([^']+)'/g), ([,kind,asset]) => [kind,asset]));
assert.equal(Object.keys(assets).length, 12);
const keys = Object.keys(sprites).filter(k=>['wayside-v1','worksite-slate-v1'].includes(sprites[k].image));
const pairs = [...Object.values(assets), 'worksite-ratchet-v1'];
const items = Object.fromEntries([...keys,...pairs].sort().map(k=>[k,{}]));
const areas = new Set();
function record(k,id,o) {
  assert.ok(items[k], id+' '+o.id+' '+k);
  (items[k][id]??=[]).push(o.id);
  areas.add(id);
}
// Mirror the early returns in the painted SceneBuilder.prop. State props and
// treasure clues have their own presenters, independent of static scenery.
function prop(area,o) {
  const {id,kind,objects,obstacles} = area, a = o.action;
  if (id==='S01-T1'||dungeonPlan(id)||id.startsWith('room-')) return false;
  if (o.actor||a.startsWith('treasure_')||['highland_patrol_cache','checkpoint','cache','recover','captain_gate','meeting'].includes(a)||o.check==='inn-lockbox') return false;
  if (a==='campaign_event' && (isEarlyStateProp(o.eventId)||objects.some(t=>t.actor&&t.x===o.x&&t.z===o.z)
    || highlandSites[id]&&o.eventId&&highlandProp(o.eventId))) return false;
  if (kind==='interior' && a!=='dice_check') {
    if (['journey_board','hunting_guide','highland_patrol_forge'].includes(a)||['t6-table','t4-watergate','t6-line'].includes(o.id)) return false;
    if (obstacles.some(t=>['counter','desk'].includes(t.kind)&&Math.abs(o.x-t.x)<t.width/2+.22&&Math.abs(o.z-t.z)<t.depth/2+1.35)) return false;
  }
  return !['river-stairs','c2-ridge-battle','c2-oath-battle','side-bridge-boss'].includes(o.eventId);
}
for (const area of Object.values(AREAS)) {
  const {id,objects} = area, slate = !!getMapArt(area).fixtures;
  for (const o of objects) {
    if (o.action==='treasure_clue') record(clueArt(o.eventId??'',slate).key,id,o);
    else if (prop(area,o)) record(interactionArt(o,slate).key,id,o);
  }
  for (const {kind,eventId} of earlyWorldStates(id,{})) {
    const o=objects.find(o=>o.eventId===eventId);
    if(o) record(slate&&['lever','switch'].includes(kind)?'worksite-ratchet-v1':assets[kind],id,o);
  }
}
const count=k=>Object.values(items[k]).flat().length;
const summary=all=>({designs:all.length,placements:all.reduce((n,k)=>n+count(k),0),unused:all.filter(k=>!count(k))});
const totals={areasScanned:Object.keys(AREAS).length,areasWithProps:areas.size,surface:summary(keys.filter(k=>k.startsWith('wayside-'))),underground:summary(keys.filter(k=>k.startsWith('slate-'))),paired:summary(pairs)};
console.log(totals,items['wayside-valve']);
fs.writeFileSync(path.join(__dirname,'usage.json'), JSON.stringify({totals,items},null,2)+'\n');

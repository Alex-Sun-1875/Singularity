import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {createCrownAreas} from '../assets/scripts/data/chapters/chapter-06/Areas';
import {CROWN_DISTRICTS,CROWN_ROADS} from '../assets/scripts/data/chapters/chapter-06/MapCatalog';
import {playableArea} from '../assets/scripts/data/journey/ChapterJourney';
import {expeditionArea,expeditionNames,expeditionOrder,expeditionRoute,interiorPlan,passages,riverMaps,
 type ExpeditionPlan,type ExpeditionRoom} from '../assets/scripts/data/world/ExpeditionAreas';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import type {Point} from '../assets/scripts/core/Contracts';

const resources=join(__dirname,'../assets/resources');
function asset(file:string){
 const path=join(resources,file);
 assert.ok(JSON.parse(readFileSync(path+'.meta','utf8')).uuid,file);
 const bytes=readFileSync(path);
 if(file.endsWith('.png'))assert.equal(bytes.readUInt32BE(0),0x89504e47,file);
 if(file.endsWith('.jpg'))assert.equal(bytes.readUInt16BE(0),0xffd8,file);
 return bytes;
}
function planFor(key:string):ExpeditionPlan{
 return JSON.parse(asset('expedition/'+key+'/plan.json').toString('utf8'));
}

test('chapter maps retain their paintings, river layers, interior entrances and return routes',()=>{
 for(const name of ['stonebridge','undercity','highlands','riverbend','necropolis','city'])asset('atlas/'+name+'.png');
 assert.deepEqual(expeditionOrder,['3','31','32','33','34','4','50','51','6','70','71','80','81','82']);
 const plans=Object.fromEntries(expeditionOrder.map(key=>[key,planFor(key)]));
 function survey(key:string,plan:ExpeditionPlan,parent?:ExpeditionRoom){
  if(riverMaps.includes(key)){
   for(const file of ['layers.png','light.png','objects.json'])asset('expedition/'+key+'/'+file);
   asset('expedition/'+(key==='34'?'34':'3')+'/scenery.png');
  }else{
   assert.ok(plan.painting,key);
   const file=plan.painting+(existsSync(join(resources,plan.painting+'.png'))?'.png':'.jpg');
   asset(file);
  }
  const {width,depth,obstacles,objects,spawn}=expeditionArea(key,plan);
  const nav=new Navigation(width,depth,obstacles,true);
  function pin(id:string){
   const point=objects.find(o=>o.id===id);
   assert.ok(point,key+'/'+id);
   return point;
  }
  function walk(from:Point,to:Point){
   const steps=expeditionRoute(plan,nav,from,to);
   assert.ok(steps.length,key+' '+JSON.stringify([from,to]));
   for(let i=1;i<steps.length;i++){
    if(!steps[i].transfer)assert.ok(nav.visible(steps[i-1],steps[i],.32),key);
   }
  }
  for(const site of objects)walk(spawn,site);
  for(const [a,b] of plan.paths)walk(pin(a),pin(b));
  const gates=passages(key);
  for(const {site,region,arrival} of gates){
   assert.ok(plans[region].sites[arrival],region+'/'+arrival);
   assert.ok(passages(region).some(g=>g.region===key&&g.site===arrival&&g.arrival===site),key+'/'+site);
   for(const other of gates)if(site!==other.site)walk(pin(site),pin(other.site));
  }
  nav.dispose();
  for(const [site,room] of Object.entries(plan.rooms??{})){
   pin(site);
   const child={site,room,parent};
   const interior=interiorPlan(child);
   assert.ok(interior.sites.out,room[1]);
   survey(key+'/'+site,interior,child);
  }
 }
 for(const key of expeditionOrder){
  assert.equal(plans[key].name,expeditionNames[key]);
  survey(key,plans[key]);
 }
});

test('chapter six street survey connects all districts, rooms and the command vault outside campaign progress',()=>{
 const areas=createCrownAreas(),region=planFor('6');
 assert.equal(CROWN_DISTRICTS.length,17);
 assert.equal(CROWN_ROADS.length,24);
 for(const {id,site} of CROWN_DISTRICTS){
  assert.ok(region.sites[site],id);
  assert.ok(areas[id].buildings.length,id);
 }
 const seen=new Set(['F01']);
 for(const id of seen){
  assert.equal(AREAS[id],undefined,id);
  assert.equal(playableArea(id),false,id);
  const area=areas[id],nav=new Navigation(area.width,area.depth,area.obstacles,true);
  for(const exit of area.exits){
   const destination=areas[exit.to];
   assert.ok(nav.path(area.spawn,exit).length,exit.id);
   const back=destination.exits.find(e=>e.to===id);
   assert.ok(back,exit.id);
   assert.ok(back.entry&&nav.path(back.entry,area.spawn).length,back.id);
   seen.add(exit.to);
  }
  nav.dispose();
 }
 assert.equal(seen.size,34);
 assert.ok(seen.has('F13-D'));
 for(const sheet of ['borough','citadel','court','works','furniture'])asset('flat2d/terrain-v1/crown-'+sheet+'-streets.png');
 asset('flat2d/terrain-v1/crown-setts.jpg');
});

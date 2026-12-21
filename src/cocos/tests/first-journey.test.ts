import assert from 'node:assert/strict';
import test from 'node:test';
import {GameSession,validateSnapshot} from '../assets/scripts/core/GameSession';
import type {WorldQuery} from '../assets/scripts/core/Contracts';
import {AREAS} from '../assets/scripts/data/world/WorldData';
import {GUIDE_TOPICS,OPENING_SOURCE} from '../assets/scripts/data/chapters/chapter-01/OpeningJourney';
import {automationText} from '../assets/scripts/automation/locales';
import {automationAdText} from '../assets/scripts/automation/locales/AutomationAdText';
import {guideDetails,topics} from '../assets/scripts/progression/locales/GuideText';
import {PET_CHAPTER_ENTRY_RECEIPT} from '../assets/scripts/pets/common/PetAccess';
import {Navigation} from '../assets/scripts/navigation/runtime/Navigation';
import {getTerrain} from '../assets/scripts/world/runtime/Terrain';
import {PET_SPECIES} from '../assets/scripts/data/pets/Pets';
import {chapterForArea,JOURNEY_CHAPTERS} from '../assets/scripts/data/journey/ChapterJourney';
import {cinematicText} from '../assets/scripts/cinematics/locales';
import type {PetAction} from '../assets/scripts/pets/common/PetSystem';

const world:WorldQuery={move:(p,d)=>({x:p.x+d.x,z:p.z+d.z}),visible:()=>true,height:()=>0};
function journey(){
 const g=new GameSession(369,world);
 g.enter(AREAS.S01);
 return g;
}
test('opening and field manual expose all three rows in the saved topic order',()=>{
 assert.deepEqual(GUIDE_TOPICS.slice(0,3),['combat','story','bounty']);
 assert.deepEqual(topics.map(t=>t.id),GUIDE_TOPICS);
 assert.equal(new Set(topics.map(t=>t.id)).size,9);
 for(const topic of topics){
  assert.ok(topic.name&&topic.summary&&topic.title&&guideDetails(topic.id),topic.id);
  assert.equal(topic.intro.split('\n').length,2,topic.id);
 }
});
test('the navigation guide and time prompts use the three automation menu labels in order',()=>{
 const modes=[automationText('mode.quest'),automationText('mode.hunt'),automationText('mode.bounty')];
 assert.deepEqual(modes,['任务','挂机','悬赏']);
 const guide=topics.find(t=>t.id==='navigation')!;
 const labels=guide.facts.flatMap(([,line])=>Array.from(line.matchAll(/「([^」]+)」/g),m=>m[1]));
 assert.deepEqual(labels,[automationText('mode.task'),...modes]);
 for(const key of ['description','expired'] as const)assert.ok(automationAdText(key).includes(modes.join('、')));
 assert.equal(automationAdText('startQuest'),'开始任务');
});
test('the guide, journal and opening cinematic agree on the first chapter without revealing the parcel',()=>{
 const story=topics.find(t=>t.id==='story')!;
 assert.equal(JOURNEY_CHAPTERS[0].name,'兽潮之夜');
 assert.equal(story.caption,'第一章 · '+JOURNEY_CHAPTERS[0].name);
 assert.equal(cinematicText('scene.egg-road-opening.title',{},'zh-CN'),story.caption);
 for(const locale of ['zh-CN','en'] as const){
  const title=cinematicText('scene.egg-road-opening.title',{},locale);
  assert.equal(title,cinematicText('scene.border-arrival.title',{},locale));
  assert.ok(title.endsWith(cinematicText('ui.journey',{},locale)));
 }
 assert.doesNotMatch(JSON.stringify(story)+guideDetails('story'),/龙蛋|护蛋/);
});
test('opening name and each guide section resume without rerolling or granting another weapon',()=>{
 let g=journey();
 assert.equal(g.heroName,'拉斐尔');
 for(const name of ['','    ','猫\n咪','<a>','·','1234567','A\u200BB'])assert.equal(g.renameHero(name,()=>true),false);
 assert.equal(g.advanceOpening('profession','    '),false);
 assert.equal(g.state.opening.step,'appearance');
 assert.equal(g.advanceOpening('hair:curly','  林·远舟  '),true);
 assert.equal(g.heroName,'林·远舟');
 for(const action of ['profession','family:WAR','weapon','roll'])assert.ok(g.advanceOpening(action));
 assert.ok(g.claimOpeningWeapon());
 const weapon=g.state.receipts[OPENING_SOURCE],items={...g.state.inventory};
 assert.equal(g.advanceOpening('start','超出六个字的名字'),false);
 assert.equal(g.state.opening.step,'guide');
 assert.ok(g.advanceOpening('topic:pets','夏洛特'));
 g=GameSession.restore(g.snapshot(),world);
 assert.equal(g.heroName,'夏洛特');
 assert.ok(g.advanceOpening('index'));
 for(const topic of GUIDE_TOPICS){
  assert.ok(g.advanceOpening('topic:'+topic));
  g=GameSession.restore(g.snapshot(),world);
  assert.equal(g.state.opening.topic,topic);
  assert.ok(g.advanceOpening('index'));
  assert.equal(g.state.opening.topic,undefined);
 }
 assert.ok(g.advanceOpening('start','林·远舟'));
 assert.equal(g.state.receipts[OPENING_SOURCE],weapon);
 assert.deepEqual(g.state.inventory,items);
 assert.equal(g.heroText('Raphael'),'林·远舟');
 assert.equal(g.renameHero('林间人',()=>false),false);
 assert.equal(g.heroName,'林·远舟');
 assert.ok(g.renameHero('West23',()=>true));
 const saved=g.snapshot();
 assert.equal(GameSession.restore(saved,world).heroName,'West23');
 saved.opening.name='坏\n名';
 assert.throws(()=>validateSnapshot(saved));
 delete saved.opening.name;
 assert.equal(GameSession.restore(saved,world).heroName,'拉斐尔');
});
test('first map unlocks companions, including pre-unlock saves, without free pets or forged visits',()=>{
 const fresh=new GameSession(2,world);
 assert.equal(fresh.pets.view().enabled,false);
 const g=journey();
 assert.ok(g.pets.view().enabled);
 const rare=g.petJourneys.view('grey_wolf')!;
 assert.ok(rare.blocked);
 assert.equal(rare.current,undefined);
 assert.equal(g.petJourneys.visibility(rare.steps[0].objectId),false);
 const old=g.snapshot();
 delete old.receipts[PET_CHAPTER_ENTRY_RECEIPT];
 const resumed=GameSession.restore(old,world);
 assert.ok(resumed.pets.view().enabled);
 assert.equal(resumed.pets.view().roster.length,0);
 assert.ok(GameSession.restore(resumed.snapshot(),world).pets.view().enabled);
 old.receipts[PET_CHAPTER_ENTRY_RECEIPT]=JSON.stringify({v:1,chapter:1,area:'S03',at:0});
 assert.throws(()=>validateSnapshot(old));
});
for(const companion of PET_SPECIES.filter(d=>d.nativeQuality==='普通')){
test('first chapter meeting, escort, deployment and training survive restore for '+companion.id,()=>{
 const navigation=(area:typeof AREAS[string])=>new Navigation(area.width,area.depth,[...area.obstacles,...getTerrain(area).barriers],true);
 let nav=navigation(AREAS.S01);
 const field:WorldQuery={
  visible:(a,b)=>nav.visible(a,b),height:()=>0,path:(a,b)=>nav.path(a,b),
  move:(p,d,r)=>{
   const next={x:p.x+d.x,z:p.z+d.z};
   assert.ok(!nav.blocked(next,r),'escort stays on walkable terrain');
   return next;
  },
 };
 let g=new GameSession(369,field);
 g.enter(AREAS.S01);
 const species=companion.id;
 const act=(action:PetAction)=>{
  const q=g.pets.quote(action);
  assert.ok(q.allowed,q.reason);
  assert.ok(g.pets.commit(action,q.token));
  assert.equal(g.pets.commit(action,q.token),false);
 };
 assert.equal(g.pets.quote({kind:'adopt',species}).allowed,false);
 const next=()=>g.petJourneys.view(species)!.current!;
 function interact(){
  const goal=next();
  const area=AREAS[goal.area];
  const object=area.objects.find(o=>o.id===goal.objectId&&o.action==='pet_journey');
  assert.ok(object);
  assert.equal(chapterForArea(area.id),1);
  if(g.state.area!==goal.area){
   nav=navigation(area);
   g.enter({...area,enemies:[]},goal.point);
  }
  Object.assign(g.state.player,goal.point);
  assert.ok(g.interactionVisible(object),goal.objectId);
  assert.ok(g.interactionAvailability(object).available);
  assert.ok(g.interact(object).some(event=>event.type==='pet_journey'));
 }
 for(let i=0;i<10&&next().kind!=='escort';i++)interact();
 assert.equal(next().kind,'escort');
 interact();
 for(let i=0;i<800&&next().kind==='escort';i++){
  const escort=g.petJourneys.escortView()!;
  Object.assign(g.state.player,escort.at);
  g.state.time+=.1;
  g.petJourneys.step(.1);
 }
 assert.equal(next().kind,'invite');
 interact();
 assert.ok(g.petJourneys.view(species)!.complete);
 Object.assign(g.state.player,AREAS.S09.spawn);
 act({kind:'adopt',species});
 assert.ok(g.petJourneys.view('grey_wolf')!.current);
 assert.ok(g.petJourneys.view(species)!.blocked);
 act({kind:'deploy',pet:species});
 assert.ok(g.petJourneys.view(species)!.current);
 assert.equal(g.petCombatView()?.profile.species,species);
 g.state.player.gold=100;
 const essence=g.state.pets.essence;
 act({kind:'train',pet:species});
 act({kind:'bond',pet:species});
 assert.equal(g.state.pets.essence,essence-5);
 assert.equal(g.state.player.gold,75);
 g=GameSession.restore(g.snapshot(),world);
 g.enter(AREAS.S01);
 assert.equal(g.pets.view().active,species);
 assert.equal(g.state.pets.roster[species].xp,25);
 assert.equal(g.state.pets.roster[species].bond,10);
 assert.equal(g.pets.quote({kind:'adopt',species}).allowed,false);
 if(species==='ember_fox'){
  const fight=GameSession.restore(g.snapshot(),world);
  fight.enter({...AREAS.S02,enemies:[{id:'fox-target',kind:'raider',x:0,z:1.25,hp:1000}]},{x:0,z:0});
  const events=Array.from({length:85},()=>fight.advance(.02,{x:0,z:0,attack:true,aim:0})).flat();
  assert.equal(events.filter(e=>e.type==='pet_skill'&&e.id===species).length,1);
  const echoes=events.filter(e=>e.type==='hit'&&e.source==='pet');
  assert.equal(echoes.length,1);
  assert.equal(echoes[0].id,'fox-target');
  assert.ok(Number(echoes[0].hpLost)>0);
  assert.equal(echoes[0].petEligible,false);
 }
 act({kind:'rest',pet:species});
 assert.equal(g.pets.view().active,null);
 assert.equal(g.petCombatView(),null);
});
}

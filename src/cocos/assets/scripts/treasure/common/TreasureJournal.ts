import {visitFor} from '../../data/world/VisitCatalog';
import type {GameSession,GameState} from '../../core/GameSession';
import type {JournalEntry,JournalTarget} from '../../journey/common/AdventureJournal';
import type {AreaDef} from '../../core/Contracts';
import {CHESTS,TREASURE_TRAILS,chestById,chestName,chestObjectId,clueObjectId,isArtifactTrail,type TreasureClue,type TreasureTrail} from '../../data/treasure/TreasureCatalog';
import {hasClue,clueSiteUnlocked,recordedLead,trailDiscovered,chestFound,chestSiteRevealed,remainingTreasure,blueprintResultText,blueprintCollected} from './TreasureRules';
import {treasureText as T} from '../locales/TreasureText';

function trailJournalState(s:GameState,trail:TreasureTrail){
 if(!trailDiscovered(s,trail))return;
 const acquired=trail.clues.filter(clue=>hasClue(s,clue.id)),source=recordedLead(s,trail);
 if(!acquired.length&&!source&&!trail.blueprint)return;
 const chest=chestById(trail.chest)!,record=s.treasure?.chests[chest.id];
 const title=T(!acquired.length&&source&&trail.lead?trail.lead.title:trail.name);
 return {id:'treasure-trail:'+trail.id,acquired,source,chest,record,title,artifact:isArtifactTrail(trail),done:!!record?.opened&&!remainingTreasure(record)};
}

const clueSection=(clues:TreasureClue[])=>({id:'clues',title:T('clueSection'),text:clues.map(clue=>T(clue.name)+'\n'+T(clue.text)).join('\n\n')});

export function specialTreasureQuests(s:GameState){
 return TREASURE_TRAILS.flatMap(trail=>{
  if(trail.mainStory)return [];
  const view=trailJournalState(s,trail);
  if(!view||view.done)return [];
  const {artifact}=view;
  if(artifact&&(trail.blueprint?blueprintCollected(s,trail.blueprint):view.record?.opened))return [];
  return [{id:view.id,title:view.title,artifact}];
 });
}

/** Artifact searches expose the destination area and leave clue positions in the scene. */
export function treasureJournal(game:GameSession,areas:Record<string,AreaDef>,known:Set<string>):JournalEntry[]{
 const result:JournalEntry[]=[],s=game.state;
 const make=(id:string,chapter:number,title:string,done:boolean,summary:string):JournalEntry=>({id,chapter,kind:'treasure',parentId:`chapter:${chapter}`,title,status:done?'completed':'active',statusText:T(done?'complete':'ongoing'),summary,sections:[],updates:[],targets:[],actions:[]});
 const destination=(e:JournalEntry,area:string,objectId:string,label:string)=>{
  const object=areas[area]?.objects.find(o=>o.id===objectId);if(!object)return;
  // A written address gives a route from a known street to the named
  // building. Do not expose unrelated interiors or bypass chapter gates.
  const parent=visitFor(area)?.parent;
  const chest=object.action==='treasure_chest'?chestById(object.eventId??''):undefined;
  const visited=known.has(area)||!!parent&&known.has(parent),id=e.id+':target';
  const located=visited&&(chest?chestFound(s,chest)&&chestSiteRevealed(s,chest):game.interactionVisible(object));
  const t:JournalTarget={id,entryId:e.id,area,label,objectId,kind:'treasure',status:e.status,current:true,known:located,...(located?{point:{x:object.x,z:object.z}}:{})};e.targets.push(t);
  e.actions.push({id,label:T('chainNext',{area:areas[area].name,name:label}),action:'treasure-go:'+objectId,primary:true,disabled:!located||e.status==='completed',reason:!visited?T('unknown'):''});
  e.actions.push({id:e.id+':map',label:T('journal'),action:'journal:mode:map'});
 };
 for(const trail of TREASURE_TRAILS){
  const view=trailJournalState(s,trail);if(!view)continue;
  const {id,acquired,source,title,record,done,artifact,chest:d}=view;
  const chapter=s.progression.secondChapter?trail.chapter:trail.clues[0].chapter??trail.chapter;
  const next=trail.clues.find(clue=>!hasClue(s,clue.id));
  if(artifact&&next&&!done){
   const {area}=next,label=areas[area].name,lead=trail.lead;
   const summary=acquired.length?T('artifactClueRecorded',{name:T(acquired[acquired.length-1].name)}):lead?T(source==='site'?lead.nearby:lead.event.hint):'';
   const e=make(id,chapter,title,false,summary),here=s.area===area;
   const locked=(next.chapter??trail.chapter)===2&&!s.progression.secondChapter;
   e.artifactSearch={area,hint:next.searchHint?T(next.searchHint):T('artifactClue',{name:T(next.name)}),found:acquired.length,total:trail.clues.length};
   e.targets.push({id:id+':region',entryId:id,area,label,kind:'treasure',status:e.status,current:true,known:known.has(area),regionOnly:true});
   e.actions.push({id:id+':explore',label:T(here?'artifactResume':'artifactTravel'),action:'treasure-explore:'+id,primary:true,disabled:locked,reason:locked?T('artifactChapterLocked'):T(here?'artifactHere':'artifactTravelHint')});
   if(acquired.length)e.sections.push(clueSection(acquired));
   if(trail.blueprint)e.sections.push({id:'reward',title:T('rewardSection'),text:blueprintResultText(s,trail.blueprint)});
   result.push(e);continue;
  }
  if(!acquired.length){
   const lead=trail.lead;
   if(lead&&source){
    const hint=T(source==='site'?lead.nearby:lead.event.hint),e=make(id,chapter,title,done,hint);
    if(!done)e.statusText=T('leadStatus');
    e.sections.push({id:'current',title:T('next'),text:T(lead.direction)});
    if(!done&&lead.eventOnly){const first=trail.clues[0];destination(e,first.area,clueObjectId(first.id),T(first.name));}
    result.push(e);
   }
   continue;
  }
  const e=make(id,chapter,title,done,record?.opened&&d.blueprint?blueprintResultText(s,d.blueprint):T(acquired[acquired.length-1].text));
  e.sections.push(clueSection(acquired));
  if(!trail.lead||!next)e.sections.push({id:'reward',title:T('rewardSection'),text:chestName(d)+'\n'+(d.blueprint?blueprintResultText(s,d.blueprint):T(d.tier===5?'rewardTop':d.tier===4?'rewardHigh':'rewardMid'))});
  if(!done){
   const hint=next?T('chainNext',{area:areas[next.area].name,name:T(next.name)}):chestName(d);
   const locked=next&&!clueSiteUnlocked(s,next);
   if(locked&&next.mechanism){
    const {controlEvent,clearEvent}=next.mechanism;
    const eventId=s.receipts['campaign:'+controlEvent]===true?clearEvent:controlEvent;
    const object=areas[next.area].objects.find(o=>o.eventId===eventId);
    if(object)destination(e,next.area,object.id,object.label);
   }else destination(e,next?.area??d.area,next?clueObjectId(next.id):chestObjectId(d.id),next?T(next.name):chestName(d));
   e.sections.unshift({id:'current',title:T('next'),text:locked?hint+'\n'+T('mechanismGate'):hint});
  }
  result.push(e);
 }
 for(const d of CHESTS){
  if(d.blueprint)continue;
  if(!chestFound(s,d)||!chestSiteRevealed(s,d)||d.chain&&TREASURE_TRAILS.find(t=>t.id===d.chain)?.clues.some(c=>hasClue(s,c.id)))continue;
  const r=s.treasure!.chests[d.id],e=make('treasure-chest:'+d.id,d.chapter,chestName(d),r.opened&&!remainingTreasure(r),T('knownChest',{name:chestName(d)}));
  e.sections.push({id:'current',title:T('next'),text:T(r.opened?'opened':'siteHint')});if(!r.opened||remainingTreasure(r))destination(e,d.area,chestObjectId(d.id),chestName(d));result.push(e);
 }
 return result;
}

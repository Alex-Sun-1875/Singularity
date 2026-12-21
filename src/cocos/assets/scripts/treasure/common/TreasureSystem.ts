import {chestPrize,chestDiceCount,duplicateGold} from '../../data/treasure/ChestRewards';
import {hasLuckyRing} from '../../data/equipment/FieldQuestEquipment';
import {choiceCount,lockChestDraw} from './ChestDraw';
import {reservedChestItems} from './GuildVault';
import type {InteractionDef,Point} from '../../core/Contracts';
import type {GameState} from '../../core/GameSession';
import {interactionRange} from '../../navigation/common/InteractionApproach';
import {drawCheckRoll,skillModifiers,type CheckContext} from '../../progression/common/SkillChecks';
import {equipmentDropBlocked} from '../../equipment/common/EquipmentLootPools';
import {creditGold,pendingGold} from '../../economy/common/GoldWallet';
import {GOLD_PENDING_LIMIT} from '../../data/economy/Economy';
import {SUPPLIES} from '../../data/equipment/Supplies';
import {GEM_POLICY,GEM_STAT_NAMES,gemLevelName,type GemStat} from '../../data/gems/Gems';
import {CHESTS,TREASURE_TRAILS,TREASURE_CHECKS,TREASURE_POLICY,chestById,chestObjectId,chestName,chestSource,treasureCheckId,treasureCheck,trailById,isArtifactTrail,type ChestDef,type TreasureTrail} from '../../data/treasure/TreasureCatalog';
import {freshTreasure,emptyRemainder,clueKey,hasClue,clueSiteUnlocked,leadKey,trailDiscovered,validLeadSource,trailComplete,chestFound,chestSiteRevealed,checkPassed,trapState,remainingTreasure,chestReward,mapChestRolls,materialReward,blueprintResultText,type ChestRecord,type ChestOpening,type ChestReward,type TreasureLeadSource} from './TreasureRules';
import {treasureText as T,type TreasureTextKey} from '../locales/TreasureText';

interface Host {
 state():GameState;safe():boolean;visible(a:Point,b:Point):boolean;
 grant(item:string,source:string):void;grantGems(source:string):boolean;
 changed():void;emit(type:string,text?:string,extra?:Record<string,unknown>):void;
}
export interface TreasureChestView {
 chest:ChestDef;title:string;story:string;clues:{found:number;total:number}|null;sealed:boolean;
 stage:'ready'|'roll'|'choice'|'loot';score:number|null;rolls:number[];pair:boolean;choiceIndex:number;reward:ChestReward|null;duplicate:boolean;
 blueprintText?:string;
 left:Readonly<ChestRecord['left']>;pendingGems:boolean;pendingBank?:Record<string,number>;heldGold?:number;options:ReadonlyArray<{id:string;label:string}>;
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Feature orchestration uses existing dice, inventory, gem replay and whole-session saves. */
export class TreasureSystem {
 private heldGold=new WeakMap<ChestRecord,number>();
 private areaChests:ChestDef[]=[];
 private lastArea='';private lastPosition:Point={x:Infinity,z:Infinity};
 constructor(private readonly host:Host){}
 private get s(){return this.host.state();}
 private get t(){return this.s.treasure??=freshTreasure();}
 private notice(key:TreasureTextKey){this.host.emit('notice',T(key));}
 private withinReach(d:ChestDef,radius=1.35){
  return d.area===this.s.area&&distance(this.s.player,d.at)<=radius&&this.host.visible(this.s.player,d.at);
 }
 private accessible(d:ChestDef){return this.s.status!=='dead'&&(d.chapter===1||this.s.progression.secondChapter)&&chestSiteRevealed(this.s,d)&&this.withinReach(d)&&this.host.safe();}
 private record(d:ChestDef):ChestRecord {
  let r=this.t.chests[d.id];if(!r){r={level:this.s.progression.level,style:this.s.combat.family??'WAR',foundBy:d.hidden?null:'visible',opened:false,method:null,duplicate:false,left:emptyRemainder()};this.t.chests[d.id]=r;this.host.changed();}return r;
 }
 private found(d:ChestDef,by:NonNullable<ChestRecord['foundBy']>){const r=this.record(d);if(r.foundBy)return;r.foundBy=by;if(by==='search')this.s.receipts[`${chestSource(d.id)}:searched`]=true;this.host.changed();this.host.emit('quest',T(by==='search'?'searched':'found',{name:chestName(d)}),{id:chestObjectId(d.id)});}
 private discoverLead(trail:TreasureTrail,source:TreasureLeadSource){
  const lead=trail.lead,s=this.s;
  if(!lead||trailDiscovered(s,trail)||!validLeadSource(s,trail,source))return;
  s.receipts[leadKey(trail.id)]=source;
  this.host.changed();
  this.host.emit('quest',T('leadFound',{name:T(lead.title)}),{id:'treasure-trail:'+trail.id});
 }
 onCampaignEvent(id:string){
  for(const trail of TREASURE_TRAILS)if(trail.lead?.event.id===id)this.discoverLead(trail,'event');
 }
 // The box is part of the scenery. Only journal discovery and actions depend on the player.
 siteVisible(o:InteractionDef):boolean {
  return o.action==='treasure_chest'&&chestById(o.eventId??'')?.area===this.s.area;
 }
 visible(o:InteractionDef):boolean {
  if(o.action==='treasure_tools')return false;
  const s=this.s;
  if(o.action==='treasure_clue'){
   const trail=TREASURE_TRAILS.find(t=>t.clues.some(c=>c.id===o.eventId));if(!trail||!trailDiscovered(s,trail))return false;
   const index=trail.clues.findIndex(c=>c.id===o.eventId),clue=trail.clues[index],chapter=clue.chapter??trail.chapter;
   return (chapter===1||s.progression.secondChapter)&&clueSiteUnlocked(s,clue)&&(index===0||hasClue(s,trail.clues[index-1].id));
  }
  const d=chestById(o.eventId??'');if(!d||d.chapter>=2&&!s.progression.secondChapter||!chestSiteRevealed(s,d))return false;
  if(!this.withinReach(d,interactionRange(o)))return false;
  return o.action==='treasure_trace'?d.hidden&&!chestFound(this.s,d):!d.hidden||chestFound(this.s,d);
 }
 availability(o:InteractionDef){
  const d=chestById(o.eventId??''),r=d&&this.s.treasure?.chests[d.id],completed=o.action==='treasure_clue'?hasClue(this.s,o.eventId??''):!!r?.opened&&!remainingTreasure(r);
  const review=o.action==='treasure_chest';
  const answer=completed&&o.action==='treasure_clue'?TREASURE_TRAILS.find(t=>t.riddle&&t.clues[1].id===o.eventId)?.clues[1]:undefined;
  return {available:this.visible(o)&&this.host.safe()&&(review||!completed),completed,readOnly:completed&&!review,reason:completed?(answer?T(answer.text):o.action==='treasure_clue'?o.description:T('opened')):this.host.safe()?T('siteHint'):T('unavailable'),confirmLabel:T('inspectChest')};
 }
 /** One passive check per authored site. Moving away, resting and loading cannot reroll it. */
 observe():void {
  const s=this.s;if(!this.host.safe()||s.status==='dead'||s.dialogue||s.dice.active||s.action)return;
  // The player may peek around a corner between two passive checks. Remember
  // that first sighting without repeating the trail or dice checks every frame.
  if(this.lastArea!==s.area)this.areaChests=CHESTS.filter(d=>d.area===s.area);
  for(const d of this.areaChests){
   if(d.hidden||d.chain||chestFound(s,d)||d.chapter>=2&&!s.progression.secondChapter)continue;
   if(chestSiteRevealed(s,d)&&this.withinReach(d,d.area.startsWith('room-')?3.9-.25*d.tier:4.5))this.record(d);
  }
  if(this.lastArea===s.area&&distance(s.player,this.lastPosition)<.75)return;
  this.lastArea=s.area;this.lastPosition={x:s.player.x,z:s.player.z};
  for(const trail of TREASURE_TRAILS){
   const first=trail.clues[0];
   if(trail.lead&&!trail.lead.eventOnly&&first.area===s.area&&!trailDiscovered(s,trail)&&distance(s.player,first.at)<=TREASURE_POLICY.leadRadius&&this.host.visible(s.player,first.at))this.discoverLead(trail,'site');
  }
  for(const d of this.areaChests){if(!d.hidden&&!d.chain||d.chapter>=2&&!s.progression.secondChapter||!chestSiteRevealed(s,d)||!this.withinReach(d,TREASURE_POLICY.passiveRadius))continue;
   const r=this.record(d);if(!d.hidden||r.foundBy)continue;
   if(trailComplete(s,d.chain)){this.found(d,'clues');continue;}
   if(d.sealed)continue;
   const id=treasureCheckId(d.id,'spot');if(s.dice.records[id])continue;
   const context:CheckContext={mode:'normal',modifiers:skillModifiers('insight'),helpDie:false,helpLabel:null},roll=drawCheckRoll(s.seed,id,1,TREASURE_CHECKS[id].dc,context);
   s.dice.records[id]={area:d.area,sourceId:chestObjectId(d.id),context,rolls:[roll],committed:true};
   const source='check:'+id;
   s.flags[source+(roll.success?':passed':':failed')]=true;
   if(roll.success&&d.inspirationOnSpot&&!s.receipts['inspiration:'+source]){
    s.dice.earned.push(source);
    s.receipts['inspiration:'+source]=true;
    s.dice.inspiration=Math.min(4,s.dice.inspiration+1);
   }
   this.host.changed();
   if(roll.success)this.found(d,'spot');
  }
 }
 context(id:string):CheckContext|null {
  const check=treasureCheck(id);if(!check)return null;const {chest:d,method}=check;
  const prepared=method!=='survey'&&(checkPassed(this.s,d,'survey')||trailComplete(this.s,d.chain)),trail=d.chain&&trailById(d.chain),help=!!trail&&trail.clues.slice(0,2).every(c=>hasClue(this.s,c.id));
  return {mode:prepared?'advantage':'normal',modifiers:skillModifiers(TREASURE_CHECKS[id].skill),helpDie:false,helpLabel:help?T('help'):null};
 }
 canCheck(id:string):boolean {
  const check=treasureCheck(id);if(!check||check.method==='spot')return false;const {chest:d,method}=check,r=this.s.treasure?.chests[d.id];
  return this.accessible(d)&&!!r?.foundBy&&!r.opened&&!r.draw&&(!d.sealed||trailComplete(this.s,d.chain))&&!(this.s.dice.records[id]?.committed)&&(method!=='force'||d.breakable)&&(method!=='disarm'||d.trap&&checkPassed(this.s,d,'survey')&&trapState(this.s,d)==='armed');
 }
 consumeFirstRoll(id:string):boolean {
  const check=treasureCheck(id);if(!check)return true;if(!this.canCheck(id))return false;
  if(check.method==='lock'){if(!this.t.tools){this.notice('noTools');return false;}this.t.tools--;this.host.changed();}return true;
 }
 private show(id:string,title:string,body:string,options:[string,string][]){this.s.dialogue={id:'treasure:'+id,speaker:title,text:body,options:options.map(([id,label])=>({id,label}))};this.host.changed();}
 private sealed(d:ChestDef){return !!d.sealed&&!trailComplete(this.s,d.chain);}
 chestView():TreasureChestView|null {
  const s=this.s,dialogue=s.dialogue;
  if(!dialogue?.id.startsWith('treasure:'))return null;
  const d=chestById(dialogue.id.slice(9)),r=d&&s.treasure?.chests[d.id];if(!d||!r?.foundBy)return null;
  const trail=d.chain&&trailById(d.chain),stage=dialogue.options.some(o=>o.id==='reveal')?'roll':r.opened?'loot':r.draw?'choice':'ready';
  const rolls=r.draw?.rolls??[];
  const gems=r.opened&&s.gems.transactions.find(t=>t.kind==='loot'&&t.source===chestSource(d.id));
  return {chest:d,title:chestName(d),story:trail?T(trail.name):T('lore'),clues:trail?{found:trail.clues.filter(c=>hasClue(s,c.id)).length,total:trail.clues.length}:null,sealed:this.sealed(d),
   ...(d.blueprint?{blueprintText:blueprintResultText(s,d.blueprint)}:{}),
   stage,rolls,score:rolls.length?Math.max(...rolls):null,choiceIndex:r.draw?.index??0,
   pair:chestDiceCount(d.tier,hasLuckyRing(s.equipment))===2,reward:stage==='loot'||stage==='choice'?materialReward(s.seed,d,r):null,duplicate:r.duplicate,left:r.left,
   heldGold:Math.min(this.heldGold.get(r)??0,pendingGold(s)),pendingBank:gems?s.gems.pendingSources?.[gems.request]:undefined,pendingGems:!!gems&&Object.keys(s.gems.pendingSources?.[gems.request]??{}).length>0,options:dialogue.options};
 }
 private chestMenu(d:ChestDef){
  const r=this.record(d);if(!r.foundBy){this.show(d.id,T('trace'),T('traceBody')+(this.sealed(d)?'\n'+T('chainGate'):''),[...(!this.sealed(d)?[['search',T('search')] as [string,string]]:[]),['leave',T('leave')]]);return;}
  if(d.blueprint){
   const options:[string,string][]=[];
   if(!r.opened)options.push(['recover-blueprint',T('blueprintOpen')]);
   else if(remainingTreasure(r))options.push(['claim',T('claim')]);
   options.push(['leave',T(r.opened?'returnExplore':'leave')]);
   this.show(d.id,chestName(d),blueprintResultText(this.s,d.blueprint),options);return;
  }
  if(r.opened){this.show(d.id,T('result'),T('opened')+(remainingTreasure(r)?'\n'+T('pending'):''),[...(remainingTreasure(r)?[['claim',T('claim')] as [string,string]]:[]),['leave',T('returnExplore')]]);return;}
  if(r.draw){
   const n=choiceCount(chestPrize(d.tier,Math.max(...r.draw.rolls),r.level,d.chapter),r.draw);
   const options:[string,string][]=[['take-chest',T(n>1?'takeChest':'claim')]];
   if(n>1)options.push(['next-chest',T('nextChest',{i:r.draw.index+1,n})]);
   options.push(['leave',T('leave')]);this.show(d.id,chestName(d),'',options);return;
  }
  const options:[string,string][]=[];
  if(!this.sealed(d))options.push(['roll-open',T('rollOpen')]);options.push(['leave',T('leave')]);
  this.show(d.id,chestName(d),T(this.sealed(d)?'chainGate':'lore'),options);
 }
 interact(o:InteractionDef):void {
  if(o.action==='treasure_clue'){
   const trail=TREASURE_TRAILS.find(t=>t.clues.some(c=>c.id===o.eventId)),index=trail?.clues.findIndex(c=>c.id===o.eventId)??-1;if(!trail||index<0||!this.visible(o))return;
   if(trail.riddle&&index===1&&!hasClue(this.s,trail.clues[index].id))this.ask(trail);
   else this.readClue(trail,index);
   return;
  }
  const d=chestById(o.eventId??'');if(d&&this.visible(o)&&this.accessible(d))this.chestMenu(d);
 }
 private readClue(trail:TreasureTrail,index:number){
   const clue=trail.clues[index];if(!hasClue(this.s,clue.id)){this.s.receipts[clueKey(clue.id)]=true;this.host.changed();this.host.emit('quest',T('clueRead'),{id:clue.id});}
   const d=chestById(trail.chest)!;if(trailComplete(this.s,trail.id))this.found(d,'clues');
   const artifact=isArtifactTrail(trail),progress=artifact?'\n\n'+T('artifactProgress',{found:trail.clues.filter(item=>hasClue(this.s,item.id)).length,total:trail.clues.length}):'';
   this.show('clue:'+clue.id,T(clue.name),T(clue.text)+progress,[['leave',T(artifact?'returnExplore':'leave')]]);return;
 }
 private ask(trail:TreasureTrail,retry=false){
  const puzzle=trail.riddle!,clue=trail.clues[1];
  this.show('riddle:'+trail.id,T(clue.name),(retry?T('roomWrong')+'\n':'')+T(puzzle.question),
   [['answer-0',T(puzzle.answers[0])],['answer-1',T(puzzle.answers[1])],['leave',T('leave')]]);
 }
 choose(dialogueId:string,action:string):void {
  const id=dialogueId.slice(9),s=this.s;if(action==='leave'){s.dialogue=null;this.host.changed();return;}
  if(id.startsWith('riddle:')){
   const trail=trailById(id.slice(7)),clue=trail?.clues[1];
   if(!trail?.riddle||!clue||s.dialogue?.id!==dialogueId||s.area!==clue.area||!this.host.safe()||s.status==='dead'
      ||!hasClue(s,trail.clues[0].id)||hasClue(s,clue.id)||distance(s.player,clue.at)>1.35||!this.host.visible(s.player,clue.at)){
    s.dialogue=null;this.notice('unavailable');return;
   }
   if(action==='answer-'+trail.riddle.correct)this.readClue(trail,1);
   else this.ask(trail,true);
   return;
  }
  const d=chestById(id);if(!d||!this.accessible(d)){this.notice('unavailable');return;}
  const r=this.record(d);
  if(d.blueprint){
   if(action==='recover-blueprint')this.open(d,'key');
   else if(action==='claim'&&r.opened){this.collect(d,r);this.chestMenu(d);}
   return;
  }
  if(action==='search'&&!r.foundBy&&!this.sealed(d)){this.found(d,'search');this.chestMenu(d);return;}
  if(action==='reveal'&&r.draw){this.chestMenu(d);return;}
  if(r.draw&&!r.opened&&r.method){
   if(action==='next-chest'){
    const n=choiceCount(chestPrize(d.tier,Math.max(...r.draw.rolls),r.level,d.chapter),r.draw);
    r.draw.index=(r.draw.index+1)%n;this.chestMenu(d);
   }else if(action==='take-chest')this.settle(d,r,r.method);
   return;
  }
  if(action==='claim'&&r.opened){this.collect(d,r);this.chestMenu(d);return;}
  if(action==='roll-open')this.open(d,'roll');
 }
 private hitTrap(d:ChestDef){if(!d.trap||checkPassed(this.s,d,'disarm'))return;const damage=Math.min(Math.max(0,this.s.player.hp-1),Math.max(1,Math.floor(this.s.player.maxHp*TREASURE_POLICY.trapHpFraction)));this.s.player.hp-=damage;this.host.changed();this.host.emit('reward',T('trapHit',{damage}));}
 finishCheck(id:string):void {
  const check=treasureCheck(id);if(!check)return;const {chest:d,method}=check,record=this.s.dice.records[id],roll=record?.rolls[record.rolls.length-1];if(!roll||!record.committed)return;
  if(method==='lock'&&roll.critical==='success')this.t.tools++;
  if(method==='disarm'&&!roll.success)this.hitTrap(d);
  if((method==='lock'||method==='force')&&roll.success){this.open(d,method);return;}
  this.chestMenu(d);this.host.changed();
 }
 cancelCheck(id:string){const check=treasureCheck(id);if(check)this.chestMenu(check.chest);}
 private open(d:ChestDef,method:ChestOpening){
  const s=this.s,r=this.record(d);if(r.opened||r.draw||!r.foundBy||this.sealed(d)||!this.accessible(d))return;
  if(method==='key'&&!trailComplete(s,d.chain))return;
  if(d.blueprint){
   if(method!=='key')return;
   r.opened=true;r.method=method;s.receipts[chestSource(d.id)+':opened']=method;
   const reward=chestReward(s.seed,d,r);
   r.left={iron:reward.iron,runes:reward.runes,cores:reward.cores,healthPotions:reward.healthPotions};
   this.collect(d,r);this.host.emit('reward',blueprintResultText(s,d.blueprint),{id:d.id});
   this.chestMenu(d);return;
  }
  if(method==='kit'&&!this.t.kits){this.notice('noKits');return;}
  if((method==='lock'||method==='force')&&!checkPassed(s,d,method))return;
  const rolls=mapChestRolls(s.seed,d.id,chestDiceCount(d.tier,hasLuckyRing(s.equipment))===2);
  const prize=chestPrize(d.tier,Math.max(...rolls),r.level,d.chapter);
  r.draw=lockChestDraw(s,prize,rolls,reservedChestItems(s));r.method=method;
  this.host.changed();
  if(choiceCount(prize,r.draw)===1){
   if(!this.settle(d,r,method))return;
  }
  if(method==='roll')this.show(d.id,chestName(d),'',[['reveal',T('reveal')]]);
  else if(!r.opened)this.chestMenu(d);
 }
 private settle(d:ChestDef,r:ChestRecord,method:ChestOpening){
  if(r.opened||!r.draw)return false;
  const s=this.s,reward=chestReward(s.seed,d,r);
  if(Object.keys(reward.bank).length&&s.gems.transactions.length>=GEM_POLICY.ledgerLimit){this.notice('ledgerFull');this.chestMenu(d);return;}
  const item=reward.item,duplicate=!!item&&equipmentDropBlocked(s,item),source=chestSource(d.id),armed=method!=='roll'&&trapState(s,d)==='armed';
  const total=materialReward(s.seed,d,{...r,duplicate});
  if(total.gold>GOLD_PENDING_LIMIT-pendingGold(s)){this.notice('walletFull');this.chestMenu(d);return;}
  r.opened=true;r.method=method;r.duplicate=duplicate;s.receipts[source+':opened']=method;
  if(Object.keys(reward.bank).length&&!this.host.grantGems(source)){r.opened=false;r.duplicate=false;delete s.receipts[source+':opened'];this.notice('ledgerFull');return;}
  if(method==='kit')this.t.kits--;if(armed)this.hitTrap(d);
  const received=creditGold(s,total.gold);this.heldGold.set(r,total.gold-received);
  r.left={iron:total.iron,runes:total.runes,cores:total.cores,healthPotions:total.healthPotions};
  if(item&&!duplicate)this.host.grant(item,source);
  for(const [key,units]of Object.entries(reward.bank))this.host.emit('reward',T('gemReceived',{tier:gemLevelName(Number(key.split(':')[1])),stat:GEM_STAT_NAMES[key.split(':')[0] as GemStat],count:units/5}));
  if(duplicate)this.host.emit('reward',T('duplicate',{gold:duplicateGold(materialReward(s.seed,d,{...r,duplicate:false}).gold)}));
  this.collect(d,r);this.host.emit('reward',T('received',{name:chestName(d),gold:total.gold,iron:total.iron,runes:total.runes,cores:total.cores}),{id:d.id});
  if(method==='roll')this.chestMenu(d);
  else {s.dialogue=null;this.host.changed();}
  return true;
 }
 private collect(d:ChestDef,r:ChestRecord){
  for(const key of Object.keys(r.left) as (keyof ChestRecord['left'])[]){const cap=key==='healthPotions'?SUPPLIES.SUPPLY_HEALTH.capacity:9999,take=Math.min(r.left[key],Math.max(0,cap-this.s.player[key]));this.s.player[key]+=take;r.left[key]-=take;}
  if(remainingTreasure(r))this.host.emit('reward',T('pending'),{id:d.id});this.host.changed();
 }
}

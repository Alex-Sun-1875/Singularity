import {Node,Texture2D} from 'cc';
import type {GameSession} from '../core/GameSession';
import {gameResources} from '../shared/assets/GameResources';
import {hairstyleCardArt,PREPARATION_SKINS,PREPARATION_DESIGN as D} from '../shared/ui/PreparationTheme';
import {UI_FRAME_LAYOUT,UI_START_MENU} from '../shared/ui/UiChrome';
import {GOLD_ROW_FRAME,UiSkin} from '../shared/ui/UiSkin';
import {COMBAT_SKILL_LIST} from '../data/combat/PureSkills';
import {COMBAT_LOADOUTS} from '../progression/common/CombatLoadouts';
import {COMBAT_SKILL_ICONS} from '../combat/runtime/CombatSkillIcons';
import {ResidentCache,type Retention} from '../shared/assets/ResidentCache';
import {AtlasUi} from '../shared/ui/AtlasUi';
import {regionIllustration} from '../navigation/runtime/MapPanel';
import {EquipmentArt} from '../equipment/runtime/EquipmentArt';
import {REWARD_RIM,rewardArt} from '../shared/ui/RewardAtlas';
import {WELCOME_STACKS} from '../data/treasure/WelcomeChests';
import {SPIRIT_PORTRAITS} from '../pets/runtime/SpiritSheet';
import {chestArt} from '../treasure/runtime/ChestArt';
import {chestTiers} from '../treasure/common/BackpackChests';
import {backpackEntryArt,isBackpackPage} from '../equipment/runtime/EquipmentPanels';
import {backpackStockArtwork} from '../equipment/runtime/BackpackStock';
import {EQUIPMENT_SLOT_ICONS} from '../equipment/runtime/EquipmentPresentation';
import {EQUIPMENT} from '../data/equipment/Equipment';
import {shopProducts} from '../data/trading/Shops';
import {SUPPLIES} from '../data/equipment/Supplies';
import {gemArtworkPath} from '../gems/runtime/GemArtwork';
import {GEM_TIERS} from '../data/gems/Gems';
import {ACHIEVEMENT_ICONS} from '../achievements/runtime/AchievementPanel';
import {HAIRSTYLE_ICONS} from '../actors/runtime/Hairstyles';

const ROOT='ui/quiet-bronze/';
const skins=(names:RegExp)=>Object.entries(PREPARATION_SKINS).filter(([name])=>names.test(name)).map(([,skin])=>skin.asset);
const chrome=[...skins(/^(header|surface|logo|rule|active|shell-rule|button-dark|button-gold|badge-gold|badge-teal)$/),
 ...[D.artwork.coin,D.artwork.campfire,D.artwork.footerRule],
 UI_FRAME_LAYOUT.panelSkin,UI_FRAME_LAYOUT.panelMaterial,UI_FRAME_LAYOUT.capsuleSkin,
 'menu-pill-inset-v5','leather-inset-v8','rpg-forge-header-rule-v7',
 PREPARATION_SKINS['selection-row'].asset];
const dressingRoom=[...skins(/^dressing-(hero|room)$/),'opening-attire',...Object.values(HAIRSTYLE_ICONS).filter((path):path is string=>!!path)];
const characterSheetChrome=[...dressingRoom,'equipment/v3/field-kit-lining',...skins(/^(identity|plaque|card|attribute-row|attribute-.+|socket|worn-socket|empty-offhand|selection-inlay)$/),...Object.values(EQUIPMENT_SLOT_ICONS).map(id=>'ui/icons/'+id)];
const characterChrome=[...characterSheetChrome,'rpg-equipment-staff','rpg-equipment-bow','rpg-equipment-sword',
 ...['power','armor','criticalChance','speed'].map(id=>'rpg-stat-'+id+'-v3'),'ui/icons/attack','ui/icons/dash'];
const stockChrome=[...characterSheetChrome,'ui/icons/inventory'];
const backpackChrome=[...stockChrome,...skins(/^(socket-selected|worn-socket-selected)$/),
 ...['sword','bow','staff','head','chest','hands','feet','necklace','ring','offhand'].map(k=>'rpg-equipment-'+k)];
const equipmentChrome=[...backpackChrome,...skins(/^(scope|scope-active|categories|chip|card-selected|item-.+|stat-.+|info)$/),D.artwork.offhand,
 ...Object.values(D.artwork.mainWeaponIcons),D.artwork.familyPaintings.BOW];
const skillChrome=[...skins(/^(book-row|book-row-selected|locked-skill|card|card-selected|stat-.+|info)$/),
 'rpg-skill-rank-on-v6','rpg-skill-rank-off-v6'];
const appearanceChrome=[...dressingRoom,...skins(/^(book-row|book-row-selected)$/),...Object.keys(HAIRSTYLE_ICONS).map(hairstyleCardArt),
 'double-gold-toggle-track-v6','double-gold-toggle-thumb-v6'];
const allocationChrome=skins(/^(identity|side-tab|side-tab-selected|point-counter|skill-cost|step|smoke|crest-sword|info|stat-.+)$/);
const allocationAttributes=[...skins(/^attribute-.+$/),'rpg-stat-armor-v3','rpg-stat-criticalChance-v3'];
const allocationSkills=skins(/^(book-row|book-row-selected)$/);
const skillArt=(loadout:{activeSlots:readonly (string|null)[];ultimate:string|null})=>
 [...loadout.activeSlots,loadout.ultimate].filter(id=>id&&COMBAT_SKILL_ICONS[id]).map(id=>'ui/combat-relief/'+COMBAT_SKILL_ICONS[id]);
// Profession cards can be switched in place, without another page transition.
const professionChrome=[...dressingRoom,...skins(/^(identity|card|card-selected|info|stat-power|smoke)$/),
 ...Object.values(D.artwork.familyPaintings),...Object.values(D.artwork.mainWeaponIcons),...Object.values(COMBAT_LOADOUTS).flatMap(skillArt)];
// Workshop-only art is prepared at page entry, rather than increasing the
// whole journey's startup set. Its dark selected labels need the gold plate.
const workshopChrome=[...skins(/^(book-row|book-row-selected)$/),'rpg-anvil-v2','rpg-approved-sword-v3','rpg-stat-power-v3',
 ...['tab-gold','tab-dark','header-rule','confirm','list-rule','list-underline',
 'approved-room','anvil','name-rule','stamp','rule','heading-rule','arrow',
 'stage','limit','coin','iron'].map(id=>'rpg-forge-'+id+'-v7')];
const workshopPage=(menu:string)=>menu.startsWith('forge')||menu==='gems'||menu.startsWith('gems:');
const iconPath=(id:string)=>'ui/combat-relief/'+COMBAT_SKILL_ICONS[id];
const gemImages=GEM_TIERS.map(tier=>gemArtworkPath(tier));
const textureBytes=(texture:Texture2D)=>texture.getGFXTexture()?.size??0;
// This limit covers decoded page textures only. Equipment frames have a separate entry limit.
const PAGE_TEXTURE_BUDGET=24*1024*1024;

// A missing optional image must not reveal the page while its other images are still loading.
async function finishPage(loads:Promise<unknown>[]){
 const results=await Promise.allSettled(loads);
 for(const result of results)if(result.status==='rejected')throw result.reason;
}

/** Warm the same texture sources the renderer uses. Only shared controls are pinned. */
export class PreparationResources {
 private readonly textures=new ResidentCache<Texture2D>(textureBytes,t=>t.decRef(),PAGE_TEXTURE_BUDGET);
 private readonly owners=new ResidentCache<Node>(()=>1,owner=>owner.destroy(),48);
 private readonly root=new Node('PreparedPages');
 private suspendedUntil=0;
 private destroyed=false;
 constructor(parent:Node){parent.addChild(this.root);}
 get canPredict(){return !this.destroyed&&Date.now()>=this.suspendedUntil;}
 private preloadTextures(ids:readonly string[],tier:Retention,priority?:number){
  const paths=new Set(ids.map(id=>UiSkin.texturePath(id.includes('/')?id:ROOT+id)));
  return finishPage(Array.from(paths,path=>this.textures.acquire(path,tier,()=>new Promise<Texture2D>((resolve,reject)=>{
   gameResources.load(path,Texture2D,(error,texture)=>{
    if(error)reject(error);else{texture.addRef();resolve(texture);}
   },priority);
  }))));
 }
 private frames(key:string,tier:Retention,load:(owner:Node)=>Promise<unknown>){
  return this.owners.acquire(key,tier,async()=>{
   if(this.destroyed)throw Error('Page owner disposed');
   const owner=new Node(key);this.root.addChild(owner);
   try{await load(owner);return owner;}catch(error){owner.destroy();throw error;}
  });
 }
 preloadCommon(priority?:number){return this.preloadTextures(chrome,'common',priority);}
 private preloadSkills(family:string,priority?:number){
  const icons=COMBAT_SKILL_LIST.filter(s=>s.style===family&&COMBAT_SKILL_ICONS[s.id]).map(s=>iconPath(s.id));
  return this.preloadTextures(icons,'predicted',priority);
 }
 async family(_game:GameSession,family:string){
  if(!['WAR','BOW','FIR','THU','COM'].includes(family))return;
  await finishPage([this.preloadSkills(family),this.preloadTextures(['rpg-profession-'+(family==='COM'?'war':family.toLowerCase())+'-v1'],'predicted')]);
 }
 needs(menu:string){return isBackpackPage(menu)||menu.startsWith('gifts:')||['journal','attributes','appearance','equipment-catalog','profession','checks','achievements','shop','shop-categories'].includes(menu)||menu.startsWith('shop:')||menu.startsWith('shop-item:')||menu.startsWith('allocation:')||menu.startsWith('allocation-skill:')||workshopPage(menu);}
 title(){
  const {title,subtitle,rule,primary,secondary}=UI_START_MENU;
  return this.frames('Title','occasional',owner=>finishPage([title,subtitle,rule,primary,secondary].map(id=>UiSkin.frame(ROOT+id,0,owner))))
   .catch(error=>console.warn('[Chapter] Title artwork unavailable',error));
 }
 characterSheet(game:GameSession,priority?:number){
  return finishPage([this.preloadCommon(priority),this.preloadTextures([...characterChrome,...skillArt(game.state.combat)],'frequent',priority),this.preloadOwned(game,[])]);
 }
 commissions(priority?:number){
  return this.preloadTextures(['contract-sweep-v1','contract-trail-v1','contract-watch-v1','guild-hunt-v1','guild-wanted-v1'],'predicted',priority);
 }
 workshop(){return this.preloadTextures(workshopChrome,'occasional',-1);}
 atlas(area:string,priority?:number){return this.atlasArtwork(regionIllustration(area),priority);}
 atlasArtwork(path:string,priority?:number){
  return finishPage([AtlasUi.load(),this.preloadTextures([path],'predicted',priority)]);
 }
 async page(game:GameSession,menu:string,merchant='',priority?:number){
  if(menu==='attributes')return this.characterSheet(game,priority);
  if(menu.startsWith('gifts:')){
   // Share the in-flight frames with the throw. Direct batch opens and revisits
   // keep the preceding page covered until the same artwork is available.
   const id=menu.split(':')[1],pets=WELCOME_STACKS.find(stack=>stack.id===id)?.category==='spiritBox';
   const art=[REWARD_RIM,rewardArt('vault'),ROOT+'leather-inset-v8',ROOT+UI_START_MENU.primary,ROOT+UI_START_MENU.secondary];
   return finishPage([
    this.frames('ChestReceipt','predicted',owner=>finishPage(art.map(path=>UiSkin.frame(path,0,owner)))),
    this.preloadTextures(pets?[SPIRIT_PORTRAITS]:gemImages,'predicted',priority),
   ]);
  }
  const backpack=menu==='inventory'||menu==='equipment'?backpackEntryArt(game):undefined;
  const stock=menu==='inventory-supplies'||menu==='inventory-materials'||menu==='inventory-maps';
  const workshop=workshopPage(menu),shop=menu.startsWith('shop');
  const skills=menu==='checks'||menu==='allocation:skills'||menu.startsWith('allocation-skill:');
  const tier:Retention=workshop||shop||menu==='achievements'?'occasional':stock||backpack&&!backpack.inspecting?'frequent':'predicted';
  const art:string[]=[];
  if(backpack)art.push(...(backpack.inspecting?equipmentChrome:backpackChrome));
  else if(menu==='inventory-maps')art.push(...stockChrome,rewardArt('map'),
   ...chestTiers.flatMap(t=>[chestArt(t,false),chestArt(t,true)]));
  else if(menu.startsWith('inventory-chests'))art.push('ui/icons/inventory','guide-paw-v1',gemArtworkPath(1),
   ...skins(/^(socket|socket-selected|selection-inlay|crest-sword|dressing-room)$/),...chestTiers.flatMap(t=>[chestArt(t,false),chestArt(t,true)]));
  else if(stock)art.push(...stockChrome,...backpackStockArtwork(menu==='inventory-materials'));
  else if(menu==='appearance')art.push(...appearanceChrome);
  else if(menu==='profession')art.push(...professionChrome);
  else if(menu==='checks')art.push(...skillChrome,D.skillPainting.paths[game.state.combat.family]);
  else if(menu==='achievements')art.push(...ACHIEVEMENT_ICONS);
  else if(menu.startsWith('allocation:'))art.push(...allocationChrome,...(skills?[...allocationSkills,'rpg-profession-'+game.state.combat.family.toLowerCase()+'-v1']:allocationAttributes));
  else if(menu==='journal')art.push(GOLD_ROW_FRAME);
  else if(menu!=='equipment-catalog')art.push(...equipmentChrome);
  if(workshop)art.push(...workshopChrome);
  if(menu==='gems'||menu.startsWith('gems:'))art.push(...gemImages);
  const loads=[this.preloadCommon(priority),this.preloadTextures(art,tier,priority)];
  if(shop)loads.push(this.preloadShop(merchant));
  if(skills)loads.push(this.preloadSkills(game.state.combat.family,priority));
  if(backpack||stock||workshop)loads.push(this.preloadOwned(game,workshop?undefined:backpack?.items??[]));
  return finishPage(loads);
 }
 private preloadShop(merchant:string){
  const products=shopProducts(merchant);
  return finishPage([
   this.preloadTextures(products.flatMap(p=>p.supply?[SUPPLIES[p.supply].groundArt]:p.kind==='gem'?[gemArtworkPath(p.tier!)]:[]),'occasional'),
   this.preloadItems(products.flatMap(p=>p.item?[p.item]:[]),'occasional')
  ]);
 }
 private preloadItems(ids:string[],tier:Retention){
  return finishPage(Array.from(new Set(ids)).filter(id=>EQUIPMENT[id]).map(id=>
   this.frames('Item:'+id,tier,owner=>EquipmentArt.preloadItems([EQUIPMENT[id]],owner))));
 }
 private preloadOwned(game:GameSession,visible?:string[]){
  const worn=Object.values(game.state.equipment).flat().filter((id):id is string=>typeof id==='string');
  const items=visible??Object.keys(game.state.inventory).filter(id=>game.state.inventory[id]>0);
  return finishPage([this.preloadItems(worn,'frequent'),this.preloadItems(items,visible?'frequent':'occasional')]);
 }
 trim(pressure=false){
  if(pressure)this.suspendedUntil=Date.now()+30_000;
  this.textures.trim(pressure);this.owners.trim(pressure);
 }
 inspect(){
  let commonTextures=0,commonTextureBytes=0,skillIcons=0,ownedEquipmentIcons=0,workshopReady=false;
  const tiers={common:0,frequent:0,predicted:0,occasional:0};
  this.textures.forEach((texture,path,tier)=>{
   commonTextures++;const bytes=textureBytes(texture);commonTextureBytes+=bytes;tiers[tier]+=bytes;
   if(path.startsWith('ui/combat-relief/'))skillIcons++;
   if(path.endsWith('/rpg-forge-approved-room-v7/texture'))workshopReady=true;
  });
  this.owners.forEach((_,key)=>{if(key.startsWith('Item:'))ownedEquipmentIcons++;});
  return {commonTextures,commonTextureBytes,workshopReady,skillIcons,skillReady:skillIcons>0,ownedEquipmentIcons,tiers,budget:this.textures.budget};
 }
 destroy(){this.destroyed=true;this.owners.destroy();this.textures.destroy();this.root.destroy();}
}

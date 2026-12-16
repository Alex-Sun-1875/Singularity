import {Node,Texture2D} from 'cc';
import type {GameSession} from '../core/GameSession';
import {gameResources} from '../shared/assets/GameResources';
import {PREPARATION_SKINS,PREPARATION_DESIGN as D} from '../shared/ui/PreparationTheme';
import {UI_FRAME_LAYOUT} from '../shared/ui/UiChrome';
import {UiSkin} from '../shared/ui/UiSkin';
import {COMBAT_SKILL_LIST} from '../data/combat/PureSkills';
import {preloadCombatSkillIcons} from '../progression/runtime/SkillBook';
import {EquipmentArt} from '../equipment/runtime/EquipmentArt';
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
const chrome=[...skins(/^(header|surface|logo|rule|active|shell-rule|button-dark|button-gold|badge-gold|badge-teal)$/),D.frame.asset,
 ...[D.artwork.coin,D.artwork.campfire,D.artwork.footerRule],
 UI_FRAME_LAYOUT.panelSkin,UI_FRAME_LAYOUT.panelMaterial,UI_FRAME_LAYOUT.capsuleSkin,
 'menu-pill-inset-v5'];
const dressingRoom=skins(/^dressing-(hero|room)$/);
const characterSheetChrome=[...dressingRoom,...skins(/^(plaque|card|attribute-row|attribute-.+|socket|worn-socket|empty-offhand|selection-inlay)$/),...Object.values(EQUIPMENT_SLOT_ICONS).map(id=>'ui/icons/'+id)];
const characterChrome=[...characterSheetChrome,
 ...['power','armor','criticalChance','speed'].map(id=>'rpg-stat-'+id+'-v3'),'ui/icons/attack','ui/icons/dash'];
const equipmentChrome=[...characterSheetChrome,...skins(/^(identity|socket|socket-selected|worn-socket-selected|scope|scope-active|categories|chip|card-selected|item-.+|inspect-.+|stat-.+|info|empty-offhand)$/),D.artwork.offhand,
 ...Object.values(D.artwork.mainWeaponIcons),D.artwork.familyPaintings.BOW,
 ...['sword','bow','staff','head','chest','hands','feet','necklace','ring','offhand'].map(k=>'rpg-equipment-'+k)];
const stockChrome=[...characterSheetChrome,...skins(/^identity$/),'equipment/v3/field-kit-lining'];
const skillChrome=[...skins(/^(book-row|book-row-selected|locked-skill|card|card-selected|stat-.+|info)$/),
 'rpg-skill-rank-on-v6','rpg-skill-rank-off-v6'];
const appearanceChrome=[...dressingRoom,...skins(/^(book-row|book-row-selected)$/),'opening-attire','opening-collar',...Object.values(HAIRSTYLE_ICONS).filter((path):path is string=>!!path)];
const allocationChrome=skins(/^(identity|side-tab|side-tab-selected|point-counter|skill-cost|step|smoke|crest-sword|info|stat-.+)$/);
const professionChrome=[...dressingRoom,...skins(/^(identity|card|card-selected|info)$/),...Object.values(D.artwork.familyPaintings),...Object.values(D.artwork.mainWeaponIcons)];
// Workshop-only art is prepared at page entry, rather than increasing the
// whole journey's startup set. Its dark selected labels need the gold plate.
const workshopChrome=[...skins(/^(book-row|book-row-selected)$/),'rpg-anvil-v2','rpg-approved-sword-v3','rpg-stat-power-v3',
 ...['tab-gold','tab-dark','header-rule','confirm','list-rule','list-underline',
 'approved-room','anvil','name-rule','stamp','rule','heading-rule','arrow',
 'stage','limit','coin','iron'].map(id=>'rpg-forge-'+id+'-v7')];
const workshopPage=(menu:string)=>menu.startsWith('forge')||menu==='gems'||menu.startsWith('gems:');
type PreparedSkills={owner:Node;pending:Promise<void>;count:number;ready:boolean};

/** Warm the actual UiSkin texture sources without leasing drawable frames. */
export class PreparationResources {
 private gemArt:Promise<void>|undefined;
 private common:Promise<void>|undefined;private textures=new Set<Texture2D>();private destroyed=false;
 private textureLoads=new Map<string,Promise<void>>();
 private workshop:Promise<void>|undefined;private workshopReady=false;
 private skills=new Map<string,PreparedSkills>();
 private itemOwner:Node|undefined;private itemKey='';private itemPending:Promise<void>|undefined;
 private shopOwner:Node|undefined;private shopKey='';private shopPending:Promise<void>|undefined;
 private readonly root=new Node('PreparedPages');
 constructor(parent:Node){parent.addChild(this.root);}
 private owner(name:string){const owner=new Node(name);this.root.addChild(owner);return owner;}
 private preloadTextures(ids:readonly string[],priority?:number){
  return Promise.all(Array.from(new Set(ids.map(id=>UiSkin.texturePath(id.includes('/')?id:ROOT+id)))).map(path=>{
   const existing=this.textureLoads.get(path);if(existing)return existing;
   const pending=new Promise<void>((resolve,reject)=>gameResources.load(path,Texture2D,(error,texture)=>{
   if(error){reject(error);return;}if(!this.destroyed&&!this.textures.has(texture)){texture.addRef();this.textures.add(texture);}resolve();
   },priority));this.textureLoads.set(path,pending);void pending.catch(()=>{if(this.textureLoads.get(path)===pending)this.textureLoads.delete(path);});return pending;
  })).then(()=>{});
 }
 preloadCommon(priority?:number){return this.common??=this.preloadTextures(chrome,priority).catch(error=>{this.common=undefined;throw error;});}
 private preloadWorkshop(){return this.workshop??=this.preloadTextures(workshopChrome).then(()=>{if(!this.destroyed)this.workshopReady=true;}).catch(error=>{this.workshop=undefined;throw error;});}
 preloadSkills(game:GameSession,family:string=game.state.combat.family){
  const existing=this.skills.get(family);if(existing)return existing.pending;
  const ids=COMBAT_SKILL_LIST.filter(s=>s.style===family).map(s=>s.id),owner=this.owner('PreparedSkillIcons:'+family);
  const entry:PreparedSkills={owner,pending:Promise.resolve(),count:ids.length,ready:false};
  entry.pending=preloadCombatSkillIcons(ids,owner).then(()=>{entry.ready=true;},error=>{if(this.skills.get(family)===entry)this.skills.delete(family);owner.destroy();throw error;});
  this.skills.set(family,entry);return entry.pending;
 }
 /** A newly selected family is prepared before replacing the complete current page. */
 async family(game:GameSession,family:string){if(!['WAR','BOW','FIR','THU','COM'].includes(family))return;await Promise.all([this.preloadSkills(game,family),this.preloadTextures(['rpg-profession-'+(family==='COM'?'war':family.toLowerCase())+'-v1'])]);}
 needs(menu:string){return isBackpackPage(menu)||['attributes','appearance','equipment-catalog','profession','checks','achievements','shop','shop-categories'].includes(menu)||menu.startsWith('shop:')||menu.startsWith('shop-item:')||menu.startsWith('allocation:')||menu.startsWith('allocation-skill:')||workshopPage(menu);}
 async page(game:GameSession,menu:string,merchant=''){
  const backpack=menu==='inventory'||menu==='equipment';
  const stock=menu==='inventory-supplies'||menu==='inventory-materials';
  const art=stock?[...stockChrome,...backpackStockArtwork(menu==='inventory-materials')]:menu==='attributes'?characterChrome:menu==='appearance'?appearanceChrome:menu==='equipment-catalog'?[]:menu==='profession'?professionChrome:menu==='checks'?skillChrome:menu==='achievements'?ACHIEVEMENT_ICONS:menu.startsWith('allocation:')?[...allocationChrome,...(menu==='allocation:skills'?[...skillChrome,'rpg-profession-'+game.state.combat.family.toLowerCase()+'-v1']:characterChrome)]:equipmentChrome;
  await Promise.all([this.preloadCommon(),this.preloadTextures(art),...(workshopPage(menu)?[this.preloadWorkshop()]:[]),
   ...(menu.startsWith('shop')?[this.preloadShop(merchant)]:[]),
   ...(menu==='gems'||menu.startsWith('gems:')?[this.preloadGemArtwork()]:[]),
   ...(menu==='checks'?[this.preloadTextures([D.skillPainting.paths[game.state.combat.family]])]:[]),
   ...(menu==='checks'||menu==='allocation:skills'||menu.startsWith('allocation-skill:')?[this.preloadSkills(game)]:[]),
   ...(menu==='attributes'||backpack||stock||menu==='profession'||workshopPage(menu)?[this.preloadOwned(game,menu==='attributes'||backpack||stock,backpack?backpackEntryArt(game):[])]:[])]);
 }
 private preloadGemArtwork(){return this.gemArt??=Promise.all(GEM_TIERS.map(tier=>UiSkin.frame(gemArtworkPath(tier),0,this.root))).then(()=>{}).catch(error=>{this.gemArt=undefined;throw error;});}
 private async preloadShop(merchant:string){
  const products=shopProducts(merchant),key=merchant;
  if(key!==this.shopKey){const previous=this.shopOwner,owner=this.owner('PreparedShopGoods');this.shopOwner=owner;this.shopKey=key;
   this.shopPending=Promise.all([EquipmentArt.preloadItems(products.filter(p=>p.item).map(p=>EQUIPMENT[p.item!]),owner),...products.filter(p=>p.supply).map(p=>UiSkin.frame(SUPPLIES[p.supply!].groundArt,0,owner)),...Array.from(new Set(products.filter(p=>p.kind==='gem').map(p=>gemArtworkPath(p.tier!)))).map(path=>UiSkin.frame(path,0,owner))]).then(()=>{previous?.destroy();},error=>{previous?.destroy();if(this.shopOwner===owner)this.shopKey='';owner.destroy();throw error;});
  }
  await this.shopPending;
 }
 private async preloadOwned(game:GameSession,partial=false,visible:string[]=[]){
   const owned=partial?visible:Object.keys(game.state.inventory).filter(id=>game.state.inventory[id]>0);
   const ids=Array.from(new Set([...owned,...Object.values(game.state.equipment).flat().filter((id):id is string=>typeof id==='string')])).filter(id=>EQUIPMENT[id]).sort(),key=ids.join('|'),loaded=new Set(this.itemKey.split('|'));
   if(partial&&!visible.length&&this.itemOwner&&ids.every(id=>loaded.has(id)))return this.itemPending;
   if(this.itemKey!==key){const previous=this.itemOwner,owner=this.owner('PreparedOwnedEquipment');this.itemOwner=owner;this.itemKey=key;this.itemPending=EquipmentArt.preloadItems(ids.map(id=>EQUIPMENT[id]),owner).then(()=>{previous?.destroy();},error=>{previous?.destroy();if(this.itemOwner===owner)this.itemKey='';owner.destroy();throw error;});}
   await this.itemPending;
 }
 inspect(){return {commonTextures:this.textures.size,commonTextureBytes:Array.from(this.textures).reduce((n,t)=>n+(t.getGFXTexture()?.size??0),0),workshopReady:this.workshopReady,skillIcons:Array.from(this.skills.values()).reduce((n,s)=>n+s.count,0),skillReady:Array.from(this.skills.values()).some(s=>s.ready),ownedEquipmentIcons:this.itemKey?this.itemKey.split('|').length:0};}
 destroy(){this.destroyed=true;this.workshopReady=false;this.root.destroy();this.skills.clear();for(const texture of this.textures)texture.decRef();this.textures.clear();this.textureLoads.clear();}
}

import {Label,type Color,type Node} from 'cc';
import type {Hud} from '../../app/Hud';
import {RESOURCE_RULES} from '../../combat/common/ClassResource';
import {COMBAT_BALANCE} from '../../data/combat/CombatBalance';
import type {GameSession} from '../../core/GameSession';
import {MATERIAL_TIER_NAMES,materialName,materialStock} from '../../crafting/common/CultivationRewards';
import {GEM_STATS,GEM_TIERS,GEM_TIER_NAMES,GEM_STAT_NAMES,gemBankKey,gemName,gemValueText} from '../../data/gems/Gems';
import {gemText} from '../../gems/locales';
import {GEM_ATLAS,gemArtworkPath} from '../../gems/runtime/GemArtwork';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {SUPPLIES,SUPPLY_ICON_ANGLE} from '../../data/equipment/Supplies';
import {backpackCellQuantity,backpackSheet,renderBackpackGrid} from './EquipmentPanels';
import {backpackPropertyCard} from './EquipmentPropertyCard';

const IRON_ART='ui/quiet-bronze/rpg-iron-v3';
const SUPPLY_CATEGORIES=[['all','全部'],['health','生命'],['resource','资源']] as const;
const MATERIAL_CATEGORIES=[['all','全部'],['forge','锻材'],['stone','强化石'],['gem','宝石']] as const;
type StockItem={
 id:string;
 name:string;
 group:string;
 kind:string;
 count:number;
 image?:string;
 imageAngle?:number;
 caption?:string;
 capacity?:number;
 detail?:string;
};

export function backpackStockArtwork(materials:boolean):string[]{
 return materials?[IRON_ART,GEM_ATLAS]:Object.values(SUPPLIES).map(item=>item.groundArt);
}

function supplyItems(game:GameSession):StockItem[]{
 const healthPercent=COMBAT_BALANCE.potionHealthFraction*100,resourcePercent=RESOURCE_RULES.potionFraction*100;
 return Object.entries(SUPPLIES).map(([id,item])=>{
  const health=id==='SUPPLY_HEALTH';
  return {id,name:item.name,group:health?'health':'resource',kind:health?'生命补给':'职业补给',
   count:game.state.player[item.stock],capacity:item.capacity,image:item.groundArt,imageAngle:SUPPLY_ICON_ANGLE,
   detail:health?`恢复 ${healthPercent}% 最大生命，基础回复量至少 ${COMBAT_BALANCE.potionMinimumHealth} 点。`:`恢复 ${resourcePercent}% 最大职业资源，供使用该资源的职业使用。`};
 });
}

function materialItems(game:GameSession):StockItem[]{
 const s=game.state,p=s.player;
 const items:StockItem[]=[
  {id:'iron',name:'废铁',group:'forge',kind:'锻造材料',count:p.iron,image:IRON_ART,caption:'废铁',detail:'用于强化装备。'},
  {id:'runes',name:'符纹',group:'forge',kind:'锻造材料',count:p.runes,detail:'用于强化装备。'},
  {id:'cores',name:'锻造芯',group:'forge',kind:'锻造材料',count:p.cores,detail:'用于强化装备。'},
  ...GEM_TIERS.map(tier=>({id:'stone:'+tier,name:materialName(tier),group:'stone',kind:'强化材料',count:materialStock(s,tier),
   caption:`强化石\n${MATERIAL_TIER_NAMES[tier]}阶`,detail:'用于该阶装备强化。'})),
  {id:'shards',name:'宝石碎片',group:'gem',kind:'宝石材料',count:s.gems.shards},
  {id:'drills',name:'开孔材料',group:'gem',kind:'宝石材料',count:s.gems.drills,detail:'用于开启装备的宝石孔。'},
 ];
 for(const tier of GEM_TIERS)for(const stat of GEM_STATS){
  const count=s.gems.bank[gemBankKey(stat,tier)]??0;
  if(count)items.push({id:'gem:'+gemBankKey(stat,tier),name:gemName(tier),group:'gem',kind:GEM_STAT_NAMES[stat],count,
   image:gemArtworkPath(tier,stat),caption:GEM_STAT_NAMES[stat]+' '+GEM_TIER_NAMES[tier],
   detail:gemText('inventory.units',{count,gems:Math.floor(count/5),remaining:count%5})+'\n'+gemValueText(stat,tier)});
 }
 return items;
}

function mountStockArtwork(parent:Node,item:StockItem,size:number,x:number,y:number){
 if(!item.image)return;
 const {node}=UiSkin.sprite(parent,item.image,size,size);
 node.setRotationFromEuler(0,0,item.imageAngle??0);
 node.setPosition(x,y);
}

function showStockPropertyCard(ui:RpgPanel,inlay:Node,item:StockItem){
 const {card,inner,gap,place,maxHeight}=backpackPropertyCard(ui,inlay),u=ui.scale;
 const lineH=Math.max(18*u,ui.minFont*1.4),headH=4*lineH,bodyH=item.detail?3*lineH:0;
 const h=Math.min(maxHeight,headH+bodyH+12*u);
 place(h);
 const top=h/2,artSize=item.image?headH-12*u:0,nameW=inner-(item.image?artSize+gap:0);
 mountStockArtwork(card,item,artSize,(inner-artSize)/2,top-headH/2);
 const line=(value:string,y:number,size:number,color:Color)=>{
  const l=ui.text(card,value,(nameW-inner)/2,y,nameW,lineH,color,size*u);
  l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;
 };
 line(item.name,top-lineH,D.sheetDetail.title,C.goldLight);
 line(item.kind,top-2*lineH,13,C.muted);
 line(item.capacity?`库存 ${item.count} / ${item.capacity}`:`库存 ×${item.count}`,top-3*lineH,15,C.ink);
 if(item.detail){
  P.rule(ui,card,0,top-headH,inner/u);
  const body=ui.scroll(card,0,top-headH-(h-headH-12*u)/2-6*u,inner,h-headH-12*u,bodyH);
  ui.text(body,item.detail,0,-bodyH/2,inner,bodyH,C.ink,14*u);
 }
}

export function renderBackpackStock(hud:Hud,game:GameSession,materials:boolean){
 const categories=materials?MATERIAL_CATEGORIES:SUPPLY_CATEGORIES;
 const items=materials?materialItems(game):supplyItems(game);
 const render=(filter:string)=>{
  const ui=new RpgPanel(hud,game,materials?'packMaterials':'packSupplies','BackpackPanel',true),u=ui.scale;
  const {right,gridW,footerSpace}=backpackSheet(ui);
  const visible=filter==='all'?items:items.filter(item=>item.group===filter);
  renderBackpackGrid(ui,right,gridW,{
   name:materials?'Material':'Supply',categories,filter,select:render,items:visible,empty:'尚未收集',
   itemId:item=>'inventory-stock:'+item.id,quality:()=>'普通',
   inspect:(item,inlay)=>showStockPropertyCard(ui,inlay,item),
   decorate:(item,button,content,size,cell)=>{
    // Keep the upper point and rim clear of the quantity, even on three-digit stacks.
    const gem=item.group==='gem'&&!!item.image;
    const art=size*(gem ? .56 : item.caption ? .65 : .86);
    mountStockArtwork(content,item,art,0,(gem?0:item.caption?2:-2)*u);
    if(item.caption||!item.image){
     const captionY=item.image?-cell/2+(gem?9:10)*u:-4*u;
     const l=ui.text(button,item.caption??item.name,0,captionY,cell-7*u,item.image?16*u:32*u,C.ink,12*u);
     l.enableWrapText=!item.image&&!!item.caption;l.overflow=Label.Overflow.SHRINK;
     l.horizontalAlign=Label.HorizontalAlign.CENTER;l.enableOutline=true;l.outlineColor=C.dark;l.outlineWidth=2;
    }
    const count=item.count>9999?`${Math.floor(item.count/1000)/10}万`:String(item.count);
    backpackCellQuantity(ui,button,item.capacity?`${count}/${item.capacity}`:'×'+count,cell);
   },
  });
  const stock=materials?`材料 ${visible.filter(item=>item.count>0).length} 种`:`补给 ${visible.reduce((sum,item)=>sum+item.count,0)} 瓶`;
  ui.footer(stock,[{label:'人物详情',action:'attributes'},{back:true,label:'返回旅途',action:'close'}],undefined,footerSpace);
 };
 render('all');
}

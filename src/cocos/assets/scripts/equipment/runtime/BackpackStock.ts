import {Label} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {materialName,materialStock} from '../../crafting/common/CultivationRewards';
import {GEM_STATS,GEM_TIERS,GEM_STAT_NAMES,gemBankKey,gemName} from '../../gems/data/Gems';
import {gemText} from '../../gems/locales';
import {gemArtworkPath} from '../../gems/runtime/GemArtwork';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {SUPPLIES} from '../data/Supplies';

type StockRow={name:string;quantity:string;image?:string};

function stockColumn(ui:RpgPanel,left:number,width:number,heading:string,rows:StockRow[]){
 const u=ui.scale,pane=ui.column(left,width,'Stock:'+heading),inset=17*u,w=(width-34)*u;
 const title=ui.text(pane,heading,0,ui.bodyHeight/2-18*u,w,30*u,C.gold,18*u);
 title.horizontalAlign=Label.HorizontalAlign.LEFT;
 const h=ui.bodyHeight-46*u,rowH=Math.max(39*u,ui.font*1.8);
 const content=ui.scroll(pane,0,-18*u,w,h,rows.length*rowH);
 if(!rows.length){const empty=ui.text(content,'尚未收集',0,-rowH/2,w,rowH,C.muted,15*u);empty.horizontalAlign=Label.HorizontalAlign.LEFT;}
 rows.forEach((row,i)=>{
  const y=-(i+.5)*rowH,imageW=row.image?36*u:0;
  if(row.image){const sprite=UiSkin.sprite(content,row.image,29*u,29*u);sprite.node.setPosition(-w/2+inset,y);}
  const countW=Math.min(w*.53,140*u),nameW=w-countW-imageW-6*u;
  const name=ui.text(content,row.name,-w/2+imageW+nameW/2,y,nameW,rowH,C.ink,15*u);
  name.horizontalAlign=Label.HorizontalAlign.LEFT;name.enableWrapText=false;name.overflow=Label.Overflow.SHRINK;
  const count=ui.text(content,row.quantity,(w-countW)/2,y,countW,rowH,C.goldLight,15*u);
  count.horizontalAlign=Label.HorizontalAlign.RIGHT;count.enableWrapText=false;count.overflow=Label.Overflow.SHRINK;
 });
}

export function renderBackpackStock(hud:Hud,game:GameSession,materials:boolean){
 const ui=new RpgPanel(hud,game,materials?'packMaterials':'packSupplies','BackpackPanel',true);
 const s=game.state,p=s.player;
 if(materials){
  const stones=GEM_TIERS.map(tier=>({name:materialName(tier),quantity:'×'+materialStock(s,tier)}));
  stockColumn(ui,0,362,'锻炉材料',[
   {name:'废铁',quantity:'×'+p.iron},{name:'符纹',quantity:'×'+p.runes},{name:'锻造芯',quantity:'×'+p.cores},...stones,
  ]);
  const gems:StockRow[]=[{name:'宝石碎片',quantity:'×'+s.gems.shards},{name:'开孔材料',quantity:'×'+s.gems.drills}];
  for(const tier of GEM_TIERS)for(const stat of GEM_STATS){
   const count=s.gems.bank[gemBankKey(stat,tier)]??0;
   if(count)gems.push({name:gemName(tier)+' · '+GEM_STAT_NAMES[stat],quantity:gemText('inventory.units',{count,gems:Math.floor(count/5),remaining:count%5}),image:gemArtworkPath(tier)});
  }
  stockColumn(ui,368,476,'宝石与开孔材料',gems);
 }else{
  stockColumn(ui,0,844,'随身补给',Object.values(SUPPLIES).map(item=>({name:item.name,quantity:p[item.stock]+' / '+item.capacity,image:item.groundArt})));
 }
 ui.footer('金币 '+p.gold,[{back:true,label:'返回旅途',action:'close'}]);
}

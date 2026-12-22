import {bossChestCount} from '../common/BossClaims';
import {ButtonComponent as Button,Color,Label,type Node} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {AREAS} from '../../data/world/WorldData';
import {backpackSheet,renderBackpackGrid} from '../../equipment/runtime/EquipmentPanels';
import {backpackPropertyCard} from '../../equipment/runtime/EquipmentPropertyCard';
import {GUILD_MAP_LEVEL,WEEKLY_ORDERS,MAP_ROOMS,guildTier} from '../../data/automation/GuildRewards';
import {chestBatchSize} from '../../data/treasure/WelcomeChests';
import {CHEST_GRADES,bountyContents} from '../../data/treasure/BountyChests';
import {equipmentIconFrame} from '../../equipment/runtime/EquipmentIconFrame';
import {gemArtworkPath} from '../../gems/runtime/GemArtwork';
import {chestLabel,mercenaryText as T} from '../../journey/locales/MercenaryText';
import {spiritLabels} from '../../pets/locales/SpiritBestiaryText';
import {welcomeText as t} from '../../shared/i18n/WelcomeDrawText';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {rewardArt} from '../../shared/ui/RewardAtlas';
import {backpackChests,backpackMaps,chestTiers} from '../common/BackpackChests';
import {discovery,opening,TRACKED_MAP} from '../common/GuildVault';
import {chestArt} from './ChestArt';

const tones=[C.ink,C.ink,new Color(143,216,158),new Color(131,201,245),new Color(215,161,250),new Color(253,185,93)];
const names=['灵石','灵宠','灵宝'];
export function renderBackpackChests(hud:Hud,game:GameSession,id?:string){
 const s=game.state,bag=backpackChests(s,game.bountyLedger().week);
 const selected=bag.rows.find(r=>r.id===id)??bag.rows.find(r=>r.pending)??bag.rows.find(r=>r.remaining)??bag.rows[0];
 const ui=new RpgPanel(hud,game,'packChests','BackpackChests',true);
 const u=ui.scale,h=ui.bodyHeight,w=ui.width;
 const line=(parent:Node,value:string,x:number,y:number,width:number,size:number,color=C.ink)=>{
  const label=ui.text(parent,value,x,y,width,size*u*1.4,color,size*u);
  label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
 };
 const left=ui.x(12),gridW=500*u,infoW=w-gridW-34*u,mid=ui.x(522)+infoW/2;
 const grid=ui.surface(ui.panel,left+gridW/2,ui.bodyY,gridW,h),info=ui.surface(ui.panel,mid,ui.bodyY,infoW,h);
 const head=Math.min(34*u,h*.15),step=(h-head-4*u)/3,cellW=81*u,cellH=Math.max(ui.hit,step-ui.gap);
 const col=(i:number)=>(-119+i*81)*u,row=(i:number)=>h/2-head-step*(i+.5);
 line(grid,'类别',-205*u,h/2-head/2,72*u,13,C.muted);
 chestTiers.forEach((tier,i)=>line(grid,T(CHEST_GRADES[i]),col(i),h/2-head/2,cellW,16,tones[tier]));
 names.forEach((name,i)=>{
  const y=row(i);
  const icon=i===0?UiSkin.sprite(grid,gemArtworkPath(1,'maxHp'),25*u,25*u,Color.WHITE,'contain'):
   UiSkin.asset(grid,i===1?'guide-paw-v1':'prep-crest-sword-v5',26*u,26*u,'contain');
  icon.node.setPosition(-224*u,y);
  line(grid,name,-190*u,y,43*u,16);
 });
 bag.rows.forEach((r,i)=>{
  const action='inventory-chests:'+r.id,x=col(i%5),y=row(Math.floor(i/5)),cw=cellW-ui.gap;
  const tile=hud.node(action,grid,x,y,cw,cellH),button=tile.addComponent(Button);
  button.transition=Button.Transition.NONE;tile.on(Button.EventType.CLICK,()=>hud.actions.click(action));
  const filled=!!(r.remaining||r.pending);
  const {content}=equipmentIconFrame(tile,cw,cellH,{scale:u,selected:r===selected,emptyStar:!filled});
  if(filled){
   UiSkin.sprite(content,chestArt(r.tier,!r.remaining),cw*.9,cellH*.79,Color.WHITE,'contain').node.setPosition(0,4*u);
   const badgeW=Math.min(cw-4*u,Math.max(32,String(r.remaining).length*9+17)*u);
   const badge=hud.node('ChestQuantity',content,(cw-badgeW)/2-2*u,-cellH/2+11*u,badgeW,18*u);
   const shade=badge.addComponent(CompactGraphics);shade.fillColor=new Color(14,9,6,205);
   shade.roundRect(-badgeW/2,-9*u,badgeW,18*u,4*u);shade.fill();
   line(badge,r.remaining?'×'+r.remaining:r.stack?.pending?t.select:t.held,0,0,badgeW-2*u,14,C.goldLight);
   if(r.pending)hud.chestNotice(tile,cw*.38,cellH*.36,u);
  }
 });
 const {tier,category,pending,remaining,stack,single}=selected;
 const artHeight=h*.44;
 P.art(ui,info,'dressing-room',0,(h-artHeight)/2,infoW/u,artHeight/u);
 UiSkin.sprite(info,chestArt(tier,!!pending),infoW*.45,artHeight*.8,Color.WHITE,'contain').node.setPosition(0,h*.26);
 const choosing=stack?.pending;
 line(info,pending?(choosing?t.pending:t.held)+' ×'+pending:'未开 ×'+remaining,infoW*.34,h*.425,infoW*.3,14,C.goldLight);
 line(info,chestLabel(tier,category),0,-h*.015,infoW*.95,20,tones[tier]);
 P.rule(ui,info,0,-h*.10,infoW/u-28);
 const next=stack?.boxes[stack.spent],content=(score:number)=>bountyContents(tier,score,next?.level??1,next?.chapter??1);
 const hint=category==='spiritBox'?[t.spiritRule(spiritLabels.shortTier(tier)),t.spiritChoice]:
  category==='weaponBox'?['开箱前先选剑、弓或法杖','每箱 1 件武器，有机会自选款式']:
  ['每箱 '+content(1).stones+'～'+content(20).stones+' 颗同属性宝石','属性随机，有机会自选'];
 if(pending)hint.splice(0,2,choosing?t.chooseNext:'开箱结果已保留',t.keep);
 if(!pending&&!remaining)hint.splice(0,2,'暂无此档宝箱','完成对应悬赏可获得宝箱');
 line(info,hint[0],0,-h*.18,infoW-10*u,14);
 line(info,hint[1],0,-h*.27,infoW-10*u,13,C.muted);
 if(!pending&&stack?.batch.length)
  ui.tab(info,t.again+' ›',0,-h/2+ui.hit/2,168*u,'gifts:'+selected.id+':result');
 const footer=(title:string,x:number,width:number,action:string,enabled=true,primary=false)=>
  ui.button(ui.panel,title,ui.x(x),ui.footerY,width*u,action,enabled,primary,ui.hit,undefined,primary?'primary':'footer');
 const summary='未开 '+bag.remaining+'    ·    待处理 '+bag.pending;
 UiSkin.sprite(ui.panel,chestArt(tier,false),38*u,30*u,Color.WHITE,'contain').node.setPosition(ui.x(40),ui.footerY);
 ui.text(ui.panel,summary,ui.x(186),ui.footerY,244*u,28*u,C.goldLight,15*u).horizontalAlign=Label.HorizontalAlign.LEFT;
 const count=bossChestCount(s);
 if(count)footer('首领宝箱 ×'+count,367,156,'chief:bag');
 if(single||pending||category==='weaponBox'){
  const position=choosing&&stack.pendingCount===1?stack.batch.findIndex(e=>!e.draw.paid):-1;
  const action=single?'pack:open:'+single.id:
   'gifts:'+selected.id+':result'+(position>=0?':'+position:'');
  footer(choosing?(category==='spiritBox'?t.choosePet:t.chooseGem):pending?t.resume:'选择武器类型',716,228,action,!!single||!!pending,true);
 }else{
  const cmd='gift-open:'+selected.id+':'+s.revision+':';
  const count=chestBatchSize(remaining);
  footer(t.open(1),count>1?607:759,142,cmd+'1',remaining>0,count<=1);
  if(count>1)footer(t.open(count),759,142,cmd+count,true,true);
 }
}

type MapItem={
 id:string;group:'map'|'chest';image:string;caption:string;title:string;source:string;status:string;
 detail:string;verb:string;action:string;ready:boolean;quality:string;
};

// Mounted over the inventory, so cancelling never changes the selected filter or scroll position.
function showMapCard(ui:RpgPanel,inlay:Node,item?:MapItem){
 const {card,inner,gap,close,place,maxHeight}=backpackPropertyCard(ui,inlay);
 const {scale:u,game}=ui,ledger=game.bountyLedger(),orders=Math.min(ledger.ordinary,WEEKLY_ORDERS);
 const locked=game.state.progression.level<GUILD_MAP_LEVEL;
 const lineH=Math.max(20*u,ui.minFont*1.55),headH=3*lineH+18*u,bodyH=3*lineH+8*u;
 const height=Math.min(maxHeight,headH+bodyH+ui.hit+12*u);
 place(height);
 const top=height/2,artSize=headH-20*u,titleW=inner-artSize-gap,art=item?.image??rewardArt('map');
 UiSkin.sprite(card,art,artSize,artSize,Color.WHITE,'contain').node.setPosition((inner-artSize)/2,top-headH/2);
 const caption=(text:string,line:number,size:number,color:Color)=>{
  const label=ui.text(card,text,(titleW-inner)/2,top-headH/2+(1-line)*lineH,titleW,lineH*1.38,color,size*u);
  label.horizontalAlign=Label.HorizontalAlign.LEFT;label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;
 };
 caption(item?.title??T('mapWeekly'),0,18,C.goldLight);
 caption(item?.source??T('mapReset'),1,13,C.muted);
 caption(item?.status??T('mapOrders',{n:orders,max:WEEKLY_ORDERS}),2,14,C.ink);
 P.rule(ui,card,0,top-headH,inner/u);
 const bottom=-top+ui.hit/2+5*u,bodyTop=top-headH-5*u,bodyBottom=bottom+ui.hit/2+4*u;
 const bonus=orders<WEEKLY_ORDERS?T('mapBonus',{n:WEEKLY_ORDERS}):locked?T('mapPending',{level:GUILD_MAP_LEVEL}):T('weekMap');
 const detail=item?.detail??bonus+'\n'+T('mapFoot');
 const body=ui.text(card,detail,0,(bodyTop+bodyBottom)/2,inner,bodyTop-bodyBottom,C.ink,14*u);
 body.horizontalAlign=Label.HorizontalAlign.LEFT;body.overflow=Label.Overflow.SHRINK;
 const width=Math.min(ui.footerButtonWidth,(inner-gap)/2),x=(width+gap)/2;
 ui.button(card,T('mapClose'),item?-x:0,bottom,width,'map-card:close',true,false,ui.hit,close,'footer');
 if(item)ui.button(card,item.verb,x,bottom,width,item.action,true,true,ui.hit,()=>{
  close();ui.hud.actions.click(item.action);
 },'primary');
}

export function renderBackpackMaps(hud:Hud,game:GameSession){
 const s=game.state,ledger=game.bountyLedger(),{maps,mapBoxes}=backpackMaps(s,ledger.week);
 const locked=s.progression.level<GUILD_MAP_LEVEL,orders=Math.min(ledger.ordinary,WEEKLY_ORDERS);
 const items:MapItem[]=mapBoxes.map(box=>{
  const draw=opening(s,box.id),title=chestLabel(box.tier);
  return {id:box.id,group:'chest',title,caption:draw?T('mapRewardReady'):title,source:T('mapChest'),
   status:draw?T('mapRewardReady'):T('mapUnopened'),
   image:chestArt(box.tier,!!draw),verb:T(draw?'viewLoot':'mapOpen'),action:'pack:open:'+box.id,
   detail:draw?T('mapSaved'):T('stored'),ready:true,quality:['普通','普通','精良','稀有','史诗','传奇'][box.tier]};
 });
 for(const m of maps){
  const found=discovery(s,m.id),tracked=s.receipts[TRACKED_MAP]===m.id;
  const room=AREAS[m.area],parent=room.exits.find(exit=>exit.visit==='leave');
  const location=parent?AREAS[parent.to].name+' · '+room.name:room.name;
  const roomIndex=MAP_ROOMS.findIndex(id=>id===m.area);
  const score=found?Math.max(...found.rolls):0,tier=found&&guildTier('room',score);
  const detail=found?tier?T('mapReady',{reward:chestLabel(tier)}):T('scrap',{n:1}):T('mapHow');
  const source=m.bonus?T('mapReward'):T('weeklyLead')+' '+(Number(m.id.slice(-1))+1);
  const item:MapItem={id:m.id,group:'map',image:rewardArt('map'),title:location,source,
   caption:found?T('mapRewardReady'):tracked?T('mapTracking'):T(`mapShort${roomIndex as 0|1|2|3|4|5|6}`),
   status:found?T('mapRewardReady'):T(tracked?'mapTracking':'mapUnsearched'),detail,
   verb:T(found?'mapCollect':tracked?'mapReturn':'mapTrack'),action:'pack:'+(found?'find:':'track:')+m.id,
   ready:!!found,quality:m.bonus?'稀有':'普通'};
  if(found)items.unshift(item);else items.push(item);
 }
 const categories=[['all',T('mapAll')],['map',T('mapFilter')],['chest',T('mapBoxFilter')]] as const;
 const render=(filter:string)=>{
  const ui=new RpgPanel(hud,game,'packMaps','BackpackMaps',true),u=ui.scale;
  const {right,gridW,footerSpace}=backpackSheet(ui);
  const visible=filter==='all'?items:items.filter(item=>item.group===filter);
  const empty=locked?T('mapClosed',{level:GUILD_MAP_LEVEL}):T(filter==='chest'?'mapNoBoxes':filter==='map'?'mapEmpty':'mapAllDone');
  renderBackpackGrid(ui,right,gridW,{
   name:'TreasureMap',categories,filter,select:render,items:visible,empty,
   itemId:item=>'inventory-map:'+item.group+':'+item.id,quality:item=>item.quality,
   inspect:(item,inlay)=>showMapCard(ui,inlay,item),
   decorate:(item,button,content,size,cell)=>{
    UiSkin.sprite(content,item.image,size*.86,size*.68,Color.WHITE,'contain').node.setPosition(0,size*.105);
    const caption=ui.text(button,item.caption,0,-cell/2+10*u,cell-5*u,17*u,C.ink,12*u);
    caption.horizontalAlign=Label.HorizontalAlign.CENTER;caption.enableWrapText=false;caption.overflow=Label.Overflow.SHRINK;
    caption.enableOutline=true;caption.outlineColor=C.dark;caption.outlineWidth=2;
    if(item.ready)hud.chestNotice(button,cell*.37,cell*.37,u);
   },
  });
  const weekly='map-rules';
  ui.footer(locked?T('mapLevel',{level:s.progression.level}):T('mapStock',{count:maps.length,boxes:mapBoxes.length}),[
   {label:T('mapRules',{n:orders,max:WEEKLY_ORDERS}),action:weekly,run:()=>showMapCard(ui,ui.panel.getChildByName(weekly)!)},
  ],undefined,footerSpace);
 };
 render('all');
}

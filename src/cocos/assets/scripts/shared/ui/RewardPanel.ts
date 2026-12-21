import {BlockInputEvents,ButtonComponent as Button,Color,isValid,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {SUPPLIES,SUPPLY_ICON_ANGLE} from '../../data/equipment/Supplies';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {EquipmentArt} from '../../equipment/runtime/EquipmentArt';
import {GEM_POLICY,GEM_STAT_NAMES,type GemStat} from '../../data/gems/Gems';
import {gemArtworkPath} from '../../gems/runtime/GemArtwork';
import {rewardText as T} from '../i18n/RewardText';
import {CompactGraphics} from './CompactGraphics';
import {DoubleGoldFrame} from './DoubleGoldFrame';
import {qualityFeedbackRole} from './FeedbackPalette';
import {FeedbackView as F} from './FeedbackView';
import {GoldMenuButton} from './GoldMenuButton';
import {ModalHudCover} from './ModalHudCover';
import {REWARD_RIM,rewardArt} from './RewardAtlas';
import {ButtonSurface} from './ButtonSurface';
import {rewardFooter,rewardPages,rewardTileLayout,type RewardItem as RewardStack} from './RewardLayout';
import {applyRpgFont} from './RpgFont';
import {UiSkin} from './UiSkin';
import {UI_COLORS as C} from './UiTheme';

type RewardPortrait=(parent:Node,size:number)=>Promise<void>;
export interface RewardItem extends RewardStack {
 portrait?:RewardPortrait;
 tile?:{action?:string;badge?:string};
}
export function rewardSurface(parent:Node,w:number,h:number,unit:number,compact=false){
 // Preserve the 396-wide mockup's corner size as the panel grows. Pickup notices keep the thin HUD trim.
 UiSkin.goldFrame(parent,w,h,{fill:new Color(34,24,17,compact?236:255),
  borderSkin:compact?undefined:REWARD_RIM,pixelScale:(compact ? .36:396/864)*unit,
  surface:{skin:'leather-inset-v8',tint:new Color(255,245,230,92),inset:(compact?4:5)*unit}});
}
export interface RewardAction {label:string;action:string;disabled?:boolean;onClick?:()=>void;}
export interface RewardView {
 portrait?:RewardPortrait;
 title:string;source?:string;scene?:'ferry'|'castle'|'vault'|'forge';
 items:RewardItem[];heading?:string;letter?:string;note?:string;actions:RewardAction[];
}
type Material=keyof typeof T.award;
type Materials=Partial<Record<Material,number>>;
export function materials(values:Materials,pending:Materials={}):RewardItem[]{
 const items:RewardItem[]=[];
 for(const key of Object.keys(T.award) as Material[]){
  const total=values[key];if(!total)continue;
  const left=Math.min(pending[key]??0,total);
  const icon=key==='healthPotions'?SUPPLIES.SUPPLY_HEALTH.groundArt:key==='manaPotions'?SUPPLIES.SUPPLY_MANA.groundArt:rewardArt(key);
  if(total>left)items.push({icon,label:T.award[key],quantity:total-left});
  if(left)items.push({icon,label:T.award[key],quantity:left,group:T.pending});
 }
 return items;
}
export function gemReward(tier:number,stat?:GemStat,quantity=1,group?:string):RewardItem{
 return {icon:gemArtworkPath(tier),label:tier+'级'+(stat?GEM_STAT_NAMES[stat]:'')+'宝石',quantity,group};
}
export function gearReward(id:string,group?:string):RewardItem{
 const item=EQUIPMENT[id];return {label:item?.name??id,equipment:id,value:item?.quality,group};
}
export function gemBank(bank:Record<string,number>,pending:Record<string,number>={}){
 const items:RewardItem[]=[];
 for(const [key,units] of Object.entries(bank)){
  const [stat,tier]=key.split(':'),left=Math.min(units,pending[key]??0);
  function add(amount:number,group?:string){
   if(!amount)return;
   const parts=GEM_POLICY.exchangeUnits;
   const gem=gemReward(Number(tier),stat as GemStat,amount/parts,group);
   if(amount%parts){
    gem.value=(amount>=parts?Math.floor(amount/parts)+'颗 + ':'')+amount%parts+'份晶质';
    delete gem.quantity;
   }
   items.push(gem);
  }
  add(units-left);add(left,T.pending);
 }
 return items;
}
export function rewardIcon(parent:Node,item:RewardItem,size:number){
 if(item.portrait)return item.portrait(parent,size);
 const gear=item.equipment&&EQUIPMENT[item.equipment];
 if(gear){
  UiSkin.sprite(parent,'ui/treasure-v2/choice-light',size*1.55,size*1.28,new Color(242,195,116,106));
  EquipmentArt.slotIcon(parent,gear,size,size);
 }
 else if(item.icon){
  const pad=item.icon.startsWith('equipment/gem-')||item.icon.includes('chest-')?1.14:1;
  const art=UiSkin.sprite(parent,item.icon,size*1.25*pad,size*pad,Color.WHITE,'contain');
  if(item.icon.startsWith('equipment/supplies-'))art.node.angle=SUPPLY_ICON_ANGLE;
 }
}

/** A receipt only dispatches existing actions. Paging has no connection to the session or its ledger. */
export function showRewardPanel(hud:Hud,view:RewardView,page=0){
 hud.clearModal();hud.modal.setSiblingIndex(hud.root.children.length-1);
 const root=hud.node('RewardOverlay',hud.modal,0,0,hud.width,hud.height);
 root.addComponent(ModalHudCover).concealHud(hud);root.addComponent(BlockInputEvents);
 const shade=root.addComponent(CompactGraphics);shade.fillColor=new Color(13,8,6,132);
 shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
 const safe=sys.getSafeAreaRect(false),u=hud.uiUnit;
 const left=Math.max(0,safe.x),right=Math.min(hud.width,safe.x+safe.width);
 const top=Math.min(hud.height,safe.y+safe.height),bottom=Math.max(0,safe.y);
 const maxW=(right-left)/u-20,columns=Math.max(1,Math.min(6,Math.floor((maxW-36)/88)));
 const heading=view.heading??T.received;
 const hit=Math.max(48,hud.touchTargetSize/u),footer=hit+16;
 const space=(top-bottom)/u-16-footer;
 const extra=(view.letter?54:0)+(view.note?view.letter?24:42:0);
 // Each chest has an independent choice, even if two chests contain identical items.
 const grid=view.items[0]?.tile?rewardTileLayout(view.items.length,maxW,space-extra):undefined;
 const pages=grid?[]:rewardPages([...view.items].sort((a,b)=>Number((a.group??heading)!==heading)-Number((b.group??heading)!==heading)),heading,columns);
 const pageCount=grid?Math.ceil(view.items.length/grid.capacity):pages.length;
 page=Math.min(page,pageCount-1);
 const count=grid?0:pages[0].reduce((n,group)=>n+group.items.length,0);
 const multi=pageCount>1,actionCount=view.actions.length;
 const width=Math.min(maxW,Math.max(318,actionCount*126+40+(multi?112:0),grid?.width??[0,320,354,396,452,528,598][count]));
 const contentH=grid?.height??218;
 const scale=Math.min(1,space/(contentH+extra));
 const height=(contentH+extra)*scale+footer,w=width*u,h=height*u;
 const panel=hud.node('RewardPanel',root,(left+right-hud.width)/2,(top+bottom-hud.height)/2,w,h);
 const y=(offset:number)=>h/2-offset*scale*u;
 rewardSurface(panel,w,h,u);
 const frame=panel.getComponent(DoubleGoldFrame)!;
 const scene=rewardArt(view.scene??'castle');
 const pending:Promise<unknown>[]=[frame.ready,UiSkin.frame(scene,0,panel)];
 UiSkin.sprite(panel,scene,w-9*u,82*scale*u).node.setPosition(0,y(41)-4.5*u);
 function icon(parent:Node,item:RewardItem,size:number,portrait?:RewardPortrait){
  const painting=portrait?portrait(parent,size):rewardIcon(parent,item,size);
  if(painting)pending.push(painting);
  else if(item.icon)pending.push(UiSkin.frame(item.icon,0,parent));
 }
 const gold=new Color(255,216,137),ivory=new Color(251,235,202);
 function label(name:string,value:string,x:number,offset:number,span:number,size:number,color:Color,lines=1,align=Label.HorizontalAlign.CENTER){
  const font=size*u*Math.max(.84,scale),line=font*1.23;
  const l=hud.text(panel,value,x*u,y(offset),span*u,font,color,line*lines);
  l.node.name=name;l.lineHeight=line;l.enableWrapText=lines>1;l.horizontalAlign=align;l.overflow=Label.Overflow.SHRINK;
  applyRpgFont(l);return l;
 }
 const subtitle=view.source;
 const title=label('RewardTitle',view.title,0,subtitle?33:43,width-46,33,gold);
 title.isBold=true;title.enableOutline=true;title.outlineColor=new Color(39,22,9);title.outlineWidth=u;
 if(subtitle)label('RewardSource',subtitle,0,67,width-44,15,ivory);
 const rules=hud.node('RewardRules',panel,0,0,w,h).addComponent(CompactGraphics);
 function headingRule(a:number,b:number){
  if(b-a<14)return;
  const cy=y(97),radius=2.6*u;
  rules.fillColor=new Color(183,121,51);
  rules.rect(a*u,cy-.36*u,(b-a)*u,.72*u);
  for(const x of [a*u,b*u]){
   rules.moveTo(x-radius,cy);rules.lineTo(x,cy+radius);rules.lineTo(x+radius,cy);rules.lineTo(x,cy-radius);rules.close();
  }
  rules.fill();
 }
 if(grid){
  const entries=view.items.slice(page*grid.capacity,(page+1)*grid.capacity);
  const half=heading.length*8+8;
  headingRule(26-width/2,-half);headingRule(half,width/2-26);
  label('RewardGroup',heading,0,97,width-50,16,gold);
  const pitch=(width-32)/grid.columns,rowH=(contentH-110)/grid.rows;
  entries.forEach((item,i)=>{
   const row=Math.floor(i/grid.columns),column=i%grid.columns;
   const n=Math.min(grid.columns,entries.length-row*grid.columns);
   const x=(column-(n-1)/2)*pitch,offset=110+(row+.5)*rowH;
   const tile=item.tile!,cw=pitch-8,ch=rowH*scale-8,marked=!!tile.badge;
   const action=tile.action;
   const cell=hud.node(action??'RewardTile',panel,x*u,y(offset),cw*u,ch*u);
   if(action){
    cell.addComponent(Button).transition=Button.Transition.NONE;
    ButtonSurface.attach(cell,{width:cw*u,height:ch*u,radius:5*u,overlay:true,
     idleFill:marked?new Color(119,76,26,90):new Color(17,11,8,86),
     border:marked?gold:new Color(165,123,74,110)});
    cell.on(Button.EventType.CLICK,()=>{if(isValid(root,true)&&root.parent)hud.actions.click(action);});
   }
   const iconSize=Math.min(cw*.55,(grid.rows===1?48:40)*scale);
   const token=hud.node('RewardIcon',cell,0,ch*.21*u,iconSize*u,iconSize*u);
   icon(token,item,iconSize*u);
   const amount='×'+(item.quantity??1);
   const name=action?item.label+' '+amount:item.label;
   label('RewardName',name,x,offset+rowH*.11,cw-5,13,item.icon?.includes('gem-jewels')?new Color(173,219,244):ivory);
   if(tile.badge||!action)label(tile.badge?'RewardTileChoice':'RewardAmount',tile.badge??amount,x,offset+rowH*.32,cw-6,15,gold);
  });
 }else{
  const groups=pages[page],total=groups.reduce((n,g)=>n+g.items.length,0);
  const gap=20,available=width-42-(groups.length-1)*gap;
  // A single stored reward still needs room for its longer destination heading.
  const units=groups.map(g=>Math.max(g.items.length,g.title.length/5.5));
  const unit=available/units.reduce((n,v)=>n+v,0);
  let start=21-width/2;
  groups.forEach(({title,items},i)=>{
   const span=units[i]*unit,mid=start+span/2,half=Math.min(span/2,title.length*8+8);
   const reach=span/2-Math.min(16,span*.05);
   headingRule(mid-reach,mid-half);headingRule(mid+half,mid+reach);
   label('RewardGroup',title,mid,97,span,16,gold);
   if(i){
    rules.fillColor=new Color(194,135,61,154);
    rules.rect((start-gap/2)*u,y(208),.8*u,111*scale*u);rules.fill();
   }
   const cell=Math.min(163,span/items.length);
   items.forEach((item,index)=>{
    const x=mid+(index-(items.length-1)/2)*cell;
    const portrait=view.items.length===1?view.portrait??view.items[0].portrait:undefined;
    const size=Math.min((total>3?55:portrait?56:65)*scale,cell*.73);
    const n=hud.node('RewardIcon',panel,x*u,y(140),size*u,size*u);
    icon(n,item,size*u,portrait);
    const gear=item.equipment&&EQUIPMENT[item.equipment];
    const ink=gear?F.color(qualityFeedbackRole(gear.quality)):item.icon?.includes('gem-jewels')?new Color(173,219,244):ivory;
    const wrap=item.label.length>8&&item.label.length*12>cell-4;
    label('RewardName',item.label,x,wrap?178:181,cell-3,wrap?12:total===1&&view.scene==='vault'?15:13,ink,wrap?2:1);
    const count='×'+(item.quantity??1);
    const amount=item.value?item.value+((item.quantity??1)>1?' '+count:''):count;
    label('RewardAmount',amount,x,wrap?205:201,cell-3,item.value?14:18,gold);
   });
   start+=span+gap;
  });
 }
 if(extra){
  rules.fillColor=new Color(225,165,76,195);
  rules.rect((24-width/2)*u,y(contentH),(width-48)*u,.8*u);rules.fill();
  if(view.letter){
   const x=96;
   pending.push(UiSkin.frame(rewardArt('letter'),0,panel));
   UiSkin.sprite(panel,rewardArt('letter'),61*u,45*scale*u,Color.WHITE,'contain').node.setPosition(-x*u,y(contentH+27));
   label('RewardLetter',T.letter(view.letter),50,contentH+17,204,16,gold,1,Label.HorizontalAlign.LEFT);
   label('RewardLetterHelp',T.letterHelp,50,contentH+37,204,13,ivory,1,Label.HorizontalAlign.LEFT);
  }
  if(view.note)label('RewardNote',view.note,0,contentH+(view.letter?65:21),width-42,13,ivory,view.letter?1:2);
 }
 const buttonY=-h/2+(hit/2+11)*u;
 function button(option:RewardAction,x:number,span:number,primary:boolean){
  const n=hud.node(option.action,panel,x*u,buttonY,span*u,hit*u);
  const face=n.addComponent(GoldMenuButton);
  face.configure({label:option.label,width:span*u,height:hit*u,unit:u,primary,
   disabled:option.disabled,visualHeight:44*u,pixelScale:span>=120 ? .58*u:undefined,fontSize:(actionCount===1&&primary?19:15)*u},()=>{
    if(!isValid(root,true)||!root.parent)return;
    if(option.onClick)option.onClick();else hud.actions.click(option.action);
   });
  pending.push(face.ready);
  n.getComponentInChildren(Label)!.overflow=Label.Overflow.SHRINK;
 }
 const {side,actionWidth,step}=rewardFooter(width,hit,actionCount,multi);
 if(multi){
  button({action:'reward-prev',label:'‹',disabled:page===0,onClick:()=>showRewardPanel(hud,view,page-1)},-side,hit,false);
  button({action:'reward-next',label:'›',disabled:page===pages.length-1,onClick:()=>showRewardPanel(hud,view,page+1)},side,hit,false);
  const marker=label('RewardPage',(page+1)+' / '+pageCount,width/2-48,30,52,14,ivory);
  marker.enableOutline=true;marker.outlineColor=C.dark;marker.outlineWidth=1.5*u;
 }
 view.actions.forEach((action,i)=>button(action,(i-(actionCount-1)/2)*step,actionWidth,i===0));
 frame.bringBorderToFront();
 // Keep the input blocker live, but never expose a partial receipt or invisible buttons.
 // A missing decoration must not prevent the player from leaving the result.
 panel.active=false;
 void Promise.allSettled(pending).then(()=>{
  if(isValid(panel,true)&&isValid(root,true)&&root.parent===hud.modal)panel.active=true;
 });
}

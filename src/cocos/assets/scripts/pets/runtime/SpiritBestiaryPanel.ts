import {Button,Color,Label,Node,type EventTouch} from 'cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import {SPIRIT_BESTIARY as entries,SPIRIT_RULES,type SpiritEntry} from '../../data/pets/SpiritBestiary';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {spiritById,spiritContract,spiritProgress,standbyBonus,type SpiritCollection} from '../common/SpiritContract';
import {spiritLabels as L,spiritNotes,spiritText as t} from '../locales/SpiritBestiaryText';
import {book,SpiritSheet,tierColor,type SpiritFilter} from './SpiritSheet';
export {spiritPortrait,spiritTone} from './SpiritSheet';

export function spiritGuideRow(collection?:SpiritCollection){
 const ready=entries.filter(e=>spiritProgress(e,collection).ready).length;
 const detail=collection?t('collection',{count:entries.length,owned:Object.keys(collection.owned??{}).length,ready}):t('entry',{count:entries.length});
 return {label:t('title'),detail,action:book};
}
function matches(e:SpiritEntry,filter:SpiritFilter,c?:SpiritCollection){
 const {owned,missing,needed}=spiritContract(e,c);
 switch(filter){
  case 'all':return true;
  case 'attack':case 'guard':return e.role===filter;
  case 'owned':return owned;
  case 'ready':return !owned&&!missing;
  case 'train':return owned&&!!needed&&!missing;
 }
}
function heading(ui:SpiritSheet,team:boolean){
 const {headRight,headerY,u,panel,collection,browse}=ui;
 const back=panel.getChildByName('GoldPanelHeader')?.getChildByName('close');
 const l=back&&back.position.x<0?ui.headLeft:ui.left;
 const titleWidth=Math.min(146*u,(headRight-l)*.28);
 const y=headerY+4*u;
 UiSkin.sprite(panel,'ui/quiet-bronze/hud-feedback/tool-spirit-bestiary',26*u,26*u).node.setPosition(l+14*u,y);
 const owned=Object.keys(collection?.owned??{}).length;
 ui.line(panel,L.beasts+'  '+owned+' / '+entries.length,l+32*u+(titleWidth-32*u)/2,y,titleWidth-32*u,18,C.goldLight,'left');
 const target=browse.current;
 ui.tabs([[L.formation,ui.page('team',target)],[t('title'),book],[L.trade,ui.page('trade',target)]],team?0:1,l+titleWidth+ui.gap,headRight-(team?0:ui.hit+ui.gap));
}
// Title help and the training range may inspect art and lore without accessing a live inventory.
function inspectOnly(hud:Hud,game:GameSession,e:SpiritEntry){
 const ui=new SpiritSheet(hud,game,book);
 ui.heading(t('title'));
 const {left,W,panel,u,mid}=ui,split=left+W*.53,w=-left-split-22*u,x=-left-w/2;
 ui.hero(e,split,'scene');
 ui.line(panel,t('story'),x,mid+62*u,w,19,C.goldLight,'left');
 const story=ui.text(panel,spiritNotes[e.id].story,x,mid-14*u,w,99*u,C.ink,16*u);
 story.horizontalAlign=Label.HorizontalAlign.LEFT;story.verticalAlign=Label.VerticalAlign.TOP;
 story.overflow=Label.Overflow.SHRINK;
}
export function renderSpiritBestiary(hud:Hud,game:GameSession,fromTitle=false){
 const ui=new SpiritSheet(hud,game);
 const {panel,u,hit,gap,W,left,browse,collection,headRight,headerY}=ui;
 const preview=fromTitle||hud.trainingRange||game.state.opening.step!=='complete';
 const compact=!!browse.compact;
 const refresh=()=>renderSpiritBestiary(hud,game,fromTitle);
 if(preview)ui.heading(t('title'));else heading(ui,false);
 const mode=ui.touch(panel,'spirit-layout',headRight-hit/2,headerY,hit,hit,()=>{
  browse.compact=!compact;browse.offset=0;refresh();
 });
 ui.skin(compact?'large':'atlas',mode,0,4*u,compact?26*u:21*u,compact?16*u:25*u);
 const available=entries.filter(e=>matches(e,browse.filter,collection));
 // Use the header's lower hit boundary. Keep the full tap height for filters and paging.
 const filterTop=ui.bodyTop+gap,y=filterTop-hit/2,textY=3*u;
 const height=filterTop-hit-2*u-ui.bottom;
 const columns=compact?Math.min(10,Math.floor((W+gap)/(64*u+gap))):Math.min(6,Math.max(3,Math.round((W+gap)/(height*.60+gap))));
 const limit=columns*(compact?2:1),pages=Math.max(1,Math.ceil(available.length/limit));
 const page=Math.max(0,Math.min(pages-1,Math.floor(browse.offset/limit)));
 const go=(p:number)=>{
  if(p===page||p<0||p>=pages)return;
  browse.offset=p*limit;refresh();
 };
 const controls=2*hit+54*u,filterW=Math.min(W-controls-gap,W*.8);
 const keys:SpiritFilter[]=['all','attack','guard','owned','ready','train'];
 const fw=(filterW-gap*(keys.length-1))/keys.length;
 keys.forEach((key,i)=>{
  const selected=browse.filter===key;
  const n=ui.touch(panel,'spirit-filter:'+key,left+fw/2+i*(fw+gap),y,fw,hit,()=>{
   if(selected)return;
   browse.filter=key;browse.offset=0;refresh();
  },32*u);
  const count=entries.filter(e=>matches(e,key,collection)).length;
  const label=L.filters[key],showCount=fw>=64*u,size=fw>=82*u?15:14;
  const cw=showCount?(String(count).length*8+2)*u:0,space=showCount?(fw>=82*u?8:4)*u:0;
  const lw=Math.min(fw-cw-space,(label.length*size+2)*u);
  if(selected){
   const lineW=Math.min(fw-4*u,lw+cw+space+16*u);
   const line=ui.skin('line',n,0,textY-15*u,lineW,1.6*u,C.gold);
   line.node.name='ActiveSpiritFilter';
   const mark=ui.box(n,'FilterDiamond',0,textY-15*u,4*u,4*u,C.goldLight);
   mark.angle=45;
  }
  ui.line(n,label,-(cw+space)/2,textY,lw,size,selected?C.goldLight:C.ink).isBold=selected;
  if(showCount){
   const available=count>0&&(key==='train'||key==='ready');
   ui.line(n,String(count),(lw+space)/2,textY,cw,size-1,available?C.green:selected?C.goldLight:C.muted);
  }
 });
 const right=-left;
 function arrow(side:number){
  const i=page+side,enabled=i>=0&&i<pages;
  const n=ui.touch(panel,side<0?'book-prev':'book-next',right-controls/2+side*(controls-hit)/2,y,hit,hit,()=>go(i),32*u);
  const g=n.addComponent(CompactGraphics);
  g.strokeColor=enabled?C.goldLight:F.color('text.disabled',110);g.lineWidth=2*u;
  g.moveTo(-side*4*u,textY+8*u);g.lineTo(side*4*u,textY);g.lineTo(-side*4*u,textY-8*u);g.stroke();
  n.getComponent(Button)!.interactable=enabled;
 }
 arrow(-1);arrow(1);
 ui.line(panel,(page+1)+' / '+pages,right-controls/2,y+textY,54*u,15,C.goldLight);
 const cy=ui.bottom+height/2;
 if(!available.length){
  ui.line(panel,L.empty,0,cy+26*u,W,18,C.muted);
  ui.action(L.seeAll,0,cy-30*u,152*u,'spirit-all',true,true,()=>{
   browse.filter='all';browse.offset=0;refresh();
  });return;
 }
 const cw=(W-(columns-1)*gap)/columns,ch=compact?(height-gap)/2:height;
 const cards=ui.hud.node('SpiritDeck',panel,0,cy,W,height);
 // Cocos ends drags outside the starting button with TOUCH_CANCEL. Let the
 // button clear its pressed state, but suppress its click after a horizontal drag.
 let dragged=false;
 const finish=(event:EventTouch)=>{
  const start=event.getUIStartLocation(),end=event.getUILocation();
  const dx=end.x-start.x;
  if(Math.abs(dx)<25*u||Math.abs(dx)<Math.abs(end.y-start.y)||dragged)return;
  dragged=true;
  go(page+(dx<0?1:-1));
 };
 cards.on(Node.EventType.TOUCH_START,()=>{dragged=false;},undefined,true);
 cards.on(Node.EventType.TOUCH_END,finish,undefined,true);
 cards.on(Node.EventType.TOUCH_CANCEL,finish,undefined,true);
 const batch=available.slice(page*limit,(page+1)*limit);
 const visible=Math.min(columns,batch.length);
 batch.forEach((e,i)=>{
  const {owned,active,count,needed,missing}=spiritContract(e,collection);
  const fuse=!owned&&!missing,train=owned&&!!needed&&!missing;
  const x=(i%columns-(visible-1)/2)*(cw+gap),y=height/2-ch/2-Math.floor(i/columns)*(ch+gap);
  const n=ui.touch(cards,'Spirit:'+e.id,x,y,cw,ch,()=>{
   if(dragged)return;
   browse.offset=page*limit;browse.current=e;
   if(preview)inspectOnly(hud,game,e);else hud.actions.click(ui.target(e));
  });
  if(compact){
   ui.card(n,e,cw,ch,'compact');
   if(fuse||train||active){
    const mark=ui.box(n,'CardStatus',cw/2-12*u,ch/2-13*u,15*u,15*u,fuse||train?C.green:F.color('selection.edge'),8);
    ui.line(mark,active?'✓':'+',0,0,14*u,12,C.dark);
   }
   return;
  }
  const ready=fuse||train;
  ui.card(n,e,cw,ch,'album',fuse?[L.filters.ready,'jade']:active?[L.active,'blue']:train?[L.filters.train,'jade']:undefined);
  const meterY=-ch/2+16*u,tw=cw-26*u;
  if(needed)ui.meter(n,0,meterY,tw,6*u,count,needed);
  else ui.skin('line',n,0,meterY,tw,2*u,C.gold);
  const figure=needed?count+'/'+needed:L.full;
  ui.line(n,L.tiers[e.stars-1],-tw*.23,meterY+16*u,tw*.54,13,tierColor(e),'left');
  ui.line(n,figure,tw*.28,meterY+16*u,tw*.44,13,ready?C.green:C.ink,'right');
 });
}

export function renderSpiritTeam(hud:Hud,game:GameSession){
 const ui=new SpiritSheet(hud,game);
 heading(ui,true);
 const {u,gap,bottom,hit,top,panel,collection,W,left,browse}=ui;
 const team=collection?.standby??[],slots=SPIRIT_RULES.slots;
 const hasOwned=Object.keys(collection?.owned??{}).length>0;
 const choose=()=>{
  browse.filter=hasOwned?'owned':'all';browse.offset=0;
  hud.actions.click(book);
 };
 ui.line(panel,L.team(team.length,slots),left+W*.2,top-15*u,W*.4,19,C.goldLight,'left');
 ui.line(panel,team.length?L.teamHint:L.noTeam,left+W*.7,top-15*u,W*.6,14,C.muted,'right');
 // Keep a full tap gap between equal slots, even when the row fills the panel.
 const h=top-bottom-hit-46*u,w=Math.min((W-(slots-1)*gap)/slots,h*.72);
 const spacing=Math.max(gap,(W-slots*w)/(slots+1)),cy=top-35*u-h/2;
 for(let i=0;i<slots;i++){
  const e=spiritById(team[i]),x=(i-(slots-1)/2)*(w+spacing);
  const n=ui.touch(panel,'standby-slot:'+i,x,cy,w,h,e?()=>{
   browse.current=e;
   hud.actions.click(ui.target(e));
  }:choose);
  if(e){
   ui.card(n,e,w,h,'standby');
   const attack=e.role==='attack',benefit=spiritContract(e,collection).boost;
   ui.skin('line',n,0,-h/2+38*u,w-24*u,1.5*u,C.gold);
   ui.line(n,L.bonus(attack,benefit),0,-h/2+23*u,w-12*u,15,attack?C.goldLight:C.green);
  }else{
   ui.box(n,'Slot',0,0,w,h,new Color(24,15,9,195));
   ui.skin('trim',n,0,0,w,h,new Color(191,166,136,180));
   ui.skin('blank',n,0,14*u,46*u,46*u);
   ui.line(n,L.choose,0,-25*u,w-8*u,15,C.muted);
  }
 }
 const y=bottom+hit/2,bw=Math.min(W*.26,146*u),labelW=92*u;
 const cell=(W-labelW-bw-gap)/2;
 ui.line(panel,L.teamTotal,left+labelW/2,y,labelW,17,C.goldLight,'left');
 const types=['attack','guard'] as const;
 types.forEach((role,i)=>{
  const x=left+labelW+cell*i,d=32*u;
  ui.skin(role,panel,x+d/2,y,d,d);
  ui.line(panel,L.bonus(role==='attack',standbyBonus(collection,role)),x+(cell+d)/2,y,cell-d-8*u,16,i?C.green:C.goldLight,'left');
 });
 ui.action(hasOwned?L.edit:t('title'),-left-bw/2,y,bw,'edit-team',true,true,choose);
}

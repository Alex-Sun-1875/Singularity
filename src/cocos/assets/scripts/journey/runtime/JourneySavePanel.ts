import {DEFAULT_HERO_NAME} from '../../data/chapters/chapter-01/OpeningJourney';
import {BlockInputEvents,Button,Color,Label,Node,sys,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import type {SaveCatalog,SaveCommand,SaveEntry} from '../../persistence/common/SaveStore';
import {COMBAT_LOADOUTS} from '../../progression/common/CombatLoadouts';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {GoldPanelShell} from '../../shared/ui/GoldPanelShell';
import {PREPARATION_SKINS} from '../../shared/ui/PreparationTheme';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {getArea} from '../../data/world/WorldData';
import {chapterForArea} from '../../data/journey/ChapterJourney';
import {startMenuText as t} from '../locales/StartMenuText';
import {ModalHudCover} from '../../shared/ui/ModalHudCover';

export interface JourneySaveRow {catalog:SaveCatalog;entry:SaveEntry}
export interface SavePanelState {
 rows?:JourneySaveRow[];selected?:JourneySaveRow;confirm?:SaveCommand;notice?:string;error?:boolean;
}
const pad=(n:number)=>String(n).padStart(2,'0');
function dateText(time:number){
 const d=new Date(time);
 return !time||!Number.isFinite(d.getTime())?t('unknownTime'):d.getFullYear()+'/'+pad(d.getMonth()+1)+'/'+pad(d.getDate())+'  '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
}
const location=(entry:SaveEntry)=>entry.detail?getArea(entry.detail.area).name:t('invalid');
const profession=(entry:SaveEntry)=>entry.detail?.family?COMBAT_LOADOUTS[entry.detail.family].name:'';
const summary=(entry:SaveEntry)=>location(entry)+(entry.detail?'  '+profession(entry)+' Lv.'+entry.detail.level:'')+'  ·  '+dateText(entry.time);
export function replacementText(catalog:SaveCatalog,protect?:string){
 const history=catalog.entries.filter(item=>!item.current);
 if(!catalog.entries.some(item=>item.current)||catalog.backedUp||history.length<catalog.limit)return '';
 const oldest=history.filter(item=>item.id!==protect).pop();
 return oldest?summary(oldest):'';
}

function slotName({catalog,entry}:JourneySaveRow){
 if(catalog.quick)return t(entry.current?'quickSlot':'quickBackup');
 return t(entry.current?'normalSlot':'history');
}
function confirmation(catalog:SaveCatalog,item:SaveEntry,command:SaveCommand){
 const deleting=command==='delete',loading=command==='load',hasCurrent=catalog.entries.some(entry=>entry.current);
 const title=t(deleting?'confirmDelete':loading?'confirmLoad':'confirmCopy');
 const hint=deleting?t(item.current?'deleteLive':'deleteHistory'):!loading?t('copyHint'):catalog.recovery?t('corrupt'):t(hasCurrent?'restore':'restoreEmpty');
 const eviction=deleting||catalog.recovery?'':replacementText(catalog,item.id);
 return {title,command,subject:slotName({catalog,entry:item})+' · '+summary(item),hint,eviction};
}

export function showJourneySaves(hud:Hud,state:SavePanelState){
 const {rows,selected}=state,catalog=selected?.catalog,item=selected?.entry;
 const dialog=catalog&&item&&state.confirm?confirmation(catalog,item,state.confirm):undefined;
 hud.clearModal();hud.modal.setSiblingIndex(hud.root.children.length-1);
 const u=Math.max(hud.uiUnit,Math.min(hud.height/405,hud.width/800)),safe=sys.getSafeAreaRect(false),left=Math.max(0,safe.x),right=Math.min(hud.width,safe.x+safe.width);
 const bottom=Math.max(0,safe.y),top=Math.min(hud.height,safe.y+safe.height);
 const width=Math.min(dialog?478:724,(right-left)/u-24),height=Math.min(dialog?(dialog.eviction?288:236):348,(top-bottom)/u-16);
 const overlay=hud.node('JourneySaveOverlay',hud.modal,0,0,hud.width,hud.height);
 overlay.addComponent(ModalHudCover).concealHud(hud);
 overlay.addComponent(BlockInputEvents);
 const shade=overlay.addComponent(CompactGraphics);
 shade.fillColor=new Color(12,9,7,180);shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
 const panel=hud.node('JourneySaves',overlay,(left+right-hud.width)/2,(top+bottom-hud.height)/2,width*u,height*u);
 const hit=48;
 panel.addComponent(GoldPanelShell).configure({title:dialog?.title??t('saves'),width:width*u,height:height*u,hit:hit*u,unit:u,
  mobile:u>1.5||hud.touchTargetSize>=48,titleRuleY:56*u,viewport:hud,fill:C.panel,dismissAction:dialog?undefined:'close'},action=>hud.actions.click(action));
 const label=(parent:Node,name:string,value:string,x:number,y:number,w:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT)=>{
  const l=hud.text(parent,value,x*u,y*u,w*u,size*u,color,size*1.5*u);
  l.node.name=name;l.enableWrapText=false;l.horizontalAlign=align;applyRpgFont(l);return l;
 };
 const button=(action:SaveCommand|'refresh'|'restart.cancel',x:number,y:number,w:number,disabled=false)=>{
  const node=hud.node('SaveAction:'+action,panel,x*u,y*u,w*u,hit*u);
  const cancel=action==='restart.cancel';
  node.addComponent(GoldMenuButton).configure({label:t(action),width:w*u,height:hit*u,unit:u,
   fontSize:15*u,primary:action==='load'||!!dialog&&(action==='copy'||cancel&&dialog.command==='delete'),disabled,ink:action==='delete'?C.red:C.ink},
   ()=>hud.actions.click(cancel?'close':dialog?'saves:confirm':'saves:'+action));
 };
 const center=Label.HorizontalAlign.CENTER,end=Label.HorizontalAlign.RIGHT;
 if(dialog){
  label(panel,'SaveSubject',dialog.subject,0,height/2-85,width-42,16,C.goldLight,center);
  const info=label(panel,'SaveEffect',dialog.hint,0,height/2-132,width-52,15,C.ink,center);
  info.enableWrapText=true;info.node.getComponent(UITransform)!.setContentSize((width-52)*u,52*u);
  if(dialog.eviction){
   label(panel,'Replacing',t('evict'),0,height/2-181,width-42,14,C.muted,center);
   label(panel,'ReplacedSave',dialog.eviction,0,height/2-204,width-42,14,C.goldLight,center);
  }
  const w=(width-58)/2,y=-height/2+39;
  button('restart.cancel',-w/2-6,y,w);
  button(dialog.command,w/2+6,y,w);
  return;
 }
 if(!item||!catalog||!rows){
  UiSkin.asset(panel,'start-menu-rule-v8',140*u,12*u,false).node.setPosition(0,46*u);
  label(panel,'SaveEmpty',t(rows?'empty':'readError'),0,10,width-60,20,C.goldLight,center);
  if(rows)label(panel,'SaveEmptyHint',t('emptyHint'),0,-24,width-60,15,C.muted,center);
  else button('refresh',0,-48,145);
  if(state.notice)label(panel,'SaveNotice',state.notice,0,-74,width-48,14,state.error?C.red:C.green,center);
  return;
 }

 const bodyTop=height/2-66,bodyBottom=-height/2+14,bodyH=bodyTop-bodyBottom,listW=(width-66)*.43;
 const rowH=Math.max(hit,(bodyH-24)/4),listX=-width/2+18+listW/2,divider=listX+listW/2+15;
 const split=hud.node('SaveDivider',panel,divider*u,(bodyTop+bodyBottom)*u/2,u,bodyH*u).addComponent(CompactGraphics);
 split.fillColor=C.line;split.rect(-.35*u,-bodyH*u/2,.7*u,bodyH*u);split.fill();
 const listH=rows.length*(rowH+8)-8;
 const list=listH>bodyH+1?RpgPanel.scroll(hud,panel,listX*u,(bodyTop-bodyH/2)*u,listW*u,bodyH*u,listH*u,u):null;
 if(list){
  const offset=Math.max(0,(rows.indexOf(selected!)+1)*(rowH+8)-8-bodyH);
  list.setPosition(0,(bodyH/2+offset)*u);
 }
 for(const [i,record] of rows.entries()){
  const {entry}=record,y=(list?0:bodyTop)-rowH/2-i*(rowH+8);
  const row=hud.node('SaveRow:'+i,list??panel,list?0:listX*u,y*u,listW*u,rowH*u);
  if(record===selected)UiSkin.asset(row,PREPARATION_SKINS['selection-row'].asset,listW*u,rowH*u,true);
  else{
   const g=row.addComponent(CompactGraphics);g.fillColor=C.inset;g.roundRect(-listW*u/2,-rowH*u/2,listW*u,rowH*u,4*u);g.fill();
   g.strokeColor=C.line;g.lineWidth=.65*u;g.roundRect(-listW*u/2,-rowH*u/2,listW*u,rowH*u,4*u);g.stroke();
  }
  const name=slotName(record);
  label(row,'SaveKind',name,-listW/4+6,10,listW/2-12,14,entry.current?C.green:C.gold);
  label(row,'SaveDate',dateText(entry.time),listW*.21-6,10,listW*.58-12,12,C.muted,end);
  label(row,'SaveArea',location(entry),-listW*.21+6,-10,listW*.58-12,16,entry.detail?C.ink:C.red);
  if(entry.detail)label(row,'SaveLevel',profession(entry)+'  Lv.'+entry.detail.level,listW*.29-6,-10,listW*.42-12,13,C.goldLight,end);
  row.addComponent(Button).transition=Button.Transition.NONE;
  row.on(Button.EventType.CLICK,()=>hud.actions.click('saves:pick:'+i));
 }
 const start=divider+16,detailW=width/2-18-start,cx=start+detailW/2,actionY=bodyBottom+hit/2;
 const d=item.detail,noticeY=actionY+39;
 if(d){
  const heroSize=Math.min(90,bodyH*.34,detailW*.29),infoW=detailW-heroSize-16,infoX=start+heroSize+16+infoW/2;
  const heroY=bodyTop-heroSize/2-4;
  UiSkin.asset(panel,'appearance-hair-'+d.hair,heroSize*u,heroSize*u,false).node.setPosition((start+heroSize/2)*u,heroY*u);
  const chapter=t(chapterForArea(d.area)===3?'chapter3':chapterForArea(d.area)===2?'chapter2':'chapter1');
  const status=d.opening?t('opening'):d.status==='dead'?t('dead'):d.status==='complete'?t('complete'):'';
  label(panel,'SaveChapter',chapter+(status?'  ·  '+status:''),infoX,heroY+26,infoW,14,C.muted);
  label(panel,'SaveLocation',location(item),infoX,heroY,infoW,21,C.goldLight);
  label(panel,'SaveFamily',(d.name??DEFAULT_HERO_NAME)+'  ·  Lv.'+d.level+(d.family?'  ·  '+profession(item):''),infoX,heroY-27,infoW,15);
  const secs=Math.floor(d.seconds),duration=pad(Math.floor(secs/3600))+':'+pad(Math.floor(secs%3600/60))+':'+pad(secs%60);
  const statsY=(heroY-heroSize/2+noticeY)/2;
  label(panel,'SaveDuration',t('playtime')+'   '+duration,cx-detailW*.21,statsY,detailW*.58,14,C.muted);
  label(panel,'SaveGold',t('gold')+'   '+d.gold,cx+detailW*.3,statsY,detailW*.4,14,C.gold,end);
 }else label(panel,'SaveInvalid',t('invalidHint'),cx,bodyTop-bodyH*.32,detailW,15,C.red,center);
 const count=catalog.entries.filter(e=>!e.current).length;
 const hint=state.notice||(catalog.recovery?t('recovery'):t(catalog.quick?'quickBackup':'history')+'   '+count+' / '+catalog.limit);
 label(panel,'SaveNotice',hint,cx,noticeY,detailW,13,state.error?C.red:state.notice?C.green:C.muted,center);
 const buttons=item.current?3:2,buttonW=(detailW-8*(buttons-1))/buttons;
 button('delete',start+buttonW/2,actionY,buttonW);
 if(item.current)button('copy',cx,actionY,buttonW,!d||catalog.recovery||catalog.backedUp);
 button('load',start+detailW-buttonW/2,actionY,buttonW,!d);
}

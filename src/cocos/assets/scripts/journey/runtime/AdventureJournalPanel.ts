import {ButtonComponent as Button,Color,Graphics,Label,Node,ScrollView,UITransform,Vec2,sys} from 'cc';
import {GComponent,GRoot} from 'fairygui-cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {AtlasUi as UI} from '../../shared/ui/AtlasUi';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {applyRpgFont,fitRpgLine} from '../../shared/ui/RpgFont';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {PREPARATION_DESIGN as D,PREPARATION_SKINS} from '../../shared/ui/PreparationTheme';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {MapPanel,type MapFocus} from '../../navigation/runtime/MapPanel';
import {BOUNTY_KINDS,BOUNTY_POLICIES,BOUNTY_LEVEL,BOUNTY_LIMIT,bountyBands,bountyGold,bountyWanted,bountyRoll,type BountyKind,type BountyPolicy} from '../../automation/common/Bounty';
import {shopChapter} from '../../data/trading/Shops';
import {hasLuckyRing} from '../../data/equipment/FieldQuestEquipment';
import {GEM_STATS,GEM_STAT_NAMES,gemName,gemLevelName} from '../../data/gems/Gems';
import {mountGemArtwork} from '../../gems/runtime/GemArtwork';
import {AREAS} from '../../data/world/WorldData';
import {GUILD,POSTINGS} from '../common/MercenaryContracts';
import {boardEntries,journalEntries,journalEntry,defaultJournalEntry,journalMarkers,type JournalEntry,type JournalTarget,type JournalAction} from '../common/AdventureJournal';
import {mercenaryText} from '../locales/MercenaryText';
import {journalUiText as T} from '../locales/AdventureJournalUiText';
import {treasureText} from '../../treasure/locales/TreasureText';

export type JournalMode='journal'|'map';
export type JournalFilter='current'|'completed'|'locations';
export interface JournalOpenOptions {reportOnly?:boolean;mode?:JournalMode;entryId?:string;filter?:JournalFilter;area?:string}
type Layout={x:number;y:number;w:number;h:number;side:number;bodyX:number;bodyY:number;bodyW:number;bodyH:number;rightX:number;rightW:number};
type ScrollState={scroll:ScrollView;key:string};
type DocumentBlock={kind:'title'|'status'|'heading'|'text'|'update'|'button'|'space';text:string;height:number;font?:number;action?:string;disabled?:boolean;current?:boolean;caption?:string};

/** One session-local book: browsing never starts a route or changes quest state. */
export class AdventureJournalPanel {
 private game:GameSession|undefined;private visited:Record<string,boolean>={};private entries:JournalEntry[]=[];
 private mode:JournalMode='journal';private filter:JournalFilter='current';private selected='';private targetId='';private focusMapTarget=false;
 private customPoint:{area:string;point:Point;label:string;objectId?:string}|undefined;
 private expanded=new Set<number>([1]);private futureOpen=false;private offsets=new Map<string,number>();
 private treasureExpanded=new Set<number>();
 private reportOnly=false;
 private tab:'list'|'auto'|'report'|'ring'|'starter'='list';
 private kind:BountyKind='wanted';private policy:BountyPolicy='low';
 private mercenariesOpen=true;private board=false;private previousEntry='';
 private hideCompleted=false;private sideExpanded=new Set<number>();private replayExpanded=new Set<number>();
 private root:GRoot|null=null;private page:GComponent|null=null;private tree:GComponent|null=null;private right:GComponent|null=null;
 private mapHost:GComponent|null=null;private header:GComponent|null=null;
 private leftScroll:ScrollState|undefined;private paperScroll:ScrollState|undefined;
 private unit=1;private pixelUnit=1;private layout:Layout|undefined;private layoutKey='';private modelKey='';private epoch=0;
 private readonly dispose=()=>this.hide();
 constructor(private readonly hud:Hud,private readonly map:MapPanel){}
 get currentMode():JournalMode{return this.mode;}

 show(game:GameSession,visited:Record<string,boolean>,options:JournalOpenOptions={}):void {
  const changedGame=this.game!==game;
  if(changedGame){this.hide();this.game=game;this.mode='journal';this.filter='current';this.selected='';this.targetId='';this.customPoint=undefined;this.expanded=new Set([1]);this.mercenariesOpen=true;this.sideExpanded.clear();this.replayExpanded.clear();this.treasureExpanded.clear();this.hideCompleted=false;this.futureOpen=false;this.offsets.clear();}
  this.reportOnly=!!options.reportOnly;
  const board=this.reportOnly||game.state.dialogue?.id===POSTINGS;
  if(board&&(!this.board||!this.root||changedGame)){
   this.tab=this.reportOnly?'report':'list';this.kind=game.state.bounty&& !bountyWanted(game.state.bounty)?'hunt':'wanted';this.policy='low';
  }
  if(board!==this.board){
   if(board)this.previousEntry=this.selected.startsWith('area:')?'':this.selected;
   this.selected=board||changedGame?'':this.previousEntry;
   this.board=board;this.focusMapTarget=false;this.customPoint=undefined;this.targetId='';
  }
  const overview=options.mode==='map'&&!options.entryId&&!options.area;
  const requested=options.entryId??(options.area?'area:'+options.area:overview?'area:'+game.state.area:undefined);
  if(overview){this.focusMapTarget=false;this.map.openRegion(game.state.area);}
  else if(requested)this.focusMapTarget=true;
  this.visited=visited;const entries=board?boardEntries(game):journalEntries(game),preview=!board&&(requested??this.selected).startsWith('area:')?journalEntry(game,requested??this.selected):null;
  if(preview&&!entries.some(entry=>entry.id===preview.id))entries.push(preview);
  const key=JSON.stringify([entries,this.hud.mapTravel]),changedModel=key!==this.modelKey;this.entries=entries;this.modelKey=key;
  if(options.mode)this.mode=options.mode;if(options.filter)this.filter=options.filter;
  if(requested&&entries.some(entry=>entry.id===requested)){this.selected=requested;this.revealSelection(true);this.targetId='';this.customPoint=undefined;}
  if(!entries.some(entry=>entry.id===this.selected)){this.selected=board?entries.find(e=>e.status==='available')?.id??entries[0]?.id??'':defaultJournalEntry(game);this.revealSelection(true);}
  if(!this.root||this.root.isDisposed){this.hud.clearModal();this.build();return;}
  if(this.layoutKey!==this.signature()){this.rebuild();return;}
  if(changedModel||requested||options.mode||options.filter){this.saveScrolls();this.renderHeader();this.renderTree(!!requested);this.renderRight();}
 }
 handle(action:string):boolean {
  if(!action.startsWith('journal:'))return false;
  if(this.reportOnly)return true;
  if(this.board&&action.startsWith('journal:guild:')){
   const value=action.slice('journal:guild:'.length);
   if(value==='wanted'||value==='hunt')this.kind=value;
   else if(value==='safe'||value==='low'||value==='best')this.policy=value;
   else if(value==='list'||value==='auto'||value==='report'||value==='ring'||value==='starter')this.tab=value;
   this.renderHeader();this.renderRight();return true;
  }
  if(this.board&&!action.startsWith('journal:entry:'))return true;
  if(!this.game||!this.root||this.root.isDisposed)return true;
  this.saveScrolls();
  if(action==='journal:walk-mark'){if(!this.hud.mapTravel.busy&&this.customPoint?.area===this.game.state.area)this.hud.actions.navigate({...this.customPoint,point:{...this.customPoint.point}});return true;}
  if(action.startsWith('journal:mode:')){const mode=action.slice(13);if(mode==='map'){this.show(this.game,this.visited,{mode:'map'});return true;}if(mode==='journal')this.mode=mode;this.renderHeader();this.renderTree(true);this.renderRight();return true;}
  if(action.startsWith('journal:filter:')){const filter=action.slice(15);if(filter==='current'||filter==='completed'||filter==='locations')this.filter=filter;this.renderTree();return true;}
  if(action==='journal:hide-completed'){this.hideCompleted=!this.hideCompleted;this.filter='current';this.renderTree();return true;}
  if(action.startsWith('journal:group:')){const [,kind,chapterId]=action.slice(8).split(':'),chapter=Number(chapterId),set=kind==='side'?this.sideExpanded:kind==='treasure'?this.treasureExpanded:this.replayExpanded;if(Number.isInteger(chapter)){if(set.has(chapter))set.delete(chapter);else set.add(chapter);this.renderTree();}return true;}
  if(action==='journal:mercenaries'){this.mercenariesOpen=!this.mercenariesOpen;this.renderTree();return true;}
  if(action==='journal:future'){this.futureOpen=!this.futureOpen;this.renderTree();return true;}
  if(action.startsWith('journal:marker:')){try{const [entryId,markerId]=action.slice(15).split(':').map(value=>decodeURIComponent(value));this.select(entryId,true,markerId);}catch{}return true;}
  if(action.startsWith('journal:chapter:')){
   const chapter=Number(action.slice(16));if(!Number.isInteger(chapter))return true;
   if(this.selected==='chapter:'+chapter&&this.expanded.has(chapter))this.expanded.delete(chapter);else this.expanded.add(chapter);
   this.select('chapter:'+chapter,false);return true;
  }
  if(action.startsWith('journal:entry:')){try{this.select(decodeURIComponent(action.slice(14)));}catch{}return true;}
  if(action.startsWith('journal:target:')){try{const id=decodeURIComponent(action.slice(15));if(this.entry()?.targets.some(target=>target.id===id)){this.targetId=id;this.focusMapTarget=true;this.mode='map';this.renderHeader();this.renderRight();}}catch{}return true;}
  return true;
 }
 hide():void {
  this.saveScrolls();this.epoch++;this.hud.modalDisposers.delete(this.dispose);this.map.unmount();
  if(this.root&&!this.root.isDisposed){this.root.node.active=false;this.root.node.removeFromParent();this.root.dispose();}
  this.root=null;this.page=null;this.tree=null;this.right=null;this.header=null;this.mapHost=null;this.leftScroll=undefined;this.paperScroll=undefined;
 }
 refreshLayout():void {if(this.root&&!this.root.isDisposed&&this.layoutKey!==this.signature())this.rebuild();}
 /** Read-only view information used by runtime inspection. */
 inspect(){return {mode:this.mode,filter:this.filter,hideCompleted:this.hideCompleted,entryId:this.selected,targetId:this.targetId,upcoming:this.entry()?.status==='upcoming',visible:!!this.root&&!this.root.isDisposed,layout:this.layout,unit:this.unit};}
 private signature():string {const s=sys.getSafeAreaRect(false),m=viewportMetrics.menuRect;return [this.hud.width,this.hud.height,s.x,s.y,s.width,s.height,m?.left,m?.top,m?.right,m?.bottom].join(':');}
 private entry():JournalEntry|undefined {return this.entries.find(entry=>entry.id===this.selected);}
 private revealSelection(adjustFilter=false):void {
  const entry=this.entry();if(!entry||this.board)return;
  this.expanded.add(entry.chapter);if(entry.chapter>3)this.futureOpen=true;
  if(entry.kind==='treasure')this.treasureExpanded.add(entry.chapter);if(entry.kind==='side')this.sideExpanded.add(entry.chapter);if(entry.kind==='replay')this.replayExpanded.add(entry.chapter);
  if(entry.kind==='mercenary')this.mercenariesOpen=true;
  if(entry.status==='completed')this.hideCompleted=false;
  if(adjustFilter)this.filter=entry.kind==='area'?'locations':entry.status==='completed'||entry.kind==='replay'?'completed':'current';
 }
 private select(id:string,expand=true,targetId=''):void {
  if(!this.entries.some(entry=>entry.id===id))return;
  this.focusMapTarget=true;this.selected=id;this.targetId=targetId;this.customPoint=undefined;if(expand)this.revealSelection(true);
  this.renderHeader();this.renderTree(true);this.renderRight();
 }
 private later(action:string):void {
  const epoch=this.epoch;void Promise.resolve().then(()=>{if(epoch===this.epoch&&this.root&&!this.root.isDisposed){if(!this.handle(action))this.hud.actions.click(action);}});
 }
 private saveScrolls():void {for(const state of [this.leftScroll,this.paperScroll])if(state?.scroll.isValid)this.offsets.set(state.key,Math.max(0,state.scroll.getScrollOffset().y));}
 private rebuild():void {this.hide();this.build();}
 private get hit():number {return Math.max(48*this.unit,48*this.pixelUnit);}
 private build():void {
  if(!this.game)return;this.epoch++;const w=this.hud.width,h=this.hud.height,cssH=viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio);this.pixelUnit=h/Math.max(1,cssH);
  const safe=sys.getSafeAreaRect(false),base=Math.min(w/844,h/390),availableW=Math.max(1,safe.width-16*this.pixelUnit),availableH=Math.max(1,safe.height-16*this.pixelUnit);
  this.unit=Math.min(base,availableW/766,availableH/354);const u=this.unit,pw=766*u,ph=354*u;
  const x=safe.x+(safe.width-pw)/2,y=h-safe.y-safe.height+(safe.height-ph)/2,bodyX=x+14*u,bodyY=y+72*u,bodyW=pw-28*u,bodyH=ph-80*u,side=228*u;
  this.layout={x,y,w:pw,h:ph,side,bodyX,bodyY,bodyW,bodyH,rightX:bodyX+side+16*u,rightW:bodyW-side-16*u};this.layoutKey=this.signature();
  this.hud.modal.getComponent(UITransform)!.setContentSize(w,h);
  const root=this.root=GRoot.create();this.hud.modal.addChild(root.node);root.onWinResize();root.name='AdventureJournal';root.node.name='AdventureJournal';
  const page=this.page=UI.place(root,new GComponent(),'AdventureJournalPage',0,0,w,h);page.opaque=true;
  UI.fill(page,'JournalBackdrop',0,0,w,h,new Color(C.background.r,C.background.g,C.background.b,D.shell.backdropAlpha));
  const book=UI.place(page,new GComponent(),'JournalWindow',x,y,pw,ph);book.opaque=true;
  const mask=book.node.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;const clip=mask.subComp as Graphics;clip.clear();clip.roundRect(0,-ph,pw,ph,13*u);clip.fill();
  UI.fill(book,'BookBase',0,0,pw,ph,C.background);UI.image(book,'BookSurface','prep-surface-v2',0,0,pw,ph,Color.WHITE);
  this.header=UI.place(book,new GComponent(),'JournalHeader',0,0,pw,64*u);
  this.tree=UI.place(book,new GComponent(),'JournalDirectory',14*u,72*u,side,bodyH);
  this.right=UI.place(book,new GComponent(),'JournalReadingPane',14*u+side+16*u,72*u,this.layout.rightW,bodyH);
  const border=UI.place(book,new GComponent(),'BookMetalFrame',0,0,pw,ph);border.touchable=false;
  UiSkin.asset(border.node,D.frame.asset,pw,ph,true,D.frame.pixelScaleLogical*u).node.setPosition(pw/2,-ph/2);
  this.hud.modalDisposers.add(this.dispose);this.renderHeader();this.renderTree(true);this.renderRight();
 }
 private renderHeader():void {
  const header=this.header,l=this.layout;if(!header||!l)return;header.removeChildren(0,-1,true);this.clearNative(header);const u=this.unit;
  UI.image(header,'HeaderMaterial','prep-header-v2',0,0,l.w,64*u,Color.WHITE);UI.image(header,'HeaderRule','prep-shell-rule-v5',10*u,61*u,l.w-20*u,6*u,Color.WHITE);
  UI.image(header,'HeaderBrand','prep-logo-v5',62*u,22.5*u,70*u,19*u,Color.WHITE);
  const separator=this.hud.node('JournalBrandSeparator',header.node,145*u,-32*u,u,14*u),g=separator.addComponent(CompactGraphics);g.strokeColor=C.line;g.lineWidth=.6*u;g.moveTo(0,-7*u);g.lineTo(0,7*u);g.stroke();
  const close=this.board&&!this.reportOnly?(this.tab==='starter'||this.tab==='ring'?'journal:guild:list':'choice:leave'):'close';
  this.label(header.node,this.board?mercenaryText('guild'):T('title'),160*u,0,138*u,64*u,14*u,F.color('text.secondary')).verticalAlign=Label.VerticalAlign.CENTER;
  GoldPanelHeader.attach(header.node,{width:l.w,centerX:l.w/2,centerY:-32*u,unit:Math.max(u,this.pixelUnit),hit:this.hit,inset:12*u,viewport:this.hud,action:close,dismissSide:'left'},()=>this.later(close));
  if(this.board){this.guildHeader(header);return;}
  for(const [index,mode,label]of [[0,'map',T('map')],[1,'journal',T('tasks')]] as const){const button=this.button(header.node,label,(307+index*80)*u,8*u,72*u,'journal:mode:'+mode,false,true,true,17*u),text=button.getComponentInChildren(Label)!;text.color=this.mode===mode?F.color(D.colorRoles.selected):F.color(D.colorRoles.ink);text.lineHeight=17*u*1.3;if(this.mode===mode)UiSkin.asset(button,'prep-active-v5',82*u,7*u,false).node.setPosition(0,-this.hit/2+8.5*u);}
  const chapter=this.entries.find(entry=>entry.id==='chapter:'+this.entry()?.chapter),captionW=200*u;
  const caption=this.label(header.node,chapter?.title??'',l.w-78*u-captionW,0,captionW,64*u,11*u,F.color('text.secondary'));caption.horizontalAlign=Label.HorizontalAlign.RIGHT;caption.verticalAlign=Label.VerticalAlign.CENTER;caption.enableWrapText=false;
 }
 private clearNative(component:GComponent):void {for(const node of [...component.node.children])if(node!==component.displayListContainer){node.active=false;node.removeFromParent();node.destroy();}}
 private renderTree(reveal=false):void {
  const tree=this.tree,l=this.layout;if(!tree||!l)return;tree.visible=this.mode==='journal'&&!this.board;if(!tree.visible)return;
  this.leftScroll=undefined;tree.removeChildren(0,-1,true);this.clearNative(tree);const u=this.unit,w=l.side,innerW=w-14*u,rowH=this.hit;
  const rule=this.hud.node('JournalTreeDivider',tree.node,w-u,-l.bodyH/2,u,l.bodyH),g=rule.addComponent(CompactGraphics);g.strokeColor=F.color('text.preparationAccent',90);g.lineWidth=.5*u;g.moveTo(0,-l.bodyH/2);g.lineTo(0,l.bodyH/2);g.stroke();
  this.label(tree.node,T(this.filter==='locations'?'locations':'taskLog'),0,5*u,96*u,30*u,18*u,F.color(D.colorRoles.accent));
  if(this.filter==='locations')this.button(tree.node,T('tasks'),innerW-112*u,0,112*u,'journal:filter:current',false,true,true,11*u);
  else {const toggle=this.button(tree.node,'',innerW-112*u,0,112*u,'journal:hide-completed',false,true,true,11*u),mark=this.hud.node('JournalCompletedCheck',toggle,-48*u,0,11*u,11*u),ink=mark.addComponent(CompactGraphics);ink.strokeColor=C.line;ink.lineWidth=u;ink.rect(-5.5*u,-5.5*u,11*u,11*u);ink.stroke();if(this.hideCompleted){ink.fillColor=F.color(D.colorRoles.selected);ink.rect(-3*u,-3*u,6*u,6*u);ink.fill();}const text=this.label(toggle,T('hideCompleted'),-39*u,-this.hit/2,90*u,this.hit,11*u,F.color('text.secondary'));text.verticalAlign=Label.VerticalAlign.CENTER;}
  type Row={entry?:JournalEntry;text:string;secondary?:string;action?:string;indent:number;h:number;disclosure?:boolean;open?:boolean};const rows:Row[]=[];
  const leaf=(entry:JournalEntry)=>rows.push({entry,text:entry.title,secondary:entry.artifactSearch?T('artifactShort'):entry.statusText,indent:19*u,h:rowH,action:'journal:entry:'+encodeURIComponent(entry.id)});
  if(this.filter==='locations'){
   for(const entry of this.entries.filter(entry=>entry.kind==='area'&&entry.targets.some(target=>target.known)))rows.push({entry,text:entry.title,secondary:entry.statusText,indent:0,h:rowH,action:'journal:entry:'+encodeURIComponent(entry.id)});
   if(!rows.length)rows.push({text:T('emptyLocations'),indent:0,h:rowH});
  }else{
   const signed=this.entries.filter(e=>e.kind==='mercenary'&&(!this.hideCompleted||e.status!=='completed'));
   if(signed.length){
    rows.push({text:mercenaryText('group'),secondary:String(signed.length),indent:0,h:rowH,action:'journal:mercenaries',disclosure:true,open:this.mercenariesOpen});
    if(this.mercenariesOpen)signed.forEach(leaf);
   }
   for(const chapter of this.entries.filter(entry=>entry.kind==='chapter'&&(entry.chapter<=3||this.futureOpen))){
    rows.push({entry:chapter,text:chapter.title,secondary:chapter.status==='upcoming'?T('readOnly'):'',indent:0,h:rowH,action:'journal:chapter:'+chapter.chapter,disclosure:true,open:this.expanded.has(chapter.chapter)});
    if(!this.expanded.has(chapter.chapter)||chapter.status==='upcoming')continue;
    const children=this.entries.filter(entry=>entry.parentId===chapter.id&&entry.kind!=='area'&&(!this.hideCompleted||entry.status!=='completed'));children.filter(entry=>entry.kind==='main').forEach(leaf);
    for(const kind of ['side','treasure','replay'] as const){const group=children.filter(entry=>entry.kind===kind);if(!group.length)continue;const set=kind==='side'?this.sideExpanded:kind==='treasure'?this.treasureExpanded:this.replayExpanded,open=set.has(chapter.chapter)||this.filter==='completed'&&kind==='replay';rows.push({text:T(kind),secondary:String(group.length),indent:0,h:rowH,action:'journal:group:'+kind+':'+chapter.chapter,disclosure:true,open});if(open)group.forEach(leaf);}
   }
   rows.push({text:T('later'),indent:0,h:rowH,action:'journal:future',disclosure:true,open:this.futureOpen});
  }
  const top=this.hit+8*u,viewH=Math.max(this.hit,l.bodyH-top),contentH=rows.reduce((sum,row)=>sum+row.h,0)+8*u,width=innerW-6*u;
  const content=RpgPanel.scroll(this.hud,tree.node,width/2,-top-viewH/2,width,viewH,contentH,u),scroll=content.parent!.parent!.getComponent(ScrollView)!;content.parent!.parent!.name='JournalDirectoryScroll';const key='tree:'+this.filter;this.leftScroll={scroll,key};let y=0,selectionY:number|undefined;
  for(const row of rows){const selected=row.entry?.id===this.selected;if(selected)selectionY=y;const x=-width/2+row.indent,rw=width-row.indent;
   if(row.action){const n=this.button(content,'',x,y,rw,row.action,false,true,true,14*u,row.h);if(selected)UiSkin.asset(n,PREPARATION_SKINS[row.entry?.artifactSearch?'selection-row':'skill-selected'].asset,rw,28*u,true);
    const reserve=row.secondary?Math.min(55*u,rw*.32):0,tx=-rw/2+(row.disclosure?17:4)*u,title=this.label(n,fitRpgLine(row.text,rw-(row.disclosure?21:8)*u-reserve,14*u),tx,-row.h/2,rw-(row.disclosure?21:8)*u-reserve,row.h,14*u,selected?F.color(D.colorRoles.accent):row.entry?.status==='completed'?F.color('text.secondary'):F.color(D.colorRoles.ink));title.verticalAlign=Label.VerticalAlign.CENTER;
    if(row.disclosure){const mark=this.hud.node('JournalDisclosure',n,-rw/2+7*u,0,8*u,8*u),glyph=mark.addComponent(CompactGraphics);glyph.fillColor=C.muted;if(row.open){glyph.moveTo(-3.5*u,2*u);glyph.lineTo(3.5*u,2*u);glyph.lineTo(0,-2*u);}else{glyph.moveTo(-2*u,3.5*u);glyph.lineTo(2*u,0);glyph.lineTo(-2*u,-3.5*u);}glyph.close();glyph.fill();}
    if(row.secondary){const status=this.label(n,row.secondary,rw/2-reserve-4*u,-row.h/2,reserve,row.h,11*u,F.color(row.entry?.artifactSearch?'quality.artifact':'text.secondary'));status.horizontalAlign=Label.HorizontalAlign.RIGHT;status.verticalAlign=Label.VerticalAlign.CENTER;status.enableWrapText=false;}
   }else this.label(content,row.text,x+4*u,y+4*u,rw-8*u,row.h-8*u,13*u,F.color('text.secondary'));y+=row.h;
  }
  let offset=this.offsets.get(key)??0;if(reveal&&selectionY!==undefined&&(selectionY<offset||selectionY+rowH>offset+viewH))offset=Math.max(0,selectionY-4*u);scroll.scrollToOffset(new Vec2(0,Math.min(Math.max(0,contentH-viewH),offset)),0);
 }
 private selectedTarget(entry:JournalEntry):JournalTarget|undefined {return entry.targets.find(target=>target.id===this.targetId)??entry.targets.find(target=>target.current)??entry.targets[0];}
 private renderRight():void {
  const right=this.right,l=this.layout,game=this.game,root=this.root;if(!right||!l||!game||!root)return;
  const wide=this.board||this.mode==='map',width=wide?l.bodyW:l.rightW;this.tree!.visible=!wide;right.setPosition((wide?l.bodyX:l.rightX)-l.x,l.bodyY-l.y);right.setSize(width,l.bodyH);
  const entry=this.entry();
  if(this.mode==='map'&&entry&&entry.status!=='upcoming'){
   this.paperScroll=undefined;
   if(this.mapHost&&(this.mapHost.width!==width||this.mapHost.height!==l.bodyH)){this.map.unmount();this.mapHost.dispose();this.mapHost=null;}
   if(!this.mapHost){right.removeChildren(0,-1,true);this.clearNative(right);this.mapHost=UI.place(right,new GComponent(),'JournalMapPane',0,0,width,l.bodyH);}
   const target=this.selectedTarget(entry),custom=this.customPoint?.area===game.state.area?this.customPoint:undefined;
   const focus:MapFocus|undefined=custom?{area:custom.area,point:custom.point,entryId:entry.id,custom:true}:target&&this.focusMapTarget?{area:target.area,point:target.point,entryId:entry.id,markerId:target.id,regionOnly:target.regionOnly}:undefined;
   this.map.mount(game,this.visited,{host:this.mapHost,root,width,height:l.bodyH,unit:this.unit,minTouch:this.hit,markers:journalMarkers(game,entry.id),...(focus?{focus}:{}),selection:this.mapSelection(entry,target),onSelectMarker:(id,markerId)=>this.later('journal:marker:'+encodeURIComponent(id)+':'+encodeURIComponent(markerId??'')),onSelectArea:area=>this.later('journal:entry:'+encodeURIComponent('area:'+area)),onSelectPoint:point=>{this.customPoint={...point,point:{...point.point}};this.map.updateSelection(this.mapSelection(entry,target));},onClearPoint:()=>{this.customPoint=undefined;this.map.updateSelection(this.mapSelection(entry,target));}});
   return;
  }
  if(this.mapHost){this.map.unmount();this.mapHost=null;}right.removeChildren(0,-1,true);this.clearNative(right);this.paperScroll=undefined;
  if(this.board&&this.tab!=='starter'){this.renderGuild();return;}
  if(entry?.commission)this.renderContract(entry);else this.renderPaper(entry);
 }
 private mapSelection(entry:JournalEntry,target?:JournalTarget){
  const custom=this.customPoint?.area===this.game?.state.area?this.customPoint:undefined,primary=target?.regionOnly?undefined:this.targetAction(entry,target),notice=this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):'');
  const action=custom?'journal:walk-mark':primary?.action;
  const detail=target?.regionOnly?T('searchRegion'):target&&!target.known?T('unknownPlace',{name:target.label}):entry.statusText;
  return {label:custom?.label??target?.label??entry.title,detail:notice||detail,action,detailAction:'journal:mode:journal',actionLabel:custom?T('walkMark'):primary?T(primary.action.startsWith('map-travel:')?'travel':'go'):undefined,enabled:!!action&&!this.hud.mapTravel.busy,onAction:action?()=>this.later(action):undefined,onDetail:()=>this.later('journal:mode:journal')};
 }
 private targetAction(entry:JournalEntry,target?:JournalTarget):JournalAction|undefined {
  if(!target||target.status==='completed'||entry.status==='upcoming')return;
  const owner=this.entries.find(value=>value.id===target.entryId)??entry;
  const allowed=owner.actions.filter(action=>!action.disabled);
  const direct=allowed.find(action=>action.id===target.id);if(direct)return direct;
  if(target.eventId)return allowed.find(action=>action.action==='journey-field-go:'+target.eventId);
  if(owner.kind==='area')return allowed.find(action=>action.action==='map-travel:'+target.area);
  if(target.current&&owner.kind==='main')return allowed.find(action=>action.action==='journey-go:'+owner.id.slice(5));
  return;
 }
 private guildText(parent:Node,value:string,x:number,y:number,w:number,size=14,color=F.color(D.colorRoles.ink),align=Label.HorizontalAlign.LEFT){
  const u=this.unit,h=(size+10)*u;
  const label=this.label(parent,value,x*u,y*u,w*u,h,size*u,color);
  label.horizontalAlign=align;label.verticalAlign=Label.VerticalAlign.CENTER;label.enableWrapText=false;
  return label;
 }
 private guildHeader(header:GComponent){
  const u=this.unit,done=this.game!.bountyLedger().records.length;
  for(const [i,id] of (['list','auto','report'] as const).entries()){
   if(this.reportOnly&&id!=='report')continue;
   const active=this.tab===id||id==='list'&&(this.tab==='ring'||this.tab==='starter');
   const tab=this.button(header.node,mercenaryText(id),(this.reportOnly?336:244+i*94)*u,8*u,94*u,'journal:guild:'+id,false,!this.reportOnly,true,17*u);
   tab.getComponentInChildren(Label)!.color=F.color(active?D.colorRoles.selected:D.colorRoles.ink);
   if(active)UiSkin.asset(tab,'prep-active-v5',84*u,7*u,false).node.setPosition(0,-this.hit/2+8*u);
  }
  this.guildText(header.node,mercenaryText('today'),618,13,64,12,F.color('text.secondary'));
  this.guildText(header.node,done+' / '+BOUNTY_LIMIT,682,11,54,14,F.color(D.colorRoles.accent),Label.HorizontalAlign.RIGHT);
  const ticks=this.hud.node('GuildTally',header.node,618*u,-40*u,1,1).addComponent(CompactGraphics);
  for(let i=0;i<BOUNTY_LIMIT;i++){
   ticks.fillColor=i<done?F.color(D.colorRoles.accent):C.line;ticks.rect(i*12*u,0,9*u,3*u);ticks.fill();
  }
 }
 private renderGuild(){
  const game=this.game!,s=game.state,u=this.unit,host=this.right!,sheet=UI.place(host,new GComponent(),'GuildBoard',0,0,host.width,host.height);
  const p=sheet.node,t=mercenaryText,ledger=game.bountyLedger(),count=ledger.records.length;
  const gold=F.color(D.colorRoles.accent),muted=F.color('text.secondary'),ink=F.color(D.colorRoles.ink),end=Label.HorizontalAlign.RIGHT;
  const rule=(x:number,y:number,w:number)=>UI.image(sheet,'GuildRule','prep-rule-v5',x*u,y*u,w*u,5*u,Color.WHITE);
  const divide=(x:number)=>{
   const g=this.hud.node('GuildDivider',p,x*u,-107*u,u,198*u).addComponent(CompactGraphics);
   g.strokeColor=F.color('text.preparationAccent',90);g.lineWidth=.7*u;g.moveTo(0,-99*u);g.lineTo(0,99*u);g.stroke();
  };
  const text=(value:string,x:number,y:number,w:number,size=14,color=ink,align=Label.HorizontalAlign.LEFT)=>this.guildText(p,value,x,y,w,size,color,align);
  const gem=(tier:number,x:number,y:number,size=23)=>mountGemArtwork(p,tier,size*u).setPosition(x*u,-y*u);
  const coin=(x:number,y:number)=>UiSkin.asset(p,D.artwork.coin,16*u,16*u,false).node.setPosition(x*u,-y*u);
  const footer=host.height-this.hit,cta=(title:string,action:string,enabled=true)=>{
   const button=this.button(p,title,607*u,footer,125*u,action,false,enabled,false,15*u,this.hit,true);
   if(enabled)button.getComponentInChildren(Label)!.color=C.dark;
  };
  UI.image(sheet,'GuildFooter','prep-shell-rule-v5',0,footer-6*u,host.width,6*u,Color.WHITE);
  const colors=[C.ink,new Color(137,205,159),new Color(128,202,229),new Color(202,171,232),new Color(248,204,128),new Color(246,138,124)];
  if(this.tab==='report'){
   divide(364);
   const records=ledger.records.map(order=>({order,...bountyRoll(s.seed,order,order.outcome)}));
   text(t('summary'),6,4,207,17,gold);text(t('total',{n:count}),220,7,121,12,muted,end);rule(5,35,338);
   const tiers=Array.from(new Set([...bountyBands(s.progression.level).map(row=>row.tier),...records.map(r=>r.tier)])).sort((a,b)=>a-b);
   tiers.forEach((tier,i)=>{
    const w=338/tiers.length,x=5+i*w;
    gem(tier,x+w/2,72,39);text(gemLevelName(tier)+'级 ×'+records.filter(r=>r.tier===tier).length,x,94,w,13,colors[tier],Label.HorizontalAlign.CENTER);
   });
   GEM_STATS.forEach((stat,i)=>{
    text(GEM_STAT_NAMES[stat],5+68*i,119,68,12,muted,Label.HorizontalAlign.CENTER);
    text('×'+records.filter(r=>r.stat===stat).length,5+68*i,138,68,14,gold,Label.HorizontalAlign.CENTER);
   });
   rule(5,169,338);text(t('drill',{n:count}),6,183,170,14,muted);coin(245,195);text(t('earned',{n:records.reduce((n,r)=>n+r.gold,0)}),255,183,86,14,gold,end);
   text(t('history'),381,4,146,17,gold);text(t('guide'),510,7,220,11,muted,end);rule(380,30,351);
   if(!count)text(t('none'),382,91,344,14,muted,Label.HorizontalAlign.CENTER);
   const list=RpgPanel.scroll(this.hud,p,555*u,-123*u,350*u,171*u,records.length*42*u,u);
   records.forEach(({order,first,second,stat,tier,gold:amount},i)=>{
    const y=i*42+9;
    this.guildText(list,t(bountyWanted(order)?'wanted':'hunt'),-170,y,42,13,muted);
    this.guildText(list,first.join('/')+(second.length?' → '+second.join('/'):order.outcome==='lost'?' ×':''),-129,y,132,12,gold);
    mountGemArtwork(list,tier,19*u).setPosition(16*u,-(y+12)*u);
    this.guildText(list,GEM_STAT_NAMES[stat],30,y,84,12,colors[tier]);
    UiSkin.asset(list,D.artwork.coin,14*u,14*u,false).node.setPosition(132*u,-(y+12)*u);
    this.guildText(list,String(amount),142,y,28,13,ink,end);
   });
   text(t('reset'),8,238,565,13,muted);cta(t('done'),this.reportOnly?'close':'choice:leave');return;
  }
  if(this.tab==='ring'){
   UiSkin.sprite(p,'equipment/v3/lucky-ring',168*u,168*u).node.setPosition(130*u,-105*u);divide(254);
   text(t('pair'),280,10,445,19,gold);rule(280,44,442);
   this.label(p,t('ringRule')+'\n\n'+t('ringHow'),280*u,61*u,435*u,150*u,15*u,ink);
   text(t(hasLuckyRing(s.equipment)?'ringOn':'ringOff'),8,237,230,14,gold);cta(t('back'),'journal:guild:list');return;
  }
  const auto=this.tab==='auto',wanted=this.kind==='wanted',order=s.bounty,locked=s.progression.level<BOUNTY_LEVEL;
  const offers=game.mercenaries.guildOffers(),selected=offers.find(o=>o.kind===this.kind);
  for(const [i,kind] of BOUNTY_KINDS.entries()){
   const offer=offers.find(o=>o.kind===kind),area=order&&bountyWanted(order)===(kind==='wanted')?order.area:offer?.area;
   this.contractCard(p,{id:kind,status:'available',title:t(kind==='wanted'?'outlaw':'wolf'),statusText:'',
    commission:{art:'guild-'+kind+'-v1',category:t(kind),place:area?AREAS[area].name:'—'}},(6+i*(auto?155:208))*u,(auto?42:6)*u,kind);
  }
  if(auto){
   divide(327);text(t('category'),6,4,240,17,gold);text(t('policy'),347,4,165,17,gold);text(t('risk'),491,8,240,12,muted,end);
   for(const [i,policy] of BOUNTY_POLICIES.entries()){
    const active=policy===this.policy;
    const button=this.button(p,'',347*u,(40+59*i)*u,383*u,'journal:guild:'+policy,false,true,true,14*u,52*u);
    const box=this.hud.node('Policy',button,0,0,383*u,52*u).addComponent(CompactGraphics);
    box.fillColor=active?new Color(40,53,68,220):new Color(37,28,19,110);
    box.roundRect(-191*u,-25*u,382*u,50*u,6*u);box.fill();
    box.strokeColor=active?gold:C.line;box.lineWidth=u;box.circle(-172*u,0,7*u);box.stroke();
    if(active){box.fillColor=gold;box.circle(-172*u,0,3.5*u);box.fill();}
    this.guildText(button,t(policy),-154,-25,330,15,ink);
    this.guildText(button,t(`${policy}Help`),-154,-2,338,12,muted);
   }
  }else{
   divide(426);
   const pinned=order&&bountyWanted(order)===wanted?order:undefined;
   const level=pinned?.level??Math.max(BOUNTY_LEVEL,s.progression.level),chapter=pinned?.chapter??shopChapter(s);
   text(t('reward'),444,3,133,17,gold);text(locked?t('preview'):t('prize',{level}),565,7,166,12,muted,end);
   rule(442,29,291);rule(442,176,291);
   const bands=bountyBands(level);
   bands.forEach(({tier,lo,hi},i)=>{
    const y=105+(i-(bands.length-1)/2)*Math.min(46,140/bands.length);
    gem(tier,458,y,24);text(gemName(tier),481,y-13,143,15,colors[tier]);
    text(t('face',{range:lo===hi?String(hi):lo+'～'+hi}),620,y-13,111,15,ink,end);
   });
   text(t('drill',{n:1}),444,186,121,13,muted);
   const range=t('goldRange',{lo:bountyGold(chapter,1),hi:bountyGold(chapter,20)});
   coin(722-this.textWidth(range,13),198);text(range,548,186,183,13,gold,end);
  }
  const ring=this.button(p,'',5*u,footer,162*u,'journal:guild:ring',false,true,true);
  UiSkin.asset(ring,PREPARATION_SKINS.socket.asset,40*u,40*u,true).node.setPosition(-61*u,0);
  UiSkin.sprite(ring,'equipment/v3/lucky-ring',36*u,36*u).node.setPosition(-61*u,0);
  this.guildText(ring,t('ring')+'  ›',-33,-13,116,15,gold);
  const hint=locked?t('locked'):order?t('ongoing'):auto?t('remaining',{n:BOUNTY_LIMIT-count}):t(wanted?'outlawHint':'wolfHint');
  text(hint,181,237,409,13,muted,end);
  if(order)cta(t('log'),'choice:journal');
  else if(count>=BOUNTY_LIMIT)cta(t('full'),'journal:guild:report');
  else if(locked)cta(t('intro'),'journal:guild:starter',this.entries.length>0);
  else cta(t(auto?wanted?'runWanted':'runHunt':wanted?'takeWanted':'takeHunt'),'choice:'+(auto?'run:'+this.policy+':':'sign:')+selected?.token,!!selected);
 }
 private contractCard(parent:Node,item:Pick<JournalEntry,'id'|'title'|'status'|'statusText'>&{commission?:Pick<NonNullable<JournalEntry['commission']>,'art'|'category'|'place'>},x:number,y:number,kind?:BountyKind){
  const u=this.unit,compact=this.tab==='auto',w=(kind?compact?145:195:140)*u,h=(kind?compact?166:203:200)*u,c=item.commission!,selected=kind?kind===this.kind:this.board&&item.id===this.selected;
  const action=kind?'journal:guild:'+kind:'journal:entry:'+encodeURIComponent(item.id),card=this.hud.node(this.board?action:'ContractPortrait',parent,x+w/2,-y-h/2,w,h);
  const art=UiSkin.asset(card,c.art,w,h,false);
  if(selected)art.color=new Color(220,237,255);
  if(this.board){
   const button=card.addComponent(Button);button.transition=Button.Transition.NONE;
   ButtonSurface.attach(card,{width:w,height:h,radius:7*u,overlay:true,after:art.node});
   card.on(Button.EventType.CLICK,()=>this.later(action));
  }
  const edge=selected?new Color(135,180,202):new Color(156,116,67),ink=F.color(D.colorRoles.ink);
  const trim=this.hud.node('ContractFrame',card,0,0,w,h).addComponent(CompactGraphics);
  trim.strokeColor=edge;trim.lineWidth=(selected?2.2:1)*u;trim.roundRect(-w/2,-h/2,w,h,7*u);trim.stroke();
  if(selected){
   const cx=w/2-16*u,cy=h/2-17*u;
   trim.fillColor=new Color(18,37,52);trim.circle(cx,cy,9*u);trim.fill();trim.lineWidth=u;trim.circle(cx,cy,9*u);trim.stroke();
   trim.strokeColor=Color.WHITE;trim.lineWidth=1.4*u;trim.moveTo(cx-4*u,cy);trim.lineTo(cx-u,cy-3*u);trim.lineTo(cx+4*u,cy+3*u);trim.stroke();
  }
  const signed=this.board&&!kind&&item.status!=='available',badge=signed?item.statusText:c.category,bw=Math.max(51*u,this.textWidth(badge,13*u)+21*u);
  const warrant=kind==='wanted'||item.id===GUILD&&c.art==='contract-sweep-v1';
  const seal=UiSkin.asset(card,PREPARATION_SKINS[warrant||signed||item.status==='completed'?'badge-gold':'badge-teal'].asset,bw,24*u,true);
  seal.node.setPosition(-w/2+7*u+bw/2,h/2-19*u);
  const text=this.label(card,badge,-w/2+7*u,-h/2+7*u,bw,24*u,13*u,ink);
  text.horizontalAlign=Label.HorizontalAlign.CENTER;text.verticalAlign=Label.VerticalAlign.CENTER;
  const titleSize=Math.min((kind&&!compact?20:18)*u,(w-18*u)/this.textWidth(item.title,1));
  this.label(card,item.title,-w/2+10*u,h/2-57*u,w-18*u,29*u,titleSize,ink);
  const px=-w/2+15*u,py=-h/2+20*u;
  trim.strokeColor=F.color(D.colorRoles.accent);trim.lineWidth=1.2*u;
  trim.circle(px,py,3.5*u);trim.stroke();trim.moveTo(px-3*u,py-2*u);trim.lineTo(px,py-7*u);trim.lineTo(px+3*u,py-2*u);trim.stroke();
  this.label(card,fitRpgLine(c.place,w-32*u,12*u),-w/2+24*u,h/2-27*u,w-32*u,20*u,12*u,ink);
 }
 private renderContract(entry:JournalEntry):void{
  const right=this.right!,u=this.unit,h=this.layout!.bodyH,w=right.width,footer=h-this.hit;
  const sheet=UI.place(right,new GComponent(),'ContractSheet',0,0,w,h),c=entry.commission!;
  const cards=this.board?this.entries:[entry],start=5*u,step=151*u,top=(footer-204*u)/2;
  cards.forEach((item,i)=>this.contractCard(sheet.node,item,start+i*step,top));
  const dividerX=start+cards.length*step+3*u,x=dividerX+15*u,dw=w-x-6*u,ink=F.color(D.colorRoles.ink),gold=F.color(D.colorRoles.accent);
  const divider=this.hud.node('ContractDivider',sheet.node,dividerX,-top-100*u,u,200*u).addComponent(CompactGraphics);
  divider.strokeColor=F.color('text.preparationAccent',95);divider.lineWidth=.7*u;divider.moveTo(0,100*u);divider.lineTo(0,-100*u);divider.stroke();
  this.label(sheet.node,entry.title,x,top,dw-68*u,30*u,19*u,gold);
  const status=this.label(sheet.node,entry.statusText,x+dw-68*u,top+5*u,68*u,23*u,12*u,F.color(D.colorRoles.selected));
  status.horizontalAlign=Label.HorizontalAlign.RIGHT;
  UI.image(sheet,'ContractTitleRule','prep-rule-v5',x,top+29*u,dw,5*u,Color.WHITE);
  const storyH=this.textHeight(entry.summary,dw-4*u,14*u),goalH=this.textHeight(c.goal,dw-4*u,14*u),viewH=123*u;
  const doc=RpgPanel.scroll(this.hud,sheet.node,x+dw/2,-top-38*u-viewH/2,dw,viewH,storyH+goalH+35*u,u);
  this.label(doc,entry.summary,-dw/2,0,dw,storyH,14*u,ink);
  this.label(doc,mercenaryText('objective'),-dw/2,storyH+9*u,dw,22*u,14*u,gold);
  this.label(doc,c.goal,-dw/2,storyH+32*u,dw,goalH,14*u,ink);
  UI.image(sheet,'ContractRewardRule','prep-rule-v5',x,top+163*u,dw,5*u,Color.WHITE);
  this.label(sheet.node,mercenaryText(entry.status==='completed'?'paidReward':'reward'),x,top+174*u,dw*.5,26*u,15*u,gold);
  const amountW=this.textWidth(c.amount,16*u)+6*u;
  if(entry.id===GUILD&&this.game?.state.bounty)mountGemArtwork(sheet.node,bountyBands(this.game.state.bounty.level)[0].tier,20*u).setPosition(x+dw-amountW-12*u,-top-186*u);
  else UiSkin.asset(sheet.node,D.artwork.coin,18*u,18*u,false).node.setPosition(x+dw-amountW-11*u,-top-186*u);
  this.label(sheet.node,c.amount,x+dw-amountW,top+173*u,amountW,27*u,16*u,ink).horizontalAlign=Label.HorizontalAlign.RIGHT;
  UI.image(sheet,'ContractFooterRule','prep-shell-rule-v5',0,footer-5*u,w,6*u,Color.WHITE);
  const primary=entry.actions.find(a=>a.primary),warp=entry.actions.find(a=>a.action.startsWith('map-travel:'));
  const main=warp??primary,buttonW=124*u;
  let end=w-6*u;
  if(main){
   end-=buttonW;this.button(sheet.node,main.label,end,footer,buttonW,main.action,false,!main.disabled,false,15*u,this.hit,true);
   if(!this.board&&primary){
    end-=buttonW+10*u;
    this.button(sheet.node,warp?primary.label:T('viewMap'),end,footer,buttonW,warp?primary.action:'journal:mode:map',false,!warp||!primary.disabled);
   }
  }
  const notice=warp&&(this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):''));
  const hint=notice||main?.reason||(this.board?mercenaryText('boardHelp'):c.payment);
  this.label(sheet.node,hint,start,footer,end-start-8*u,this.hit,12*u,F.color('text.secondary')).verticalAlign=Label.VerticalAlign.CENTER;
 }
 private renderPaper(entry?:JournalEntry):void {
  const right=this.right!,l=this.layout!,u=this.unit,textInset=12*u,ruleInset=2*u,w=right.width-2*textInset,ruleW=right.width-2*ruleInset,sheet=UI.place(right,new GComponent(),'JournalDarkReader',0,0,right.width,l.bodyH);
  const mapAction=(action:string)=>action==='journal:mode:map'||action.startsWith('journey-map:'),primary=entry?.actions.find(action=>action.primary&&!mapAction(action.action));
  const search=entry?.artifactSearch,footerAction=search?primary:undefined;
  const progress=search?treasureText('artifactProgress',{found:search.found,total:search.total}):'',progressSize=Math.max(11*u,11*this.pixelUnit);
  const progressW=progress?this.textWidth(progress,progressSize)+12*u:0,titleW=Math.max(1,w-progressW);
  const canMap=!!entry?.targets.length&&entry.status!=='upcoming',title=entry?.title??T('title'),titleH=Math.max(26*u,Math.ceil(this.textWidth(title,20*u)/titleW)*26*u);
  this.label(sheet.node,title,textInset,2*u,titleW,titleH,20*u,F.color(D.colorRoles.accent)).lineHeight=26*u;
  if(progress){const caption=this.label(sheet.node,progress,textInset+titleW,3*u,progressW,titleH,11*u,F.color('text.secondary'));caption.horizontalAlign=Label.HorizontalAlign.RIGHT;caption.verticalAlign=Label.VerticalAlign.CENTER;caption.enableWrapText=false;}
  UI.image(sheet,'ReaderTitleRule','prep-rule-v5',ruleInset,titleH+5*u,ruleW,5*u,Color.WHITE);
  const top=titleH+16*u,viewH=Math.max(this.hit,l.bodyH-top-this.hit-8*u),blocks:DocumentBlock[]=[],captionW=68*u;
  const addText=(kind:DocumentBlock['kind'],value:string,size:number,gap=8,caption?:string)=>{if(value)blocks.push({kind,text:value,font:size,height:this.textHeight(value,w-(caption?captionW:0),size*u)+gap*u,caption});};
  const addAction=(action:JournalAction)=>{blocks.push({kind:'button',text:action.label,height:this.hit+8*u,action:action.action,disabled:action.disabled});if(action.reason)addText('text',action.reason,11,8);};
  if(entry){addText('text',entry.summary,14,8);let placedPrimary=!!footerAction;
   if(search){addText('heading',this.selectedTarget(entry)?.label??'',17,7,treasureText('artifactDestination'));addText('text',search.hint,14,12,treasureText('artifactHint'));}
   for(const section of entry.sections){addText('heading',section.title,14,3);addText('text',section.text,14,8);if(section.id==='current'&&primary){addAction(primary);placedPrimary=true;}}
   if(primary&&!placedPrimary)addAction(primary);
   if(entry.updates.length){addText('heading',T('timeline'),14,7);for(const update of entry.updates){const status=T(update.status==='completed'?'doneStep':update.status==='current'?'currentStep':'lockedStep');blocks.push({kind:'update',text:status+' · '+update.title,height:this.textHeight(status+' · '+update.title,w-16*u,13*u)+5*u,current:update.status==='current'});addText('text',update.text,13,6);if(update.choice)addText('text',T('choice')+'：'+update.choice,13,6);const target=entry.targets.find(target=>update.targetIds.includes(target.id));if(target)blocks.push({kind:'button',text:T('viewSite'),height:this.hit+8*u,action:'journal:target:'+encodeURIComponent(target.id)});}}
   const other=entry.actions.filter(action=>action!==primary&&!mapAction(action.action));if(other.length){addText('heading',T('actions'),14,7);other.forEach(addAction);}
  }else addText('text',T('emptyEntry'),14);
  const contentH=blocks.reduce((sum,block)=>sum+block.height,0)+8*u,content=RpgPanel.scroll(this.hud,sheet.node,textInset+w/2,-top-viewH/2,w,viewH,contentH,u),scroll=content.parent!.parent!.getComponent(ScrollView)!;
  content.parent!.parent!.name='JournalDocumentScroll';const key='paper:'+this.selected+(search?':'+search.found:'');this.paperScroll={scroll,key};let y=0;
  for(const block of blocks){const x=-w/2;
   if(block.kind==='button')this.button(content,block.text,x,y,Math.min(w,Math.max(122*u,this.textWidth(block.text,14*u)+24*u)),block.action!,false,!block.disabled,false,14*u);
   else if(block.kind==='update'){const mark=this.hud.node('TimelineSeal',content,x+4*u,-y-9*u,6*u,6*u),g=mark.addComponent(CompactGraphics);g.fillColor=block.current?F.color(D.colorRoles.accent):C.line;g.moveTo(0,2*u);g.lineTo(2*u,0);g.lineTo(0,-2*u);g.lineTo(-2*u,0);g.close();g.fill();this.label(content,block.text,x+16*u,y,w-16*u,block.height-3*u,13*u,block.current?F.color(D.colorRoles.accent):F.color('text.secondary'));}
   else if(block.kind!=='space'){
    if(block.caption)this.label(content,block.caption,x,y+2*u,captionW-8*u,block.height-2*u,12*u,F.color('text.secondary'));
    const inset=block.caption?captionW:0;
    this.label(content,block.text,x+inset,y,w-inset,block.height-2*u,(block.font??14)*u,block.kind==='heading'?F.color(D.colorRoles.accent):F.color(D.colorRoles.ink));
   }y+=block.height;
  }
  scroll.scrollToOffset(new Vec2(0,Math.min(Math.max(0,contentH-viewH),this.offsets.get(key)??0)),0);
  const footerY=l.bodyH-this.hit;UI.image(sheet,'ReaderFooterRule','prep-shell-rule-v5',ruleInset,footerY-3*u,ruleW,5*u,Color.WHITE);
  const notice=entry?.actions.some(action=>action.action.startsWith('map-travel:'))?(this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):'')):'';
  const actionW=Math.max(122*u,this.hit);
  const status=this.label(sheet.node,notice||footerAction?.reason||entry?.statusText||'',textInset,footerY,Math.max(1,w-(footerAction||canMap?actionW+16*u:0)),this.hit,11*u,notice?F.color(this.hud.mapTravel.error?'state.failure':'state.paused'):F.color('text.secondary'));status.verticalAlign=Label.VerticalAlign.CENTER;
  if(footerAction)this.button(sheet.node,footerAction.label,textInset+w-actionW,footerY,actionW,footerAction.action,false,!footerAction.disabled,false,15*u,this.hit,true);
  else if(canMap)this.button(sheet.node,T('viewMap'),textInset+w-actionW,footerY,actionW,'journal:mode:map',false,true,false,14*u);
 }
 private textWidth(value:string,size:number):number {return Array.from(value).reduce((sum,char)=>sum+(char.charCodeAt(0)<128?.58:1),0)*size;}
 private textHeight(value:string,width:number,size:number):number {
  size=Math.max(size,11*this.pixelUnit);
  const lines=value.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(this.textWidth(line,size)/Math.max(size,width))),0);
  return (lines+0.12)*size*1.43;
 }
 private label(parent:Node,value:string,x:number,y:number,w:number,h:number,size:number,color:Color,bold=false):Label {
  const label=this.hud.text(parent,value,x+w/2,-y-h/2,w,size,color,h);label.node.name='JournalText';label.fontFamily='SimSun';applyRpgFont(label);
  label.fontSize=Math.max(size,11*this.pixelUnit);label.lineHeight=label.fontSize*1.43;label.enableWrapText=true;label.overflow=Label.Overflow.CLAMP;label.verticalAlign=Label.VerticalAlign.TOP;label.isBold=bold;return label;
 }
 private button(parent:Node,title:string,x:number,y:number,w:number,action:string,selected=false,enabled=true,quiet=false,font=14*this.unit,h=this.hit,gold=false):Node {
  enabled=enabled&&(!this.hud.mapTravel.busy||action==='close'||action.startsWith('journal:')&&action!=='journal:walk-mark');
  const node=this.hud.node(action,parent,x+w/2,-y-h/2,w,h),button=node.addComponent(Button);button.transition=Button.Transition.NONE;button.interactable=enabled;
  let artwork:Node|undefined;if(!quiet){const art=UiSkin.asset(node,PREPARATION_SKINS[gold?'button-gold':'button-dark'].asset,w,(gold?34:28)*this.unit,true);if(!enabled)art.color=new Color(255,255,255,145);artwork=art.node;}
  ButtonSurface.attach(node,{width:Math.max(1,w-8*this.unit),height:quiet?h-8*this.unit:20*this.unit,radius:4*this.unit,overlay:true,after:artwork,name:'JournalButtonFeedback'});
  const text=this.label(node,title,-w/2+8*this.unit,-h/2,w-16*this.unit,h,font,!enabled?F.color('text.disabled'):selected?F.color(D.colorRoles.accent):F.color(D.colorRoles.ink));text.horizontalAlign=Label.HorizontalAlign.CENTER;text.verticalAlign=Label.VerticalAlign.CENTER;text.enableWrapText=false;text.overflow=Label.Overflow.CLAMP;
  node.on(Button.EventType.CLICK,()=>{if(enabled)this.later(action);});return node;
 }
}

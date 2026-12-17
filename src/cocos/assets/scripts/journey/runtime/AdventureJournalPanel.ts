import {journalRowHeight,revealJournalRow} from '../../navigation/common/MapLayout';
import {ButtonComponent as Button,Color,Graphics,Label,Node,ScrollView,UITransform,Vec2,sys} from 'cc';
import {GComponent,GRoot} from 'fairygui-cc';
import type {Hud} from '../../app/Hud';
import type {GameSession} from '../../core/GameSession';
import type {Point} from '../../core/Contracts';
import {isMinigameRuntime} from '../../platform/RuntimePlatform';
import {UI_PANEL_HEADER} from '../../shared/ui/UiChrome';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {AtlasUi as UI} from '../../shared/ui/AtlasUi';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {applyRpgFont,fitRpgLine} from '../../shared/ui/RpgFont';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {rewardArt} from '../../shared/ui/RewardAtlas';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {PREPARATION_DESIGN as D,PREPARATION_SKINS,servicePanelSize} from '../../shared/ui/PreparationTheme';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {MapPanel,fitMapLocation,type MapFocus} from '../../navigation/runtime/MapPanel';
import {BOUNTY_KINDS,BOUNTY_POLICIES,BOUNTY_LEVEL,BOUNTY_LIMIT,bountyBands,bountyGold,bountyWanted,bountyRoll,type BountyKind,type BountyPolicy} from '../../automation/common/Bounty';
import {shopChapter} from '../../data/trading/Shops';
import {GEM_STATS,GEM_STAT_NAMES,gemName,gemLevelName} from '../../data/gems/Gems';
import {gemArtworkPath,mountGemArtwork} from '../../gems/runtime/GemArtwork';
import {AREAS} from '../../data/world/WorldData';
import {guildVault,opening,discovery,bountyBox} from '../../treasure/common/GuildVault';
import {GUILD_TIERS,WEEKLY_ORDERS,GUILD_MAP_LEVEL} from '../../data/automation/GuildRewards';
import {boardOpen,GUILD,POSTINGS} from '../common/MercenaryContracts';
import {boardFor,GUILD_BOARDS,legendary,GUILD_JOBS,GUILD_POSTINGS,isGuildJob} from '../../data/automation/GuildPostings';
import {guildTerms,guildVariant} from '../../automation/common/Bounty';
import {guildSteps} from '../locales/MercenaryText';
import {boardEntries,journalEntries,journalEntry,defaultJournalEntry,journalMarkers,type JournalEntry,type JournalTarget,type JournalAction} from '../common/AdventureJournal';
import {mercenaryText} from '../locales/MercenaryText';
import {journalUiText as T} from '../locales/AdventureJournalUiText';
import {treasureText} from '../../treasure/locales/TreasureText';

export type JournalMode='journal'|'map';
export type JournalFilter='current'|'completed'|'locations';
export interface JournalOpenOptions {reportOnly?:boolean;mode?:JournalMode;entryId?:string;filter?:JournalFilter;area?:string}
type Layout={x:number;y:number;w:number;h:number;side:number;bodyX:number;bodyY:number;bodyW:number;bodyH:number;rightX:number;rightW:number};
type ScrollState={scroll:ScrollView;key:string};
type DocumentBlock={kind:'heading'|'text'|'update'|'button';text:string;height:number;body?:string;titleH?:number;font?:number;action?:string;disabled?:boolean;current?:boolean;caption?:string};

/** One session-local book: browsing never starts a route or changes quest state. */
export class AdventureJournalPanel {
 private game:GameSession|undefined;private visited:Record<string,boolean>={};private entries:JournalEntry[]=[];
 private mode:JournalMode='journal';private filter:JournalFilter='current';private selected='';private targetId='';private focusMapTarget=false;
 private customPoint:{area:string;point:Point;label:string;objectId?:string}|undefined;
 private expanded=new Set<number>([1]);private futureOpen=false;private offsets=new Map<string,number>();
 private treasureExpanded=new Set<number>();
 private reportOnly=false;
 private tab:'list'|'auto'|'report'|'starter'|'letters'|'vault'='list';
 private choosingBoard=false;private rotate=false;private first=false;
 private lastJob:typeof GUILD_JOBS[number]='seal';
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
   const order=game.state.bounty;
   this.tab=this.reportOnly?'report':'list';
   this.choosingBoard=false;this.rotate=order?.rotate??false;this.first=false;
   const preferred=[...GUILD_BOARDS].reverse().find(g=>!g.legend&&boardOpen(game.state,g));
   this.kind=order?order.kind??(bountyWanted(order)?'wanted':'hunt'):preferred?.jobs[0]??'wanted';
   this.lastJob=isGuildJob(this.kind)?this.kind:'seal';
   this.policy=order?.policy??'low';
  }
  if(board!==this.board){
   if(board)this.previousEntry=this.selected.startsWith('area:')?'':this.selected;
   this.selected=board||changedGame?'':this.previousEntry;
   this.board=board;this.focusMapTarget=false;this.customPoint=undefined;this.targetId='';
  }
  const overview=options.mode==='map'&&!options.entryId&&!options.area;
  const leavingPlaces=options.mode==='journal'&&options.filter!=='locations'&&this.selected.startsWith('area:');
  const requested=options.entryId??(options.area?'area:'+options.area:overview?'area:'+game.state.area:leavingPlaces?defaultJournalEntry(game):undefined);
  if(overview){this.focusMapTarget=false;this.map.openRegion(game.state.area);}
  else if(requested)this.focusMapTarget=true;
  this.visited=visited;const entries=board?boardEntries(game):journalEntries(game),preview=!board&&(requested??this.selected).startsWith('area:')?journalEntry(game,requested??this.selected):null;
  if(preview&&!entries.some(entry=>entry.id===preview.id))entries.push(preview);
  const key=JSON.stringify([entries,this.hud.mapTravel]),changedModel=key!==this.modelKey;this.entries=entries;this.modelKey=key;
  if(options.mode)this.mode=options.mode;if(options.filter)this.filter=options.filter;
  if(requested&&entries.some(entry=>entry.id===requested)){this.selected=requested;this.revealSelection(true);this.targetId='';this.customPoint=undefined;}
  if(!entries.some(entry=>entry.id===this.selected)){this.selected=board?entries.find(e=>e.status==='available')?.id??entries[0]?.id??'':defaultJournalEntry(game);this.targetId='';this.customPoint=undefined;this.revealSelection(true);}
  if(!this.root||this.root.isDisposed){this.hud.clearModal();this.build();return;}
  if(this.layoutKey!==this.signature()){this.rebuild();return;}
  if(changedModel||requested||options.mode||options.filter){this.saveScrolls();this.renderHeader();this.renderTree(!!requested);this.renderRight();}
 }
 handle(action:string):boolean {
  if(!action.startsWith('journal:'))return false;
  if(this.reportOnly)return true;
  if(this.board&&action.startsWith('journal:guild:')){
   const value=action.slice('journal:guild:'.length);
   this.choosingBoard=value==='boards';
   if(value==='first')this.first=!this.first;
   else if(value==='rotate')this.rotate=!this.rotate;
   else if(isGuildJob(value)){this.kind=value;this.lastJob=value;}
   else if(value==='field'||value==='wanted'||value==='hunt')this.kind=value==='field'?'wanted':value;
   else if(value==='dock')this.kind=this.lastJob;
   else if(value==='letters'){this.tab=value;this.kind=this.lastJob;}
   else if(value==='safe'||value==='low'||value==='best')this.policy=value;
   else if(value==='list'||value==='vault'||value==='auto'||value==='report'||value==='starter'){
    if((value==='list'||value==='auto')&&this.game&&isGuildJob(this.kind)&&!boardOpen(this.game.state,boardFor('seal'))){
     this.kind='wanted';
    }
    this.tab=value;
   }
   this.renderHeader();this.renderRight();return true;
  }
  if(this.board&&!action.startsWith('journal:entry:'))return true;
  if(!this.game||!this.root||this.root.isDisposed)return true;
  this.saveScrolls();
  if(action==='journal:walk-mark'){if(!this.hud.mapTravel.busy&&this.customPoint?.area===this.game.state.area)this.hud.actions.navigate({...this.customPoint,point:{...this.customPoint.point}});return true;}
  if(action.startsWith('journal:mode:')){
   const mode=action.slice(13);
   if((mode!=='map'&&mode!=='journal')||mode===this.mode)return true;
   // Only opening the map from the HUD requests the current-area overview.
   if(mode==='map'){
    if(this.entry()?.status==='upcoming')return true;
    this.focusMapTarget=true;
   }
   this.mode=mode;this.renderHeader();this.renderTree(mode==='journal');this.renderRight();return true;
  }
  if(action.startsWith('journal:filter:')||action==='journal:hide-completed'){
   const toggle=action==='journal:hide-completed',filter=toggle?'current':action.slice(15);
   if(toggle)this.hideCompleted=!this.hideCompleted;
   if(filter==='current'||filter==='completed'||filter==='locations')this.filter=filter;
   const entry=this.entry();
   if(this.filter==='current'&&(entry?.kind==='area'||this.hideCompleted&&entry?.status==='completed'&&entry.kind!=='chapter'))this.select(defaultJournalEntry(this.game));
   else this.renderTree();
   return true;
  }
  if(action.startsWith('journal:group:')){const [,kind,chapterId]=action.slice(8).split(':'),chapter=Number(chapterId),set=kind==='side'?this.sideExpanded:kind==='treasure'?this.treasureExpanded:this.replayExpanded;if(Number.isInteger(chapter)){if(set.has(chapter))set.delete(chapter);else set.add(chapter);this.renderTree();}return true;}
  if(action==='journal:mercenaries'){this.mercenariesOpen=!this.mercenariesOpen;this.renderTree();return true;}
  if(action==='journal:future'){this.futureOpen=!this.futureOpen;this.renderTree('future');return true;}
  if(action.startsWith('journal:marker:')){try{const [entryId,markerId]=action.slice(15).split(':').map(value=>decodeURIComponent(value));this.select(entryId,true,markerId);}catch{}return true;}
  if(action.startsWith('journal:chapter:')){
   const chapter=Number(action.slice(16));if(!Number.isInteger(chapter))return true;
   const id='chapter:'+chapter;
   if(this.entries.find(entry=>entry.id===id)?.status==='upcoming'){this.select(id,false);return true;}
   if(this.selected===id&&this.expanded.has(chapter))this.expanded.delete(chapter);else this.expanded.add(chapter);
   this.select(id,false);return true;
  }
  if(action.startsWith('journal:entry:')){try{this.select(decodeURIComponent(action.slice(14)));}catch{}return true;}
  if(action.startsWith('journal:target:')){try{const id=decodeURIComponent(action.slice(15));if(this.entry()?.targets.some(target=>target.id===id)){this.customPoint=undefined;this.targetId=id;this.focusMapTarget=true;this.mode='map';this.renderHeader();this.renderRight();}}catch{}return true;}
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
 private get footerWidth():number {
  const preferred=D.footer.buttonWidth*this.unit;
  if(!this.layout||this.board)return preferred;
  return Math.min(preferred,Math.max(this.hit,(this.layout.rightW-112*this.unit)/2));
 }
 private footerButton(parent:Node,title:string,x:number,y:number,action:string,gold=false,enabled=true):void {
  this.button(parent,title,x,y,this.footerWidth,action,false,enabled,false,D.typography.footer*this.unit,this.hit,gold);
 }
 private build():void {
  if(!this.game)return;this.epoch++;const w=this.hud.width,h=this.hud.height,cssH=viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio);this.pixelUnit=h/Math.max(1,cssH);
  const safe=sys.getSafeAreaRect(false),px=this.pixelUnit,edge=D.compactSheet.edgeLogical*px;
  const availableW=Math.max(1,safe.width-2*edge),availableH=Math.max(1,safe.height-2*edge);
  const compact=sys.isMobile||safe.width<D.shell.referenceMinWidthLogical*px;
  // Keep the separate guild composition while matching the other management sheets.
  const boardScale=Math.min(w/844,h/390,availableW/766,availableH/354);
  const frame=this.board?{width:766*boardScale,height:354*boardScale}:compact?
   {width:Math.min(availableW,availableH*D.compactSheet.maxAspect),height:availableH}:servicePanelSize(safe,px);
  const pw=frame.width,ph=frame.height;
  this.unit=this.board?boardScale:Math.max(px,Math.min(pw/828,ph/374));
  const u=this.unit,x=safe.x+(safe.width-pw)/2,y=h-safe.y-safe.height+(safe.height-ph)/2;
  const headH=(this.board?64:56)*u,bodyX=x+14*u,bodyY=y+headH+8*u,bodyW=pw-28*u,bodyH=ph-headH-16*u;
  const side=this.board?228*u:Math.min(248*u,Math.max(198*u,bodyW*.3));
  this.layout={x,y,w:pw,h:ph,side,bodyX,bodyY,bodyW,bodyH,rightX:bodyX+side+16*u,rightW:bodyW-side-16*u};this.layoutKey=this.signature();
  this.hud.modal.getComponent(UITransform)!.setContentSize(w,h);
  const root=this.root=GRoot.create();this.hud.modal.addChild(root.node);root.onWinResize();root.name='AdventureJournal';root.node.name='AdventureJournal';
  const page=this.page=UI.place(root,new GComponent(),'AdventureJournalPage',0,0,w,h);page.opaque=true;
  UI.fill(page,'JournalBackdrop',0,0,w,h,new Color(C.background.r,C.background.g,C.background.b,D.shell.backdropAlpha));
  const book=UI.place(page,new GComponent(),'JournalWindow',x,y,pw,ph);book.opaque=true;
  const mask=book.node.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;const clip=mask.subComp as Graphics;clip.clear();clip.roundRect(0,-ph,pw,ph,13*u);clip.fill();
  UI.fill(book,'BookBase',0,0,pw,ph,C.background);UI.image(book,'BookSurface','prep-surface-v2',0,0,pw,ph,Color.WHITE);
  this.header=UI.place(book,new GComponent(),'JournalHeader',0,0,pw,headH);
  this.tree=UI.place(book,new GComponent(),'JournalDirectory',bodyX-x,bodyY-y,side,bodyH);
  this.right=UI.place(book,new GComponent(),'JournalReadingPane',this.layout.rightX-x,bodyY-y,this.layout.rightW,bodyH);
  const border=UI.place(book,new GComponent(),'BookMetalFrame',0,0,pw,ph);border.touchable=false;
  UiSkin.asset(border.node,D.frame.asset,pw,ph,true,D.frame.pixelScaleLogical*u).node.setPosition(pw/2,-ph/2);
  this.hud.modalDisposers.add(this.dispose);this.renderHeader();this.renderTree(true);this.renderRight();
 }
 private chapterCaption?:Label;
 private renderHeader():void {
  this.chapterCaption=undefined;
  const header=this.header,l=this.layout;if(!header||!l)return;header.removeChildren(0,-1,true);this.clearNative(header);const u=this.unit;
  const height=header.height,cy=height/2,inset=D.footer.rightInset*u;
  UI.image(header,'HeaderMaterial','prep-header-v2',0,0,l.w,height,Color.WHITE);
  UI.image(header,'HeaderRule','prep-shell-rule-v5',10*u,height-3*u,l.w-20*u,6*u,Color.WHITE);
  UI.image(header,'HeaderBrand','prep-logo-v5',62*u,cy-9.5*u,70*u,19*u,Color.WHITE);
  const separator=this.hud.node('JournalBrandSeparator',header.node,145*u,-cy,u,14*u),g=separator.addComponent(CompactGraphics);
  g.strokeColor=C.line;g.lineWidth=.6*u;g.moveTo(0,-7*u);g.lineTo(0,7*u);g.stroke();
  const close=this.board&&!this.reportOnly?(this.tab==='starter'?'journal:guild:list':'choice:leave'):'close';
  GoldPanelHeader.attach(header.node,{width:l.w,centerX:l.w/2,centerY:-cy,unit:Math.max(u,this.pixelUnit),hit:this.hit,inset,viewport:this.hud,action:close,dismissSide:'left'},()=>this.later(close));
  if(this.board){
   this.label(header.node,mercenaryText('guild'),160*u,0,138*u,height,14*u,F.color('text.secondary')).verticalAlign=Label.VerticalAlign.CENTER;
   this.guildHeader(header);return;
  }
  const gap=D.interaction.gapLogical*u,tabW=Math.max(this.hit,Math.min(90*u,(l.w-456*u-gap)/2));
  const start=l.w/2-tabW-gap/2,brandW=start-164*u;
  if(brandW>=60*u)this.label(header.node,T('title'),156*u,0,brandW,height,15*u,F.color('text.secondary')).verticalAlign=Label.VerticalAlign.CENTER;
  for(const [index,mode,label]of [[0,'map',T('map')],[1,'journal',T('tasks')]] as const){
   const enabled=mode!=='map'||this.entry()?.status!=='upcoming';
   const button=this.button(header.node,label,start+index*(tabW+gap),cy-this.hit/2,tabW,'journal:mode:'+mode,false,enabled,true,D.typography.navigation*u);
   const text=button.getComponentInChildren(Label)!;
   if(enabled)text.color=F.color(this.mode===mode?D.colorRoles.selected:D.colorRoles.ink);
   if(this.mode===mode)UiSkin.asset(button,'prep-active-v5',tabW,6*u,false).node.setPosition(0,-17*u);
  }
  const current=this.entry();
  if(current?.kind==='chapter'&&this.mode==='journal')return;
  const menu=viewportMetrics.menuRect;
  const menuLeft=menu?menu.left/menu.windowWidth*this.hud.width:this.hud.width-UI_PANEL_HEADER.fallbackCapsuleWidth*this.pixelUnit;
  const end=menu||isMinigameRuntime?Math.min(l.w-20*u,menuLeft-l.x-gap):l.w-20*u;
  const captionX=start+2*tabW+2*gap,captionW=end-captionX;
  if(captionW<60*u)return;
  const chapter=this.entries.find(entry=>entry.id==='chapter:'+current?.chapter);
  const caption=this.label(header.node,fitRpgLine(chapter?.title??'',captionW,14*u),captionX,0,captionW,height,14*u,F.color('text.secondary'));
  this.chapterCaption=caption;
  caption.horizontalAlign=Label.HorizontalAlign.RIGHT;caption.verticalAlign=Label.VerticalAlign.CENTER;caption.enableWrapText=false;
 }
 private clearNative(component:GComponent):void {for(const node of [...component.node.children])if(node!==component.displayListContainer){node.active=false;node.removeFromParent();node.destroy();}}
 private renderTree(reveal:boolean|'future'=false):void {
  const tree=this.tree,l=this.layout;if(!tree||!l)return;tree.visible=this.mode==='journal'&&!this.board;if(!tree.visible)return;
  this.leftScroll=undefined;tree.removeChildren(0,-1,true);this.clearNative(tree);const u=this.unit,w=l.side,innerW=w-12*u;
  const top=this.hit+5*u,viewH=Math.max(1,l.bodyH-top),rowH=journalRowHeight(viewH,u);
  const rule=this.hud.node('JournalTreeDivider',tree.node,w-u,-l.bodyH/2,u,l.bodyH),g=rule.addComponent(CompactGraphics);g.strokeColor=F.color('text.preparationAccent',90);g.lineWidth=.5*u;g.moveTo(0,-l.bodyH/2);g.lineTo(0,l.bodyH/2);g.stroke();
  const heading=this.label(tree.node,T(this.filter==='locations'?'locations':'taskLog'),0,0,84*u,this.hit,18*u,F.color(D.colorRoles.accent));
  heading.verticalAlign=Label.VerticalAlign.CENTER;
  const toggleW=96*u;
  if(this.filter==='locations')this.button(tree.node,T('taskLog'),innerW-toggleW,0,toggleW,'journal:filter:current',false,true,false,D.typography.footer*u);
  else {
   const toggle=this.button(tree.node,'',innerW-toggleW,0,toggleW,'journal:hide-completed',false,true,true);
   const mark=this.hud.node('JournalCompletedCheck',toggle,-33*u,0,14*u,14*u),ink=mark.addComponent(CompactGraphics);
   ink.strokeColor=this.hideCompleted?F.color(D.colorRoles.selected):C.muted;ink.lineWidth=u;
   ink.rect(-7*u,-7*u,14*u,14*u);ink.stroke();
   if(this.hideCompleted){ink.lineWidth=2*u;ink.moveTo(-4*u,0);ink.lineTo(-u,-3*u);ink.lineTo(5*u,4*u);ink.stroke();}
   const text=this.label(toggle,T('hideCompleted'),-20*u,-this.hit/2,68*u,this.hit,13*u,F.color(this.hideCompleted?D.colorRoles.selected:'text.secondary'));
   text.verticalAlign=Label.VerticalAlign.CENTER;
  }
  UI.image(tree,'DirectoryTitleRule','prep-rule-v5',0,this.hit-u,innerW,5*u,Color.WHITE);
  type Row={entry?:JournalEntry;text:string;secondary?:string;action?:string;indent:number;h:number;disclosure?:boolean;open?:boolean};const rows:Row[]=[];
  const leaf=(entry:JournalEntry)=>rows.push({entry,text:entry.title,secondary:entry.artifactSearch?T('artifactShort'):entry.statusText,indent:19*u,h:rowH,action:'journal:entry:'+encodeURIComponent(entry.id)});
  if(this.filter==='locations'){
   for(const entry of this.entries.filter(entry=>entry.kind==='area'&&entry.targets.some(target=>target.known)))rows.push({entry,text:entry.title,secondary:entry.status==='active'?T('current'):entry.statusText,indent:0,h:rowH,action:'journal:entry:'+encodeURIComponent(entry.id)});
   if(!rows.length)rows.push({text:T('emptyLocations'),indent:0,h:rowH});
  }else{
   const signed=this.entries.filter(e=>e.kind==='mercenary'&&(!this.hideCompleted||e.status!=='completed'));
   if(signed.length){
    rows.push({text:mercenaryText('group'),secondary:String(signed.length),indent:0,h:rowH,action:'journal:mercenaries',disclosure:true,open:this.mercenariesOpen});
    if(this.mercenariesOpen)signed.forEach(leaf);
   }
   let later=false;
   for(const chapter of this.entries.filter(entry=>entry.kind==='chapter')){
    if(chapter.chapter>3&&!later){
     later=true;
     rows.push({text:T('later'),indent:0,h:rowH,action:'journal:future',disclosure:true,open:this.futureOpen});
     if(!this.futureOpen)break;
    }
    const expandable=chapter.status!=='upcoming',open=expandable&&this.expanded.has(chapter.chapter);
    rows.push({entry:chapter,text:chapter.title,indent:later?19*u:0,h:rowH,action:'journal:chapter:'+chapter.chapter,disclosure:expandable,open});
    if(!open)continue;
    const children=this.entries.filter(entry=>entry.parentId===chapter.id&&entry.kind!=='area'&&(!this.hideCompleted||entry.status!=='completed'));children.filter(entry=>entry.kind==='main').forEach(leaf);
    for(const kind of ['side','treasure','replay'] as const){const group=children.filter(entry=>entry.kind===kind);if(!group.length)continue;const set=kind==='side'?this.sideExpanded:kind==='treasure'?this.treasureExpanded:this.replayExpanded,open=set.has(chapter.chapter)||this.filter==='completed'&&kind==='replay';rows.push({text:T(kind),secondary:String(group.length),indent:0,h:rowH,action:'journal:group:'+kind+':'+chapter.chapter,disclosure:true,open});if(open)group.forEach(leaf);}
   }
  }
  const contentH=rows.reduce((sum,row)=>sum+row.h,0),width=innerW-4*u;
  const content=RpgPanel.scroll(this.hud,tree.node,width/2,-top-viewH/2,width,viewH,contentH,u),scroll=content.parent!.parent!.getComponent(ScrollView)!;content.parent!.parent!.name='JournalDirectoryScroll';const key='tree:'+this.filter;this.leftScroll={scroll,key};let y=0,selectionY:number|undefined;
  for(const row of rows){const selected=row.entry?.id===this.selected;if(reveal==='future'?row.action==='journal:future':selected)selectionY=y;const x=-width/2+row.indent,rw=width-row.indent;
   if(row.action){
    const n=this.button(content,'',x,y,rw,row.action,false,true,true,D.typography.footer*u,row.h);
    if(selected){
     if(row.entry?.artifactSearch)UiSkin.asset(n,PREPARATION_SKINS['selection-row'].asset,rw,row.h-3*u,true);
     else UiSkin.goldRowFrame(n,rw,row.h-3*u);
    }
    const reserve=row.secondary?Math.min(58*u,rw*.34):0,tx=-rw/2+(row.disclosure?19:8)*u;
    const titleW=rw-(row.disclosure?27:16)*u-reserve,size=D.typography.footer*u;
    const fit=row.entry?.kind==='area'?fitMapLocation:fitRpgLine;
    const active=row.entry?.status==='active',group=row.disclosure;
    const ink=selected?D.colorRoles.accent:group?D.colorRoles.selected:row.entry?.status==='completed'?'text.secondary':D.colorRoles.ink;
    const title=this.label(n,fit(row.text,titleW,size),tx,-row.h/2,titleW,row.h,size,F.color(ink));
    title.verticalAlign=Label.VerticalAlign.CENTER;title.enableWrapText=false;
    if(row.disclosure){const mark=this.hud.node('JournalDisclosure',n,-rw/2+7*u,0,8*u,8*u),glyph=mark.addComponent(CompactGraphics);glyph.fillColor=F.color(selected?D.colorRoles.accent:D.colorRoles.selected);if(row.open){glyph.moveTo(-3.5*u,2*u);glyph.lineTo(3.5*u,2*u);glyph.lineTo(0,-2*u);}else{glyph.moveTo(-2*u,3.5*u);glyph.lineTo(2*u,0);glyph.lineTo(-2*u,-3.5*u);}glyph.close();glyph.fill();}
    if(row.secondary){const status=this.label(n,row.secondary,rw/2-reserve-8*u,-row.h/2,reserve,row.h,D.typography.small*u,F.color(row.entry?.artifactSearch?'quality.artifact':active?D.colorRoles.selected:'text.secondary'));status.horizontalAlign=Label.HorizontalAlign.RIGHT;status.verticalAlign=Label.VerticalAlign.CENTER;status.enableWrapText=false;}
   }else this.label(content,row.text,x+4*u,y+4*u,rw-8*u,row.h-8*u,13*u,F.color('text.secondary'));y+=row.h;
  }
  let offset=this.offsets.get(key)??0;
  if(reveal&&selectionY!==undefined)offset=reveal==='future'?selectionY:revealJournalRow(offset,selectionY,rowH,viewH);
  scroll.scrollToOffset(new Vec2(0,Math.min(Math.max(0,contentH-viewH),offset)),0);
 }
 private selectedTarget(entry:JournalEntry):JournalTarget|undefined {return entry.targets.find(target=>target.id===this.targetId)??entry.targets.find(target=>target.current)??entry.targets[0];}
 private viewMapAction(entry:JournalEntry):string {
  const target=this.selectedTarget(entry);
  return target?'journal:target:'+encodeURIComponent(target.id):'journal:mode:map';
 }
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
   this.map.mount(game,this.visited,{host:this.mapHost,root,width,height:l.bodyH,unit:this.unit,minTouch:this.hit,
    onChapter:id=>{
     const caption=this.chapterCaption;if(!caption?.isValid)return;
     const title=this.entries.find(e=>e.id==='chapter:'+id)?.title;
     caption.string=fitRpgLine(title??'',caption.node.getComponent(UITransform)!.width,caption.fontSize);
    },markers:journalMarkers(game,entry.id),...(focus?{focus}:{}),selection:this.mapSelection(entry,target),onSelectMarker:(id,markerId)=>this.later('journal:marker:'+encodeURIComponent(id)+':'+encodeURIComponent(markerId??'')),onSelectArea:area=>this.later('journal:entry:'+encodeURIComponent('area:'+area)),onSelectPoint:point=>{this.customPoint={...point,point:{...point.point}};this.map.updateSelection(this.mapSelection(entry,target));},onClearPoint:()=>{this.customPoint=undefined;this.map.updateSelection(this.mapSelection(entry,target));}});
   return;
  }
  if(this.mapHost){this.map.unmount();this.mapHost=null;}right.removeChildren(0,-1,true);this.clearNative(right);this.paperScroll=undefined;
  if(this.board&&this.tab!=='starter'){this.renderGuild();return;}
  if(entry?.commission)this.renderContract(entry);else this.renderPaper(entry);
 }
 private mapSelection(entry:JournalEntry,target?:JournalTarget){
  const custom=this.customPoint?.area===this.game?.state.area?this.customPoint:undefined,primary=target?.regionOnly?undefined:this.targetAction(entry,target),notice=this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):'');
  const action=custom?'journal:walk-mark':primary?.action;
  const detail=target?.regionOnly?T('searchRegion'):target&&!target.known?T('unknownPlace'):entry.statusText;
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
  for(const [i,id] of (['list','auto','letters','vault','report'] as const).entries()){
   if(this.reportOnly&&id!=='report')continue;
   const active=this.tab===id||id==='list'&&this.tab==='starter';
   const tab=this.button(header.node,mercenaryText(id),(this.reportOnly?340:225+i*78)*u,32*u-this.hit/2,78*u,'journal:guild:'+id,false,!this.reportOnly,true,15*u);
   tab.getComponentInChildren(Label)!.color=F.color(active?D.colorRoles.selected:D.colorRoles.ink);
   if(active)UiSkin.asset(tab,'prep-active-v5',72*u,7*u,false).node.setPosition(0,-this.hit/2+8*u);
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
  const footer=host.height-this.hit,inset=6*u,right=host.width-inset-this.footerWidth;
  const cta=(title:string,action:string,enabled=true)=>this.footerButton(p,title,right,footer,action,true,enabled);
  const footerHint=(value:string,split=false)=>{
   const start=inset+(split?this.footerWidth+16*u:0),width=right-start-16*u;
   const hint=this.label(p,fitRpgLine(value,width,13*u),start,footer,width,this.hit,13*u,muted);
   hint.horizontalAlign=split?end:Label.HorizontalAlign.LEFT;hint.verticalAlign=Label.VerticalAlign.CENTER;
  };
  UI.image(sheet,'GuildFooter','prep-shell-rule-v5',0,footer-6*u,host.width,6*u,Color.WHITE);
  const colors=[C.ink,new Color(137,205,159),new Color(128,202,229),new Color(202,171,232),new Color(248,204,128),new Color(246,138,124)];
  if(this.tab==='vault'){
   const vault=guildVault(s,ledger.week),boxes=vault.boxes.filter(b=>!opening(s,b.id)?.paid);
   const w=344*u,h=footer-53*u,rowH=Math.max(this.hit,54*u);
   const column=(x:number,n:number)=>RpgPanel.scroll(this.hud,p,x*u+w/2,-42*u-h/2,w,h,Math.max(h,n*rowH),u);
   text(t('storage'),6,4,186,17,gold);text(t('vaultCount',{n:boxes.length}),192,7,154,13,muted,end);
   divide(366);rule(5,32,342);rule(384,32,342);
   text(t('map'),385,4,142,17,gold);text(s.progression.level>=GUILD_MAP_LEVEL&&ledger.ordinary>=WEEKLY_ORDERS?t('weekMap'):t('weekly',{n:Math.min(ledger.ordinary,WEEKLY_ORDERS)}),520,7,210,13,muted,end);
   const list=column(6,boxes.length),maps=column(385,vault.maps.length);
   if(!boxes.length)text(t('emptyVault'),6,103,344,14,muted,Label.HorizontalAlign.CENTER);
   if(!vault.maps.length)text(s.progression.level<GUILD_MAP_LEVEL?t('mapClosed',{level:GUILD_MAP_LEVEL}):ledger.ordinary>=WEEKLY_ORDERS?t('weekMap'):t('noMap'),385,103,344,14,muted,Label.HorizontalAlign.CENTER);
   boxes.forEach((box,i)=>{
    const r=opening(s,box.id),y=i*rowH;
    this.guildText(list,t(GUILD_TIERS[box.tier])+' · Lv'+box.level,-165,y/u+4,200,15,colors[box.tier]);
    this.guildText(list,r?t('rollResult',{n:Math.max(...r.rolls)}):t('stored'),-165,y/u+25,198,12,muted);
    this.button(list,t(r?'claimBox':'rollBox'),39*u,y,128*u,'choice:open:'+box.id,false,true,false,14*u);
   });
   vault.maps.forEach((m,i)=>{
    const found=discovery(s,m.id),y=i*rowH;
    this.guildText(maps,AREAS[m.area].name,-165,y/u+4,200,15,ink);
    this.guildText(maps,m.bonus?t('mapReward'):t('weeklyLead')+' '+(i+1),-165,y/u+25,195,12,muted);
    this.button(maps,t(found?'claimBox':'takeMap'),39*u,y,128*u,'choice:'+(found?'find:':'track:')+m.id);
   });
   footerHint(t('vaultNote'));cta(t('backBoard'),'journal:guild:list');return;
  }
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
    const box=bountyBox(order);
    if(box)this.guildText(list,t(GUILD_TIERS[box.tier]),-170,y+16,66,11,colors[box.tier]);
    this.guildText(list,legendary(order.kind)?t('legend'):isGuildJob(order.kind)?t(`${order.kind}Type`):t(bountyWanted(order)?'wanted':'hunt'),-170,y,42,13,muted);
    this.guildText(list,first.join('/')+(second.length?' → '+second.join('/'):order.outcome==='lost'?' ×':''),-129,y,132,12,gold);
    mountGemArtwork(list,tier,19*u).setPosition(16*u,-(y+12)*u);
    this.guildText(list,GEM_STAT_NAMES[stat],30,y,84,12,colors[tier]);
    UiSkin.asset(list,D.artwork.coin,14*u,14*u,false).node.setPosition(132*u,-(y+12)*u);
    this.guildText(list,String(amount),142,y,28,13,ink,end);
   });
   footerHint(t('reset'));cta(t('done'),this.reportOnly?'close':'choice:leave');return;
  }
  const job=isGuildJob(this.kind)?this.kind:undefined;
  const group=boardFor(job??this.lastJob),jobs=group.jobs;
  const changeBoard=()=>this.footerButton(p,(job?t(group.id):t('field'))+'  ▾',inset,footer,'journal:guild:boards');
  if(this.choosingBoard){
   text(t('selectBoard'),7,0,255,17,gold);text(t('legendDaily'),275,2,454,13,muted,end);
   const top=33*u,h=footer-top-10*u,row=Math.max(60*u,this.hit+12*u);
   const list=RpgPanel.scroll(this.hud,p,369*u,-top-h/2,734*u,h,Math.max(row*3,h),u);
   GUILD_BOARDS.forEach((g,i)=>{
    const active=!!job&&group.id===g.id,open=boardOpen(s,g),x=(-365+i%4*183)*u,y=Math.floor(i/4)*row;
    const status=g.legend&&open&&ledger.legendUsed?t('used'):open?g.jobs.map(k=>ledger.completed[k]>=3?'◆':'◇').join(' '):
     s.progression.level<g.level?'Lv'+g.level:g.legend&&!boardOpen(s,GUILD_BOARDS[8])?t('legendGate'):t('chapterGate',{n:g.chapter});
    this.button(list,(g.legend?'★ ':'')+t(g.id),x,y,178*u,'journal:guild:'+g.jobs[0],active,true,false,14*u,44*u);
    this.guildText(list,'Lv'+g.level+' · '+(status==='Lv'+g.level?'—':status),x/u,y/u+39,178,11,open?gold:muted,Label.HorizontalAlign.CENTER);
   });
   if(this.tab!=='letters')this.button(list,t('field'),u,2*row,178*u,'journal:guild:field',!job);
   if(this.tab==='list'&&this.entries.length)this.button(list,t('starter'),184*u,2*row,178*u,'journal:guild:starter');
   footerHint(t('keepLetters'));cta(t('backBoard'),'journal:guild:back');return;
  }
  const rowH=Math.max(51*u,this.hit),rowStep=rowH+Math.max(8*u,8*this.pixelUnit);
  const choices=(x:number,width:number,count:number)=>{
   const top=40*u,room=footer-top-8*u,height=rowStep*(count-1)+rowH;
   if(height<=room)return {parent:p,x,top};
   const parent=RpgPanel.scroll(this.hud,p,x+width/2,-top-room/2,width,room,height,u);
   return {parent,x:-width/2,top:0};
  };
  const jobRows=()=>{
   const rows=choices(6*u,301*u,jobs.length);
   for(const [i,id] of jobs.entries()){
    const active=this.kind===id;
    const row=this.button(rows.parent,'',rows.x,rows.top+rowStep*i,301*u,'journal:guild:'+id,false,true,true,14*u,rowH);
    const bg=this.hud.node('JobSelection',row,0,0,301*u,51*u).addComponent(CompactGraphics);
    bg.fillColor=active?new Color(40,53,68,230):new Color(37,28,19,120);
    bg.roundRect(-150*u,-25*u,300*u,50*u,6*u);bg.fill();
    bg.strokeColor=active?gold:C.line;bg.lineWidth=u;bg.stroke();
    this.guildText(row,t(id),-139,-24,199,15,active?gold:ink);
    this.guildText(row,AREAS[GUILD_POSTINGS[id].area].name.split(' · ')[0]+' · '+t(`${id}Client`),-139,-2,202,12,muted);
    this.guildText(row,t('letterCount',{n:Math.min(3,ledger.completed[id])}),64,-12,74,13,ledger.completed[id]>=3?gold:muted,end);
   }
  };
  if(this.tab==='letters'&&job){
   const client=t(`${job}Client`),completed=ledger.completed[job];
   text(t(group.id),6,4,295,17,gold);jobRows();divide(327);
   text(t(job),347,4,219,17,gold);text(t(`${job}Type`),562,7,166,13,muted,end);rule(345,32,386);
   for(let i=0;i<3;i++){
    const steps=guildSteps(job,i).join(' → ');
    text((completed>i?'✓  ':'○  ')+fitRpgLine(steps,358,13),347,41+i*27,384,13,completed>i?ink:muted);
   }
   rule(345,123,386);
   if(completed>=3){
    text(t('letterFrom',{client}),347,130,383,14,gold);
    this.label(p,t(`${job}Letter`),347*u,156*u,383*u,62*u,13*u,ink);
   }else this.label(p,t('letterLocked'),347*u,149*u,380*u,56*u,14*u,muted);
   changeBoard();footerHint(t('keepLetters'),true);cta(t('readJob'),'journal:guild:list');return;
  }
  const auto=this.tab==='auto',wanted=this.kind==='wanted',order=s.bounty,locked=s.progression.level<BOUNTY_LEVEL;
  const offers=game.mercenaries.guildOffers(),selected=offers.find(o=>o.kind===this.kind);
  const pinned=order&&(order.kind??(bountyWanted(order)?'wanted':'hunt'))===this.kind?order:undefined;
  const variant=job?pinned?.variant??guildVariant(ledger.completed[job]):0;
  if(job){
   if(auto)jobRows();
   else{
    for(const [i,id] of jobs.entries()){
     const def=GUILD_POSTINGS[id];
     this.contractCard(p,{id,status:'available',title:t(id),statusText:'',
      commission:{art:def.art,category:t(`${id}Type`),place:AREAS[def.area].name.split(' · ')[0]}},(5+i*138)*u,4*u,id);
    }
    text(fitRpgLine(guildSteps(job,variant).join(' → '),400,13),6,188,403,13,gold,Label.HorizontalAlign.CENTER);
   }
  }else for(const [i,kind] of BOUNTY_KINDS.entries()){
   const offer=offers.find(o=>o.kind===kind),area=order&&bountyWanted(order)===(kind==='wanted')?order.area:offer?.area;
   this.contractCard(p,{id:kind,status:'available',title:t(kind==='wanted'?'outlaw':'wolf'),statusText:'',
    commission:{art:'guild-'+kind+'-v1',category:t(kind),place:area?AREAS[area].name:'—'}},(6+i*(auto?155:208))*u,(auto?42:6)*u,kind);
  }
  if(auto){
   divide(327);text(t(job?group.id:'category'),6,4,240,17,gold);text(t(job&&group.legend?'ordinaryPolicy':'policy'),347,4,192,17,gold);text(t('risk'),491,8,240,12,muted,end);
   const rows=choices(347*u,383*u,BOUNTY_POLICIES.length);
   for(const [i,policy] of BOUNTY_POLICIES.entries()){
    const active=policy===this.policy;
    const button=this.button(rows.parent,'',rows.x,rows.top+rowStep*i,383*u,'journal:guild:'+policy,false,true,true,14*u,rowH);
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
   const previewLevel=Math.max(BOUNTY_LEVEL,s.progression.level);
   const {level,chapter}=pinned??(job?guildTerms(Math.max(group.level,previewLevel),job):{level:previewLevel,chapter:shopChapter(s)});
   text(t('reward'),444,3,133,17,gold);text(locked?t('preview'):t('prize',{level}),565,7,166,12,muted,end);
   rule(442,29,291);rule(442,176,291);
   const bands=bountyBands(level);
   bands.forEach(({tier,lo,hi},i)=>{
    const y=88+(i-(bands.length-1)/2)*Math.min(39,105/bands.length);
    gem(tier,458,y,24);text(gemName(tier),481,y-13,143,15,colors[tier]);
    text(t('face',{range:lo===hi?String(hi):lo+'～'+hi}),620,y-13,111,15,ink,end);
   });
   text(t(job&&group.legend?'legendHints':'boxHints'),444,147,288,13,gold,Label.HorizontalAlign.CENTER);
   text(t('drill',{n:1}),444,186,121,13,muted);
   const range=t('goldRange',{lo:bountyGold(chapter,1),hi:bountyGold(chapter,20)});
   coin(722-this.textWidth(range,13),198);text(range,548,186,183,13,gold,end);
  }
  changeBoard();
  const legendAvailable=offers.some(o=>legendary(o.kind));
  const reason=job&&!boardOpen(s,group)?s.progression.level<group.level?t('locked',{level:group.level}):group.legend&&!boardOpen(s,GUILD_BOARDS[8])?t('legendGate'):t('chapterGate',{n:group.chapter}):
   job&&group.legend&&ledger.legendUsed?t('used'):job==='badge'?t('mineGate'):t('unavailable');
  const hint=locked?t('locked',{level:BOUNTY_LEVEL}):order?t('ongoing'):!selected?reason:job&&group.legend?t(auto?'legendNote':'legendHelp'):auto?t('remaining',{n:BOUNTY_LIMIT-count}):
   job?t(`${job}Client`)+' · '+t('letterCount',{n:Math.min(ledger.completed[job],3)}):t(wanted?'outlawHint':'wolfHint');
  const configurable=auto&&!order&&!!selected&&count<BOUNTY_LIMIT&&!locked&&!(job&&group.legend);
  if(configurable){
   this.button(p,t(this.rotate?'rotate':'fixed')+'  ›',163*u,footer,132*u,'journal:guild:rotate',this.rotate);
   if(legendAvailable)this.button(p,(this.first?'✓ ':'')+t('priority'),304*u,footer,131*u,'journal:guild:first',this.first);
   text(t('leftOrders',{n:BOUNTY_LIMIT-count}),439,footer/u+12,130,14,muted,end);
  }else footerHint(hint,true);
  const plan=configurable&&this.first&&legendAvailable?(this.rotate?'/both':'/first'):configurable&&this.rotate?'/rotate':'';
  if(order)cta(t('log'),'choice:journal');
  else if(count>=BOUNTY_LIMIT)cta(t('full'),'journal:guild:report');
  else if(locked)cta(t('read'),'journal:guild:starter',this.entries.length>0);
  else cta(t(job?auto?'repeatJob':'signJob':auto?wanted?'runWanted':'runHunt':wanted?'takeWanted':'takeHunt'),'choice:'+(auto?'run:'+this.policy+':':'sign:')+selected?.token+plan,!!selected);
 }
 private contractCard(parent:Node,item:Pick<JournalEntry,'id'|'title'|'status'|'statusText'>&{commission?:Pick<NonNullable<JournalEntry['commission']>,'art'|'category'|'place'>},x:number,y:number,kind?:BountyKind){
  const u=this.unit,compact=this.tab==='auto',dock=isGuildJob(kind),w=(dock?128:kind?compact?145:195:140)*u,h=(dock?180:kind?compact?166:203:200)*u,c=item.commission!,selected=kind?kind===this.kind:this.board&&item.id===this.selected;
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
  trim.strokeColor=edge;trim.lineWidth=(selected?2.2:1)*u;
  const border=trim.lineWidth/2;
  trim.roundRect(-w/2+border,-h/2+border,w-2*border,h-2*border,7*u-border);trim.stroke();
  if(selected){
   const cx=w/2-16*u,cy=h/2-17*u;
   trim.fillColor=new Color(18,37,52);trim.circle(cx,cy,9*u);trim.fill();trim.lineWidth=u;trim.circle(cx,cy,9*u);trim.stroke();
   trim.strokeColor=Color.WHITE;trim.lineWidth=1.4*u;trim.moveTo(cx-4*u,cy);trim.lineTo(cx-u,cy-3*u);trim.lineTo(cx+4*u,cy+3*u);trim.stroke();
  }
  const signed=this.board&&!kind&&item.status!=='available',badge=signed?item.statusText:c.category,bw=Math.max(51*u,this.textWidth(badge,13*u)+21*u);
  const warrant=kind==='wanted'||kind==='seal'||item.id===GUILD&&c.art==='contract-sweep-v1';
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
  const heading=mercenaryText(entry.status==='completed'?'paidReward':'reward');
  const bounty=entry.id===GUILD?this.game?.state.bounty:undefined;
  const rewards=c.bountyRewards;
  const rewardRow=bounty&&rewards&&this.contractRewardRow(heading,[
   {text:rewards.gem,art:gemArtworkPath(bountyBands(bounty.level)[0].tier)},
   {text:rewards.drill,art:rewardArt('drills')},
   {text:rewards.gold,art:rewardArt('gold')},
  ],dw);
  const rewardH=27*u,idealRewardY=top+173*u;
  const rewardY=rewardRow?Math.min(idealRewardY-rewardRow.inset,footer-6*u-8*this.pixelUnit-rewardH/2):idealRewardY;
  const headingY=rewardY-(rewardRow?rewardRow.lift:0),headingLift=idealRewardY-headingY;
  const divider=this.hud.node('ContractDivider',sheet.node,dividerX,-top-100*u,u,200*u).addComponent(CompactGraphics);
  divider.strokeColor=F.color('text.preparationAccent',95);divider.lineWidth=.7*u;divider.moveTo(0,100*u);divider.lineTo(0,-100*u);divider.stroke();
  this.label(sheet.node,entry.title,x,top,dw-68*u,30*u,19*u,gold);
  const status=this.label(sheet.node,entry.statusText,x+dw-68*u,top+5*u,68*u,23*u,12*u,F.color(D.colorRoles.selected));
  status.horizontalAlign=Label.HorizontalAlign.RIGHT;
  UI.image(sheet,'ContractTitleRule','prep-rule-v5',x,top+29*u,dw,5*u,Color.WHITE);
  const storyH=this.textHeight(entry.summary,dw-4*u,14*u),goalH=this.textHeight(c.goal,dw-4*u,14*u),viewH=123*u-headingLift;
  const doc=RpgPanel.scroll(this.hud,sheet.node,x+dw/2,-top-38*u-viewH/2,dw,viewH,storyH+goalH+35*u,u);
  this.label(doc,entry.summary,-dw/2,0,dw,storyH,14*u,ink);
  this.label(doc,mercenaryText('objective'),-dw/2,storyH+9*u,dw,22*u,14*u,gold);
  this.label(doc,c.goal,-dw/2,storyH+32*u,dw,goalH,14*u,ink);
  UI.image(sheet,'ContractRewardRule','prep-rule-v5',x,top+163*u-headingLift,dw,5*u,Color.WHITE);
  const rewardHeading=this.label(sheet.node,heading,x,headingY,rewardRow?rewardRow.headingW:dw*.5,rewardH,rewardRow?rewardRow.headingSize:15*u,gold);
  rewardHeading.node.name='ContractRewardHeading';rewardHeading.verticalAlign=Label.VerticalAlign.CENTER;rewardHeading.enableWrapText=false;
  if(rewardRow){
   const group=this.hud.node('ContractBountyRewards',sheet.node,x+dw,-rewardY-rewardH/2,rewardRow.width,rewardH);
   group.setScale(rewardRow.scale,rewardRow.scale,1);
   let left=-rewardRow.width;
   for(const item of rewardRow.items){
    const icon=UiSkin.sprite(group,item.art,rewardRow.icon,rewardRow.icon,Color.WHITE,'contain');
    icon.node.setPosition(left+rewardRow.icon/2,0);
    const label=this.label(group,item.text,left+rewardRow.icon+rewardRow.iconGap,-rewardH/2,item.width,rewardH,rewardRow.font,ink);
    label.verticalAlign=Label.VerticalAlign.CENTER;label.enableWrapText=false;
    left+=rewardRow.icon+rewardRow.iconGap+item.width+rewardRow.gap;
   }
  }else if(c.amount){
   const amountSize=Math.max(16*u,11*this.pixelUnit),amountW=this.textWidth(c.amount,amountSize)+4*u,amountX=x+dw-amountW;
   const amount=this.label(sheet.node,c.amount,amountX,rewardY,amountW,rewardH,amountSize,ink);
   amount.node.name='ContractRewardAmount';amount.horizontalAlign=Label.HorizontalAlign.RIGHT;
   amount.verticalAlign=Label.VerticalAlign.CENTER;amount.enableWrapText=false;
   UiSkin.asset(sheet.node,D.artwork.coin,18*u,18*u,false).node.setPosition(amountX-14*u,rewardHeading.node.position.y);
  }
  UI.image(sheet,'ContractFooterRule','prep-shell-rule-v5',0,footer-6*u,w,6*u,Color.WHITE);
  const primary=entry.actions.find(a=>a.primary),warp=entry.actions.find(a=>a.action.startsWith('map-travel:'));
  const main=warp??primary,gap=Math.max(10*u,8*this.pixelUnit);
  let end=w-6*u;
  if(main){
   end-=this.footerWidth;this.footerButton(sheet.node,main.label,end,footer,main.action,true,!main.disabled);
   if(!this.board&&primary){
    end-=this.footerWidth+gap;
    this.footerButton(sheet.node,warp?primary.label:T('viewMap'),end,footer,warp?primary.action:this.viewMapAction(entry),false,!warp||!primary.disabled);
   }
  }
  const notice=warp&&(this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):''));
  const hint=notice||main?.reason||(this.board?mercenaryText('boardHelp'):c.payment);
  if(hint)this.label(sheet.node,hint,start,footer,end-start-gap,this.hit,12*u,F.color('text.secondary')).verticalAlign=Label.VerticalAlign.CENTER;
 }
 private contractRewardRow(heading:string,rewards:readonly {text:string;art:string}[],available:number){
  const px=this.pixelUnit,compact=available<330*px;
  const headingSize=(compact?12:14)*px,headingW=this.textWidth(heading,headingSize)+px;
  const font=(compact?11:13)*px,icon=(compact?12:16)*px,iconGap=(compact?2:4)*px,gap=(compact?5:11)*px;
  const items=rewards.map(reward=>({...reward,width:this.textWidth(reward.text.replace('×','x'),font)+px}));
  const width=items.reduce((sum,item)=>sum+item.width+icon+iconGap,0)+(items.length-1)*gap;
  const inline=available-headingW-6*px;
  const stack=inline<width*.94;
  return {items,width,font,icon,iconGap,gap,headingSize,headingW,inset:compact?2*px:0,lift:stack?13*px:0,
   scale:Math.min(1,Math.max(px,stack?available:inline)/width)};
 }
 private renderPaper(entry?:JournalEntry):void {
  const right=this.right!,l=this.layout!,u=this.unit,textInset=12*u,ruleInset=2*u,w=right.width-2*textInset,ruleW=right.width-2*ruleInset,sheet=UI.place(right,new GComponent(),'JournalDarkReader',0,0,right.width,l.bodyH);
  const mapAction=(action:string)=>action==='journal:mode:map'||action.startsWith('journey-map:'),primary=entry?.actions.find(action=>action.primary&&!mapAction(action.action));
  const search=entry?.artifactSearch;
  const progress=search?treasureText('artifactProgress',{found:search.found,total:search.total}):'',progressSize=D.typography.small*u;
  const progressW=progress?this.textWidth(progress,progressSize)+12*u:0,titleW=Math.max(1,w-progressW);
  const canMap=!!entry?.targets.length&&entry.status!=='upcoming',title=entry?.title??T('title');
  const titleSize=D.sheetDetail.title*u,titleH=Math.max(this.hit,Math.ceil(this.textWidth(title,titleSize)/titleW)*titleSize*1.43);
  this.label(sheet.node,title,textInset,0,titleW,titleH,titleSize,F.color(D.colorRoles.accent)).verticalAlign=Label.VerticalAlign.CENTER;
  if(progress){
   const caption=this.label(sheet.node,progress,textInset+titleW,0,progressW,titleH,progressSize,F.color('text.secondary'));
   caption.horizontalAlign=Label.HorizontalAlign.RIGHT;caption.verticalAlign=Label.VerticalAlign.CENTER;caption.enableWrapText=false;
  }
  UI.image(sheet,'ReaderTitleRule','prep-rule-v5',ruleInset,titleH-u,ruleW,5*u,Color.WHITE);
  const gap=6*u,top=titleH+gap,footerH=entry?.status==='upcoming'?0:this.hit+gap;
  const viewH=Math.max(this.hit,l.bodyH-top-footerH),blocks:DocumentBlock[]=[],captionW=68*u;
  const linkW=Math.max(this.hit,88*u),linkGap=D.interaction.gapLogical*u;
  const addText=(kind:DocumentBlock['kind'],value:string,size:number,gap=8,caption?:string)=>{if(value)blocks.push({kind,text:value,font:size,height:this.textHeight(value,w-(caption?captionW:0),size*u)+gap*u,caption});};
  const addAction=(action:JournalAction)=>{blocks.push({kind:'button',text:action.label,height:this.hit+8*u,action:action.action,disabled:action.disabled});if(action.reason)addText('text',action.reason,11,8);};
  if(entry){
   if(!entry.sections.some(section=>section.id==='current'&&section.text.trim()===entry.summary.trim()))addText('text',entry.summary,14,5);
   if(primary?.reason&&!entry.sections.some(section=>section.text.split('\n').includes(primary.reason!)))addText('text',primary.reason,D.typography.small);
   if(search){addText('heading',this.selectedTarget(entry)?.label??'',17,7,treasureText('artifactDestination'));addText('text',search.hint,14,12,treasureText('artifactHint'));}
   for(const section of entry.sections){
    addText('heading',section.title,D.typography.footer,3);
    addText('text',section.text,D.typography.body,6);
   }
   if(entry.updates.length)addText('heading',T('timeline'),D.typography.footer,5);
   for(const update of entry.updates){
    const status=T(update.status==='completed'?'doneStep':update.status==='current'?'currentStep':'lockedStep');
    const target=entry.targets.find(target=>update.targetIds.includes(target.id));
    const text=status+' · '+update.title,body=[update.text,update.choice].filter(Boolean).join('\n');
    const textW=w-16*u-(target?linkW+linkGap:0),titleH=this.textHeight(text,textW,13*u);
    const bodyH=body?this.textHeight(body,textW,13*u):0;
    blocks.push({kind:'update',text,body,titleH,current:update.status==='current',
     height:Math.max(titleH+bodyH,target?this.hit:0)+linkGap,action:target?'journal:target:'+encodeURIComponent(target.id):undefined});
   }
   const other=entry.actions.filter(action=>action!==primary&&!mapAction(action.action));if(other.length){addText('heading',T('actions'),D.typography.footer,7);other.forEach(addAction);}
  }else addText('text',T('emptyEntry'),14);
  const contentH=blocks.reduce((sum,block)=>sum+block.height,0)+8*u,content=RpgPanel.scroll(this.hud,sheet.node,textInset+w/2,-top-viewH/2,w,viewH,contentH,u),scroll=content.parent!.parent!.getComponent(ScrollView)!;
  content.parent!.parent!.name='JournalDocumentScroll';const key='paper:'+this.selected+(search?':'+search.found:'');this.paperScroll={scroll,key};let y=0;
  for(const block of blocks){const x=-w/2;
   if(block.kind==='button')this.button(content,block.text,x,y,Math.min(w,Math.max(this.footerWidth,this.textWidth(block.text,15*u)+24*u)),block.action!,false,!block.disabled,false,15*u);
   else if(block.kind==='update'){
    const mark=this.hud.node('TimelineSeal',content,x+4*u,-y-9*u,6*u,6*u),g=mark.addComponent(CompactGraphics);
    g.fillColor=block.current?F.color(D.colorRoles.accent):C.line;g.moveTo(0,2*u);g.lineTo(2*u,0);g.lineTo(0,-2*u);g.lineTo(-2*u,0);g.close();g.fill();
    const textW=w-16*u-(block.action?linkW+linkGap:0),titleH=block.titleH!;
    this.label(content,block.text,x+16*u,y,textW,titleH,13*u,F.color(block.current?D.colorRoles.accent:'text.secondary'));
    if(block.body)this.label(content,block.body,x+16*u,y+titleH,textW,block.height-titleH-linkGap,13*u,F.color(D.colorRoles.ink));
    if(block.action)this.button(content,T('viewSite'),x+w-linkW,y,linkW,block.action,false,true,false,13*u);
   }else{
    if(block.caption)this.label(content,block.caption,x,y+2*u,captionW-8*u,block.height-2*u,12*u,F.color('text.secondary'));
    const inset=block.caption?captionW:0;
    this.label(content,block.text,x+inset,y,w-inset,block.height-2*u,(block.font??14)*u,block.kind==='heading'?F.color(D.colorRoles.accent):F.color(D.colorRoles.ink));
   }y+=block.height;
  }
  scroll.scrollToOffset(new Vec2(0,Math.min(Math.max(0,contentH-viewH),this.offsets.get(key)??0)),0);
  if(!footerH)return;
  const footerY=l.bodyH-this.hit;UI.image(sheet,'ReaderFooterRule','prep-shell-rule-v5',ruleInset,footerY-6*u,ruleW,6*u,Color.WHITE);
  const notice=entry?.actions.some(action=>action.action.startsWith('map-travel:'))?(this.hud.mapTravel.error||(this.hud.mapTravel.busy?T('travelBusy'):'')):'';
  // Keep navigation and map access outside the scrolling document, including long timelines.
  let end=textInset+w;
  if(primary){
   end-=this.footerWidth;
   const longTravel=primary.action.startsWith('map-travel:')&&this.textWidth(primary.label,D.typography.footer*u)>this.footerWidth-16*u;
   this.footerButton(sheet.node,longTravel?T('travel'):primary.label,end,footerY,primary.action,true,!primary.disabled);
   end-=gap;
  }
  if(canMap){
   end-=this.footerWidth;
   this.footerButton(sheet.node,T('viewMap'),end,footerY,this.viewMapAction(entry!));
   end-=gap;
  }
  const current=entry?.kind==='area'&&entry.status==='active';
  const status=this.label(sheet.node,notice||(current?T('current'):entry?.statusText??''),textInset,footerY,Math.max(1,end-textInset),this.hit,13*u,
   notice?F.color(this.hud.mapTravel.error?'state.failure':'state.paused'):F.color(current?D.colorRoles.selected:'text.secondary'));
  status.verticalAlign=Label.VerticalAlign.CENTER;
 }
 private textWidth(value:string,size:number):number {return Array.from(value).reduce((sum,char)=>sum+(char.charCodeAt(0)<128?.58:1),0)*size;}
 private textHeight(value:string,width:number,size:number):number {
  size=Math.max(size,11*this.pixelUnit);
  const lines=value.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(this.textWidth(line,size)/Math.max(size,width))),0);
  return (lines+0.12)*size*(this.board?1.43:1.36);
 }
 private label(parent:Node,value:string,x:number,y:number,w:number,h:number,size:number,color:Color,bold=false):Label {
  const label=this.hud.text(parent,value,x+w/2,-y-h/2,w,size,color,h);label.node.name='JournalText';label.fontFamily='SimSun';applyRpgFont(label);
  label.fontSize=Math.max(size,11*this.pixelUnit);label.lineHeight=label.fontSize*(this.board?1.43:1.36);label.enableWrapText=true;label.overflow=Label.Overflow.CLAMP;label.verticalAlign=Label.VerticalAlign.TOP;label.isBold=bold;return label;
 }
 private button(parent:Node,title:string,x:number,y:number,w:number,action:string,selected=false,enabled=true,quiet=false,font=14*this.unit,h=this.hit,gold=false):Node {
  enabled=enabled&&(!this.hud.mapTravel.busy||action==='close'||action.startsWith('journal:')&&action!=='journal:walk-mark');
  const node=this.hud.node(action,parent,x+w/2,-y-h/2,w,h),button=node.addComponent(Button);button.transition=Button.Transition.NONE;button.interactable=enabled;
  const skinH=D.footer.buttonHeight*this.unit;
  let artwork:Node|undefined;if(!quiet){const art=UiSkin.asset(node,PREPARATION_SKINS[gold?'button-gold':'button-dark'].asset,w,skinH,true,this.unit*D.canvas.width/D.canvas.sourceWidth);if(!enabled)art.color=new Color(255,255,255,145);artwork=art.node;}
  ButtonSurface.attach(node,{width:Math.max(1,w-8*this.unit),height:quiet?h-8*this.unit:skinH-6*this.unit,radius:4*this.unit,overlay:true,pressedFill:quiet?F.color('control.hover',78):undefined,after:artwork,name:'JournalButtonFeedback'});
  const color=!enabled?F.color('text.disabled'):gold?C.dark:selected?F.color(D.colorRoles.accent):F.color(D.colorRoles.ink);
  const text=this.label(node,title,-w/2+8*this.unit,-h/2,w-16*this.unit,h,font,color);text.horizontalAlign=Label.HorizontalAlign.CENTER;text.verticalAlign=Label.VerticalAlign.CENTER;text.enableWrapText=false;text.overflow=Label.Overflow.SHRINK;
  node.on(Button.EventType.CLICK,()=>{if(enabled)this.later(action);});return node;
 }
}

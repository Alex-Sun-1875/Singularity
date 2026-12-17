import {alignedMapOffset,atlasFogMask,journalRowHeight,mapFieldSize,revealJournalRow} from '../common/MapLayout';
import {visitParent,visitFor} from '../../data/world/VisitCatalog';
import {viewportMetrics} from '../../platform/ViewportMetrics';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {CompactMask as Mask} from '../../shared/ui/CompactMask';
import {ButtonComponent as Button,Color,KeyCode,Label,Node,Rect,ScrollView,Sprite,SpriteFrame,Texture2D,UITransform,Vec2,sys} from 'cc';
import {AutoSizeType,Event as FUIEvent,GComponent,GGraph,GRoot,GTextField} from 'fairygui-cc';
import {UNDERGROUND_ACCESS} from '../../data/world/UndergroundAccess';
import {AREAS,R1_ROADS} from '../../data/world/WorldData';
import {dungeonPlan} from '../../data/world/PalaceDungeons';
import {CHAPTER_THREE_OPEN} from '../../data/progression/CampaignProgression';
import {expeditionNames,riverArea,riverPassages} from '../../data/world/ExpeditionAreas';
import {chapterForArea,PLAYABLE_CHAPTERS,playableArea,playableExits} from '../../data/journey/ChapterJourney';
import type {GameSession} from '../../core/GameSession';
import {chapterWaypoints,waypointUnlocked,type Waypoint} from '../common/FastTravel';
import {navigationText as T} from '../locales';
import {ATLAS_ROADS} from '../../data/world/RegionalRoads';
import {regionalSite,atlasPosition} from '../../data/world/RegionalAtlas';
import {CAMPAIGN_ATLAS} from '../../data/world/CampaignGeography';
import type {AreaDef,Point} from '../../core/Contracts';
import type {Hud} from '../../app/Hud';
import {AtlasUi as UI,AtlasGraph,AtlasViewport,ATLAS_COLORS as C} from '../../shared/ui/AtlasUi';
import {LocalCartography as Chart} from './LocalCartography';
import type {LocalMapCapture} from './LocalMapCapture';
import {UiSkin} from '../../shared/ui/UiSkin';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {applyRpgFont,fitRpgLine} from '../../shared/ui/RpgFont';
import {PREPARATION_DESIGN as D,PREPARATION_SKINS} from '../../shared/ui/PreparationTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {ButtonSurface} from '../../shared/ui/ButtonSurface';

const LAYERS=[
 {id:'surface',name:'铁誓边境',image:'stonebridge',match:(id:string)=>/^S\d\d$/.test(id)},
 {id:'highlands',name:'断岳高地',image:'highlands',match:(id:string)=>/^H\d\d$/.test(id)},
 {id:'riverbend',name:'风暴河湾',image:'riverbend',match:(id:string)=>/^B\d\d$/.test(id)},
 {id:'city',name:'黑冠城域',image:'city',match:(id:string)=>/^F\d\d$/.test(id)},
 {id:'undercity',name:'誓火深城',image:'undercity',match:(id:string)=>id.startsWith('U1-')},
 {id:'necropolis',name:'沉钟禁域',image:'necropolis',match:(id:string)=>id.startsWith('U2-')},
].filter(layer=>layer.id!=='city'&&(CHAPTER_THREE_OPEN||!['riverbend','necropolis'].includes(layer.id)));
function layerFor(id:string):number{const parent=visitParent(id)??dungeonPlan(id)?.parent??id,index=LAYERS.findIndex(layer=>layer.match(parent.startsWith('S')?parent.slice(0,3):parent));return Math.max(0,index);}
export function regionIllustration(id:string){
 return 'atlas/'+LAYERS[layerFor(id)].image;
}
type XY={x:number;y:number};
type Poi={id:string;label:string;detail:string;point:Point;kind:'player'|'exit'|'npc'|'quest'|'merchant'|'checkpoint';destination?:string;locked?:boolean;doorway?:boolean};
export interface MapTaskMarker {id:string;entryId:string;area:string;point?:Point;label:string}
export interface MapFocus {area:string;point?:Point;entryId?:string;markerId?:string;custom?:boolean;regionOnly?:true}
export interface MapPointSelection {area:string;point:Point;label:string;objectId?:string}
export interface MapSelection {
 label:string;detail?:string;actionLabel?:string;enabled?:boolean;onAction?:()=>void;onDetail?:()=>void;
 action?:string;detailAction?:string;
}
export interface MapMountOptions {
 host:GComponent;root:GRoot;width:number;height:number;unit:number;minTouch?:number;x?:number;y?:number;
 markers:readonly MapTaskMarker[];focus?:MapFocus;selection?:MapSelection;onChapter?:(chapter:number)=>void;
 onSelectMarker(entryId:string,markerId:string):void;onSelectArea?(area:string):void;onSelectPoint?(target:MapPointSelection):void;onClearPoint?():void;
}
const CYAN=C.route,GOLD=C.gold,RED=C.red,GREEN=C.green;

// District names are prefixed to individual sites, e.g. 风暴河湾 · 归帆镇.
// In narrow lists keep the identifying site instead of clipping it off.
export function fitMapLocation(name:string,width:number,size:number):string {
 const full=fitRpgLine(name,width,size),separator=name.lastIndexOf(' · ');
 return full===name||separator<0?full:fitRpgLine(name.slice(separator+3),width,size);
}

/** FairyGUI provides clipping, drag capture and buttons; map data stays real. */
export class MapPanel {
 private root:GRoot|null=null;private pendingHost:Node|null=null;
 private lastSurvey:LocalMapCapture|null=null;
 private game:GameSession;private regionMenuOpen=false;private legendOpen=false;private worldMode=false;private waypointChapter=1;private waypoint='';private unit=1;private layoutKey='';private listOffset=0;
 private current='';private visited:Record<string,boolean>={};private localMode=false;private layer=0;private selected='';private selectedPoi='player';private marked='';private localMark:Point|null=null;
 private zoom=1;private pan:XY={x:0,y:0};private needsFit=true;private field:GComponent|null=null;private viewport:GComponent|null=null;private mapW=0;private mapH=0;private fieldW=0;private fieldH=0;private mapScale=1;private zoomLabel:GTextField|null=null;private compact=false;private dragged=false;private font=18;private controlH=48;
 private embedded:MapMountOptions|null=null;private surface:GComponent|null=null;private ownsRoot=false;
 private mapFrame:GComponent|null=null;private waypointRail:GComponent|null=null;private selectionView:GComponent|null=null;private modeMenuOpen=false;
 private taskPins=new Map<GComponent,MapTaskMarker[]>();private markerPicker:GComponent|null=null;private markerDismiss:GComponent|null=null;
 private focused:MapFocus|undefined;private focusRequest='';private focusPending=false;private focusZoomNeeded=false;private captureCount=0;private tasksSignature='';
 constructor(private readonly hud:Hud){}
 private closeMarkerPicker():void{if(this.markerPicker&&!this.markerPicker.isDisposed)this.markerPicker.dispose();if(this.markerDismiss&&!this.markerDismiss.isDisposed)this.markerDismiss.dispose();this.markerPicker=null;this.markerDismiss=null;}
 private disposeSurface():void{this.pendingHost=null;this.closeMarkerPicker();if(this.field&&!this.field.isDisposed)this.field.stopDrag();this.field=null;this.viewport=null;this.zoomLabel=null;this.mapFrame=null;this.waypointRail=null;this.selectionView=null;this.taskPins.clear();this.tasksSignature='';if(this.surface&&!this.surface.isDisposed)this.surface.dispose();this.surface=null;}
 unmount():void{Chart.flush();this.disposeSurface();const root=this.root,owned=this.ownsRoot;this.root=null;this.ownsRoot=false;this.embedded=null;this.modeMenuOpen=false;this.regionMenuOpen=false;if(root&&owned&&!root.isDisposed){root.node.active=false;root.node.removeFromParent();root.dispose();}}
 hide():void{this.unmount();}
 refreshLayout():void{if(!this.embedded&&this.root&&!this.root.isDisposed&&this.layoutKey!==this.layoutSignature())this.build();}
 private layoutSignature():string{const s=sys.getSafeAreaRect(false),m=viewportMetrics.menuRect;return [this.hud.width,this.hud.height,s.x,s.y,s.width,s.height,m?.left,m?.top,m?.right,m?.bottom].join(':');}
 private compactMode():boolean{return viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio)<600;}
 private later(run:()=>void):void{const root=this.root,surface=this.surface;void Promise.resolve().then(()=>{if(root&&this.root===root&&!root.isDisposed&&(!surface||this.surface===surface&&!surface.isDisposed))run();});}
 private prepare(game:GameSession,visited:Record<string,boolean>):void{
  const replaced=this.game!==game;if(replaced){this.current='';this.selected='';this.waypoint='';this.marked='';this.focused=undefined;this.focusRequest='';this.focusPending=false;this.focusZoomNeeded=false;}
  this.game=game;const current=game.state.area;
  if(current!==this.current){this.waypointChapter=chapterForArea(current);this.waypoint='';this.localMode=riverArea(current)||!!visitFor(current)||!!dungeonPlan(current);this.worldMode=false;this.layer=layerFor(current);this.regionMenuOpen=false;this.legendOpen=false;this.zoom=1;this.pan={x:0,y:0};this.needsFit=true;this.selectedPoi='player';this.localMark=null;this.listOffset=0;this.focusRequest='';}
  this.current=current;this.visited=visited;
 }
 show(game:GameSession,visited:Record<string,boolean>,selected?:string):void{
  if(this.embedded)this.unmount();this.prepare(game,visited);const current=game.state.area;
  if(selected&&AREAS[selected]){this.waypointChapter=chapterForArea(selected);this.localMode=false;this.worldMode=false;this.layer=layerFor(selected);this.selected=selected;if(waypointUnlocked(game.state.flags,AREAS[selected]))this.waypoint=selected;}
  if(!this.destinations().some(p=>p.id===this.waypoint))this.waypoint=this.destinations().find(p=>p.area!==current&&layerFor(p.area)===layerFor(current))?.id??this.destinations().find(p=>p.area!==current)?.id??this.destinations()[0]?.id??'';
  if(!this.areas().some(a=>a.id===this.selected)&&!this.destinations().some(p=>p.id===this.selected))this.selected=this.areas().find(a=>a.id===this.currentId())?.id??this.areas()[0]?.id??'';
  this.build();
 }
 /** An owned surface inside a caller-owned book/root. No modal is cleared. */
 mount(game:GameSession,visited:Record<string,boolean>,options:MapMountOptions):void{
  if(options.host.isDisposed||options.root.isDisposed)return;
  const previous=this.embedded,oldGame=this.game,oldCurrent=this.current;
  const changedHost=!!this.root&&(!previous||previous.host!==options.host||previous.root!==options.root);
  if(changedHost)this.unmount();this.prepare(game,visited);this.embedded=options;this.root=options.root;this.ownsRoot=false;
  const resized=!previous||previous.width!==options.width||previous.height!==options.height||previous.unit!==options.unit||previous.minTouch!==options.minTouch||previous.x!==options.x||previous.y!==options.y;
  const request=options.focus?this.focusKey(options.focus):'',newFocus=!!options.focus&&request!==this.focusRequest;let changedMode=false;
  if(newFocus&&!riverArea(this.current)){this.focusRequest=request;changedMode=this.applyFocus(options.focus!);}
  if(this.needsFit||changedHost||resized||oldGame!==game||oldCurrent!==this.current||changedMode||!this.surface||this.surface.isDisposed||!UI.ready){this.build();return;}
  this.updateTaskMarkers();this.updateLocalMark();this.renderWaypointRail();this.renderSelection();if(this.focusPending)this.centerFocus();this.transform();
 }
 updateSelection(selection?:MapSelection):void{if(!this.embedded)return;this.embedded.selection=selection;this.renderSelection();}
 focus(target:MapFocus):void{if(!this.embedded||!this.root||this.root.isDisposed)return;this.focusRequest=this.focusKey(target);const changed=this.applyFocus(target);if(changed)this.build();else{this.updateTaskMarkers();this.updateLocalMark();this.centerFocus();this.transform();}}
 private focusKey(target:MapFocus):string{return [target.area,target.point?.x,target.point?.z,target.entryId??'',target.markerId??'',target.custom===true,target.regionOnly===true].join(':');}
 private applyFocus(target:MapFocus):boolean{
  const area=AREAS[target.area];if(!area||!playableArea(area.id))return false;
  if(target.custom!==true)this.localMark=null;
  if(this.waypointChapter!==chapterForArea(area.id)){this.waypointChapter=chapterForArea(area.id);this.listOffset=0;}
  if(!target.custom&&area.id!==this.current&&waypointUnlocked(this.game.state.flags,area))this.waypoint=area.id;
  const layer=layerFor(area.id),local=!target.regionOnly&&area.id===this.current&&!!target.point&&(target.custom===true||Chart.revealed(area.id,target.point,this.game)),changed=this.worldMode||layer!==this.layer||local!==this.localMode;
  this.focusZoomNeeded=changed||this.focused?.area!==target.area;
  this.focused={...target,point:!target.regionOnly&&target.point?{...target.point}:undefined};this.focusPending=true;this.selected=area.id;this.worldMode=false;this.localMode=local;this.layer=layer;if(changed)this.reset();return changed;
 }
 private centerFocus():void{
  if(!this.focused||!this.field)return;this.focusPending=false;const target=this.focused;
  if(this.focusZoomNeeded)this.zoom=Math.max(this.zoom,this.localMode?1.2:1.25);this.focusZoomNeeded=false;
  if(this.localMode&&target.area===this.current&&target.point&&(target.custom===true||Chart.revealed(target.area,target.point,this.game)))this.pan={x:-target.point.x*this.mapScale*this.zoom,y:target.point.z*this.mapScale*this.zoom*this.localZ};
  else if(!this.worldMode&&AREAS[target.area]&&playableArea(target.area)){const p=this.position(target.area);this.pan={x:(this.fieldW/2-p.x)*this.zoom,y:(this.fieldH/2-p.y)*this.zoom};}
 }
 key(code:KeyCode):boolean{if(!this.root||!this.field)return false;if(code===KeyCode.EQUAL||code===KeyCode.NUM_PLUS){this.scale(1.25);return true;}if(code===KeyCode.DASH||code===KeyCode.NUM_SUBTRACT){this.scale(.8);return true;}const directions:Record<number,XY>={[KeyCode.ARROW_LEFT]:{x:90,y:0},[KeyCode.ARROW_RIGHT]:{x:-90,y:0},[KeyCode.ARROW_UP]:{x:0,y:90},[KeyCode.ARROW_DOWN]:{x:0,y:-90}};if(directions[code]){this.pan.x+=directions[code].x;this.pan.y+=directions[code].y;this.transform();return true;}if(code===KeyCode.HOME){this.locate();return true;}return false;}
 private currentId():string{return visitParent(this.current)??dungeonPlan(this.current)?.parent??(this.current.startsWith('S')?this.current.slice(0,3):this.current);}
 private syncWaypointChapter(){
  const areas=this.areas();
  if(areas.length&&!areas.some(a=>chapterForArea(a.id)===this.waypointChapter)){
   this.waypointChapter=chapterForArea(areas[0].id);this.waypoint='';this.listOffset=0;
  }
 }
 private areas():AreaDef[]{return Object.values(AREAS).filter(a=>playableArea(a.id)&&!dungeonPlan(a.id)&&LAYERS[this.layer].match(a.id));}
 private known(id:string):boolean{return id===this.currentId()||!!this.visited[id]||Object.keys(this.visited).some(key=>this.visited[key]&&key.startsWith(id+'-'));}
 private edges():[string,string][]{if(this.layer===0)return R1_ROADS;const ids=new Set(this.areas().map(a=>a.id));return this.areas().flatMap(a=>a.exits.filter(e=>ids.has(e.to)&&a.id<e.to).map(e=>[a.id,e.to]as[string,string]));}
 private route():string[]{const start=this.currentId();if(!LAYERS[this.layer].match(start)||!this.marked)return [];const queue=[[start]],seen=new Set([start]);while(queue.length){const path=queue.shift()!,last=path[path.length-1];if(last===this.marked)return path;for(const[a,b]of this.edges()){const next=a===last?b:b===last?a:'';if(next&&!seen.has(next)){seen.add(next);queue.push(path.concat(next));}}}return [];}
 private build():void{
  if(this.embedded){this.buildEmbedded();return;}
  this.hud.clearModal();
  if(!UI.ready){this.hud.show(T('map.title'),T('map.loading'),[{label:T('map.back'),action:'close'}]);const host=this.hud.modal.children[0];this.pendingHost=host;void UI.load().then(()=>{if(this.pendingHost===host&&host.isValid)this.build();}).catch(()=>this.hud.show(T('map.title'),T('map.failed'),[{label:T('map.back'),action:'close'}]));return;}
  const w=this.hud.width,h=this.hud.height,cssH=viewportMetrics.windowSize.height/Math.max(1,viewportMetrics.devicePixelRatio);
  this.compact=this.compactMode();this.unit=sys.isMobile?h/cssH:1.25;const u=this.unit;
  this.font=14*u;this.controlH=48*u;this.layoutKey=this.layoutSignature();
  this.hud.modal.getComponent(UITransform)!.setContentSize(w,h);const root=GRoot.create();this.root=root;this.ownsRoot=true;this.hud.modal.addChild(root.node);root.onWinResize();root.name='JourneyMap';root.node.name='JourneyMap';
  const safe=sys.getSafeAreaRect(false),pad=Math.max(10*u,safe.x+6*u),right=Math.min(w-10*u,safe.x+safe.width-6*u),headerY=Math.max(6*u,h-safe.y-safe.height+4*u),gap=10*u,sideW=216*u;
  const menu=viewportMetrics.menuRect,menuLeft=menu?menu.left/menu.windowWidth*w:w-(sys.isMobile?118*u:0),menuBottom=menu?menu.bottom/menu.windowHeight*h:0;
  const top=Math.max(headerY+this.controlH+8*u,menuBottom+8*u),bottom=h-Math.max(8*u,safe.y+4*u),page=UI.panel(root,'MapPage',0,0,w,h,C.background,false);
  this.surface=page;
  UI.image(page,'MapLeather','leather-inset-v8',0,0,w,h,Color.WHITE);
  UI.image(page,'MapOuterFrame','double-gold-frame-rpg-v4',pad-5*u,headerY-3*u,right-pad+10*u,bottom-headerY+8*u,Color.WHITE,true);
  UI.image(page,'MapHeader','prep-header-v2',pad,headerY,right-pad,this.controlH,Color.WHITE);
  GoldPanelHeader.attach(page.node,{width:right-pad,centerX:(pad+right)/2,centerY:-headerY-this.controlH/2,unit:u,hit:this.controlH,inset:0,viewport:this.hud,action:'map:close'},()=>this.hud.actions.click('close'));
  const titleX=pad+this.controlH+8*u,titleW=78*u,tabX=titleX+titleW+12*u,tabW=88*u;
  this.text(page,T('map.title'),titleX,headerY,titleW,this.controlH,18*u,GOLD,true);
  this.tab(page,'map:regional',T('map.region'),tabX,headerY,tabW,()=>{this.worldMode=false;this.localMode=false;this.layer=layerFor(this.current);this.waypointChapter=chapterForArea(this.current);this.reset();this.build();},!this.worldMode);
  this.tab(page,'map:world',T('map.world'),tabX+tabW+8*u,headerY,tabW,()=>{this.worldMode=true;this.localMode=false;this.reset();this.build();},this.worldMode);
  const nameX=tabX+tabW*2+24*u,nameW=Math.min(right-this.controlH-8*u,menuLeft-8*u)-nameX;
  if(nameW>80*u)this.text(page,this.worldMode?'':LAYERS[this.layer].name,nameX,headerY,nameW,this.controlH,13*u,C.muted);
  this.mapW=right-pad-gap-sideW;this.mapH=bottom-top;
  if(this.mapW<300*u||this.mapH<190*u){this.text(page,'请横屏查看旅途地图',pad,h/2-30,right-pad,60,18*u,C.ink,true);return;}
  const frame=UI.panel(page,'MapFrame',pad,top,this.mapW,this.mapH,C.dark,false);
  const viewport=UI.place(frame,new AtlasViewport(),'MapViewport',0,0,this.mapW,this.mapH);this.viewport=viewport;this.createField(viewport);
  this.controls(frame);this.sidebar(page,pad+this.mapW+gap,top,sideW,this.mapH);this.transform();
  if(this.legendOpen)this.legend(frame,8*u,42*u,166*u,Math.min(this.mapH-this.controlH-62*u,200*u));
  if(this.regionMenuOpen)this.regionMenu(page,pad+8*u,top+44*u,160*u);
 }
 private get railWidth(){
  return Math.max(96*this.unit,Math.min(112*this.unit,(this.embedded?.width??0)*.14));
 }
 private buildEmbedded():void{
  const options=this.embedded;if(!options||options.host.isDisposed||options.root.isDisposed)return;
  this.disposeSurface();this.root=options.root;this.ownsRoot=false;this.compact=this.compactMode();this.unit=Math.max(.1,options.unit);this.font=D.typography.footer*this.unit;this.controlH=Math.max(D.interaction.hitLogical*this.unit,options.minTouch??0);
  this.mapW=Math.max(1,options.width);this.mapH=Math.max(1,options.height);this.layoutKey=[this.mapW,this.mapH,this.unit].join(':');
  const bodyW=this.mapW,bodyH=this.mapH,u=this.unit,legendW=this.railWidth,railW=this.railWidth,gap=D.interaction.gapLogical*u;
  const surface=UI.place(options.host,new AtlasViewport(),'EmbeddedMapSurface',options.x??0,options.y??0,bodyW,bodyH);this.surface=surface;
  this.mapW=Math.max(1,bodyW-legendW-railW-gap*2);
  if(!UI.ready){
   this.text(surface,T('map.loading'),8*u,0,bodyW-16*u,bodyH,this.font,C.muted,true);
   void UI.load().then(()=>{if(this.embedded===options&&!options.host.isDisposed&&!options.root.isDisposed)this.build();}).catch(()=>{if(this.surface===surface&&!surface.isDisposed)this.text(surface,T('map.failed'),8*this.unit,0,this.mapW-16*this.unit,this.mapH,this.font,RED,true);});return;
  }
  const frame=UI.place(surface,new AtlasViewport(),'MapFrame',legendW+gap,0,this.mapW,this.mapH);this.mapFrame=frame;
  // Clip both backings to the map so the entire toolbar shares the journal surface.
  const viewport=UI.place(frame,new AtlasViewport(),'MapViewport',0,0,this.mapW,this.fieldHeight);this.viewport=viewport;
  if(riverArea(this.current)){
   UI.image(viewport,'MapBacking','leather-inset-v8',0,0,viewport.width,viewport.height,Color.WHITE).touchable=false;
  }else UI.fill(viewport,'MapBacking',0,0,viewport.width,viewport.height,C.dark);
  this.createField(viewport);
  const edge=UI.place(viewport,new AtlasGraph(),'AtlasEdge',0,0,viewport.width,viewport.height);
  edge.touchable=false;edge.drawRect(u,new Color(C.line.r,C.line.g,C.line.b,200),Color.TRANSPARENT);
  this.updateTaskMarkers();this.embeddedLegend(surface,legendW);this.embeddedControls(frame);this.renderWaypointRail();this.updateLocalMark();this.renderSelection();
  if(this.focusPending)this.centerFocus();this.transform();
  if(this.modeMenuOpen)this.modeMenu(surface,legendW+gap+8*u,8*u);
  if(this.regionMenuOpen)this.regionMenu(frame,8*u,8*u,160*u);
 }
 private text(parent:GComponent,value:string,x:number,y:number,w:number,h:number,size:number,color:Color,center=false):GTextField{
  const label=UI.text(parent,value,x,y,w,h,size,color,center);label.autoSize=AutoSizeType.None;label.singleLine=!value.includes('\n');if(label.singleLine)label.text=fitRpgLine(value,w,size);label.touchable=false;
  const native=label.node.getComponent(Label);if(native)applyRpgFont(native);return label;
 }
 private embeddedLegend(parent:GComponent,w:number):void{
  const u=this.unit,ink=F.color('text.preparation'),accent=F.color('text.preparationAccent');
  if(riverArea(this.current)){
   const area=AREAS[this.current];
   this.text(parent,area.name,0,0,w,23*u,14*u,accent);
   this.riverList(parent,w,area.objects.map(o=>({id:o.id,name:o.label})),id=>this.selectRiverSite(id));
   return;
  }
  const heading=this.worldMode?T('map.world'):this.localMode?AREAS[this.current].name:LAYERS[this.layer].name;
  this.text(parent,fitMapLocation(heading,w-4*u,16*u),0,0,w-4*u,24*u,16*u,accent);
  UI.image(parent,'MapLegendRule',PREPARATION_SKINS.rule.asset,0,24*u,w,5*u,Color.WHITE);
  const rows:[string,Color,string][]=[['player',CYAN,T('legend.player')],['quest',GOLD,T('legend.quest')],['person',GREEN,T('legend.people')],['merchant',accent,T('legend.merchant')],['rest',accent,T('legend.rest')],['exit',CYAN,T('legend.exit')],['rune',C.purple,T('map.compactWaypoints')],['mark',GOLD,T('legend.mark')]];
  const rowH=Math.min(27*u,(this.mapH-this.controlH-32*u)/rows.length);
  rows.forEach(([kind,color,label],i)=>{
   const y=28*u+i*rowH;
   this.legendGlyph(parent,kind,8*u,y+rowH/2-8*u,16*u,color);
   this.text(parent,label,28*u,y,w-28*u,rowH,13*u,ink);
  });
  this.compactAction(parent,'map:mode',T('map.controls')+' ▾',0,this.mapH-this.controlH,w,()=>{
   this.modeMenuOpen=!this.modeMenuOpen;this.regionMenuOpen=false;this.refreshEmbeddedMenus();
  });
 }
 private legendGlyph(parent:GComponent,kind:string,x:number,y:number,size:number,color:Color):void{
  const icon=UI.place(parent,new AtlasGraph(),'MapLegend:'+kind,x,y,size,size);icon.touchable=false;if(kind==='rune'){this.exitRune(icon);return;}
  const g=icon._content,k=size/24,m=(a:number,b:number)=>g.moveTo(a*k,-b*k),l=(a:number,b:number)=>g.lineTo(a*k,-b*k),c=(a:number,b:number,d:number,e:number,f:number,h:number)=>g.bezierCurveTo(a*k,-b*k,d*k,-e*k,f*k,-h*k);g.strokeColor=color;g.fillColor=color;g.lineWidth=1.4*k;
  if(kind==='player'||kind==='quest'){m(12,2);l(22,12);l(12,22);l(2,12);g.close();if(kind==='player')g.fill();else{g.stroke();m(12,6);l(18,12);l(12,18);l(6,12);g.close();g.stroke();}return;}
  if(kind==='person'){g.circle(12*k,-6*k,3.2*k);m(5,22);l(5,17);c(5,9,19,9,19,17);l(19,22);}
  else if(kind==='merchant'){m(9,3);l(12,5);l(16,3);l(14,9);c(24,17,20,22,12,22);c(3,22,1,17,10,9);l(9,3);m(8,9);l(16,9);m(12,13);l(12,19);m(9,16);l(15,16);}
  else if(kind==='rest'){m(14,2);c(17,8,9,9,12,14);c(15,12,17,9,17,8);c(25,19,14,24,8,19);c(3,16,5,12,8,8);c(6,17,12,16,10,12);c(9,8,14,6,14,2);m(3,23);l(21,20);m(3,20);l(21,23);}
  else if(kind==='exit'){m(4,23);l(4,10);c(4,0,20,0,20,10);l(20,23);m(8,23);l(8,10);c(8,5,16,5,16,10);l(16,23);m(2,23);l(22,23);}
  else if(kind==='mark'){m(5,23);l(5,3);c(9,-1,13,8,21,3);l(21,14);c(13,19,9,10,5,14);}
  g.stroke();
 }
 private compactAction(parent:GComponent,name:string,title:string,x:number,y:number,w:number,run:()=>void,gold=false){
  return this.button(parent,name,title,x,y,w,this.controlH,run,false,gold);
 }
 private embeddedControls(frame:GComponent):void{
  const u=this.unit,h=this.controlH,y=this.mapH-h,x=this.mapW-h*3-16*u;
  const minus=this.compactAction(frame,'map:zoom-out','−',x,y,h,()=>this.scale(.8));minus.getTextField().fontSize=22*u;
  const plus=this.compactAction(frame,'map:zoom-in','+',x+h+8*u,y,h,()=>this.scale(1.25));plus.getTextField().fontSize=22*u;
  const locate=this.compactAction(frame,'map:locate','',x+h*2+16*u,y,h,()=>this.locate()),glyph=UI.place(locate,new AtlasGraph(),'MapLocateGlyph',h/2-8*u,h/2-8*u,16*u,16*u);glyph.touchable=false;
  const g=glyph._content;g.strokeColor=GOLD;g.lineWidth=u;g.circle(8*u,-8*u,5*u);g.moveTo(8*u,0);g.lineTo(8*u,-5*u);g.moveTo(8*u,-11*u);g.lineTo(8*u,-16*u);g.moveTo(0,-8*u);g.lineTo(5*u,-8*u);g.moveTo(11*u,-8*u);g.lineTo(16*u,-8*u);g.stroke();
  const north=this.text(frame,'N',this.mapW-26*u,7*u,18*u,16*u,11*u,GOLD,true);north.name='MapNorth';
 }
 private refreshEmbeddedMenus():void{
  const surface=this.surface;if(!this.embedded||!surface)return;
  for(const name of ['MapModePicker','map:mode:dismiss'])surface.getChild(name)?.dispose();
  for(const name of ['MapRegionPicker','map:regions:dismiss'])this.mapFrame?.getChild(name)?.dispose();
  if(this.modeMenuOpen)this.modeMenu(surface,112*this.unit,8*this.unit);
  if(this.regionMenuOpen&&this.mapFrame)this.regionMenu(this.mapFrame,8*this.unit,8*this.unit,160*this.unit);
 }
 private modeMenu(parent:GComponent,x:number,y:number):void{
  const u=this.unit,h=this.controlH,width=Math.max(D.footer.buttonWidth*u,h)+16*u,gap=8*u,height=3*h+gap*2+16*u,dismiss=UI.place(parent,new GComponent(),'map:mode:dismiss',0,0,parent.width,parent.height);dismiss.opaque=true;dismiss.onClick(()=>this.later(()=>{this.modeMenuOpen=false;this.refreshEmbeddedMenus();}));
  const picker=UI.panel(parent,'MapModePicker',Math.max(0,Math.min(x,parent.width-width)),Math.max(0,Math.min(y,parent.height-height)),width,height,C.panel,false);
  this.button(picker,'map:world-toggle',this.worldMode?T('map.region'):T('map.world'),8*u,8*u,width-16*u,h,()=>{this.modeMenuOpen=false;this.worldMode=!this.worldMode;this.localMode=false;this.reset();this.build();},this.worldMode);
  this.button(picker,'map:regions',T('map.regions'),8*u,8*u+h+gap,width-16*u,h,()=>{this.modeMenuOpen=false;this.regionMenuOpen=true;this.refreshEmbeddedMenus();});
  this.button(picker,'map:local',this.localMode?T('map.region'):T('map.local'),8*u,8*u+(h+gap)*2,width-16*u,h,()=>{this.modeMenuOpen=false;this.localMode=!this.localMode;this.worldMode=false;if(this.localMode){this.layer=layerFor(this.current);this.waypointChapter=chapterForArea(this.current);}this.reset();this.build();},this.localMode);
 }
 private renderSelection():void{
  this.selectionView?.dispose();this.selectionView=null;const frame=this.mapFrame;
  let selection=this.embedded?.selection;if(!frame||!selection)return;
  // The rail owns map travel. Never leave a second button targeting the
  // previous journal entry after the player picks a different destination.
  if(!riverArea(this.current)&&(selection.action?.startsWith('map-travel:')||
     !this.localMode&&!this.focused&&this.selected===this.waypoint)){
   const point=AREAS[this.waypoint];
   selection=point?{label:point.name,detail:T('map.waypoints')+' · '+LAYERS[layerFor(point.id)].name}:{label:T('map.unlockHint')};
  }
  const u=this.unit,gap=D.interaction.gapLogical*u,height=this.controlH;
  const width=Math.max(1,this.mapW-height*3-3*gap);
  const view=UI.place(frame,new GComponent(),'MapSelection',0,this.mapH-height,width,height);this.selectionView=view;
  const busy=this.hud.mapTravel.busy,action=!!(selection.onAction&&selection.actionLabel),buttonW=this.railWidth;
  // The top Tasks tab has the same route. Prefer the target name on narrow screens.
  const details=!!selection.onDetail&&(!action||width>=2*buttonW+140*u||selection.detailAction!=='journal:mode:journal');
  let end=width;
  if(action){
   end-=buttonW;
   const enabled=selection.enabled!==false&&!busy;
   const button=this.compactAction(view,selection.action??'map:selection-action',selection.actionLabel!,end,0,buttonW,()=>{
    if(selection.enabled!==false&&!this.hud.mapTravel.busy)selection.onAction?.();
   },enabled);
   button.enabled=enabled;button.alpha=enabled?1:.55;end-=gap;
  }
  if(details){
   end-=buttonW;
   this.compactAction(view,selection.detailAction??'map:selection-detail',T('map.details'),end,0,buttonW,()=>selection.onDetail?.());
   end-=gap;
  }
  const textW=Math.max(1,end-4*u);
  this.text(view,selection.label,4*u,selection.detail?0:height/2-12*u,textW,24*u,D.typography.footer*u,GOLD);
  if(selection.detail)this.text(view,selection.detail,4*u,height/2,textW,22*u,D.typography.small*u,C.muted);
 }
 private riverList(parent:GComponent,w:number,points:{id:string;name:string}[],choose:(id:string)=>void){
  const u=this.unit,h=this.mapH-28*u,rowH=journalRowHeight(h,u);
  UI.image(parent,'MapListRule',PREPARATION_SKINS.rule.asset,0,21*u,w,5*u,Color.WHITE);
  const host=this.hud.node('MapList',parent.node,w/2,-28*u-h/2,w,h);
  const viewport=this.hud.node('Viewport',host,0,0,w,h);
  viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
  const content=this.hud.node('Rows',viewport,0,h/2,w,Math.max(h,rowH*points.length));
  content.getComponent(UITransform)!.setAnchorPoint(.5,1);
  const scroll=host.addComponent(ScrollView);
  scroll.content=content;scroll.horizontal=false;scroll.cancelInnerEvents=true;scroll.elastic=false;
  host.on(ScrollView.EventType.SCROLL_ENDED,()=>this.alignList(scroll,rowH,h,points.length*rowH));
  points.forEach(({id,name},i)=>{
   const row=this.hud.node((parent===this.waypointRail?'map:river:':'map:site:')+id,content,0,-(i+.5)*rowH,w,rowH);
   const button=row.addComponent(Button);button.transition=Button.Transition.NONE;
   const label=this.hud.text(row,fitRpgLine(name,w-10*u,13*u),0,0,w-10*u,13*u,F.color('text.preparation'),rowH);
   applyRpgFont(label);
   row.on(Button.EventType.CLICK,()=>{if(!scroll.isScrolling()&&!scroll.isAutoScrolling())choose(id);});
  });
 }
 private selectRiverSite(id:string){
  const site=AREAS[this.current].objects.find(o=>o.id===id);if(!site)return;
  this.selectedPoi=id;this.localMark=null;this.updateLocalMark();
  this.pan={x:-site.x*this.mapScale*this.zoom,y:-site.z*this.mapScale*this.zoom};
  this.transform();
  this.embedded?.onSelectPoint?.({area:this.current,point:{x:site.x,z:site.z},objectId:id,label:site.label});
 }
 private renderWaypointRail():void{
  const options=this.embedded,surface=this.surface;if(!options||!surface)return;this.waypointRail?.dispose();
  const u=this.unit,w=this.railWidth,h=this.mapH,side=UI.place(surface,new GComponent(),'MapWaypointRail',options.width-w,0,w,h);this.waypointRail=side;
  UI.fill(side,'WaypointDivider',-4*u,0,u,h,new Color(C.line.r,C.line.g,C.line.b,100));
  if(riverArea(this.current)){
   const gates=riverPassages(this.current);
   this.text(side,gates.length?'传送阵':'出入口',4*u,0,w-4*u,23*u,15*u,GOLD);
   // Keep distinct landings to the same district independently selectable.
   const rows=gates.map(({site,region})=>{
    const same=gates.filter(g=>g.region===region);
    const suffix=same.length>1?' '+(same.findIndex(g=>g.site===site)+1):'';
    return {id:site,name:expeditionNames[region]+suffix};
   });
   if(!rows.length){
    for(const door of AREAS[this.current].objects){
     if(door.id==='out'||door.id==='down')rows.push({id:door.id,name:door.label});
    }
   }
   this.riverList(side,w,rows,id=>this.selectRiverSite(id));
   return;
  }
  options.onChapter?.(this.waypointChapter);
  this.chapterButton(side,0,0,w);
  const points=this.destinations();
  if(!points.some(point=>point.id===this.waypoint))this.waypoint=points.find(point=>point.area!==this.current)?.id??points[0]?.id??'';
  const destination=AREAS[this.waypoint],status=destination?this.game.fastTravelAvailability(destination):{available:false,reason:T('map.select')},busy=this.hud.mapTravel.busy,note=this.hud.mapTravel.error||(busy?T('map.busy'):!status.available&&destination?status.reason:'');
  const gap=5*u,listY=this.controlH+gap,noteH=note?36*u:0;
  const listH=Math.max(31*u,h-listY-this.controlH-gap-noteH);
  this.waypointList(side,points,0,listY,w,listH);
  if(note){const message=this.text(side,note,4*u,h-this.controlH-8*u-noteH,w-8*u,noteH,12*u,this.hud.mapTravel.error?F.color('state.failure'):C.muted,true);message.name='MapTravelStatus';message.singleLine=false;message.text=note;}
  const travel=this.compactAction(side,'map:travel',busy?T('map.busy'):T('map.compactTravel'),0,h-this.controlH,w,()=>{const current=AREAS[this.waypoint];if(current&&!this.hud.mapTravel.busy&&this.game.fastTravelAvailability(current).available)this.hud.actions.click('map-travel:'+this.waypoint);},status.available&&!busy);travel.enabled=!!destination&&status.available&&!busy;travel.alpha=travel.enabled?1:.55;
 }
 private alignList(scroll:ScrollView,rowH:number,viewH:number,contentH:number):number{
  const offset=scroll.getScrollOffset().y,aligned=alignedMapOffset(offset,rowH,viewH,contentH);
  if(Math.abs(aligned-offset)>.01)scroll.scrollToOffset(new Vec2(0,aligned),0);
  return aligned;
 }
 private waypointList(side:GComponent,points:Waypoint[],x:number,listY:number,w:number,listH:number):void{
  const u=this.unit,rowH=journalRowHeight(listH,u);
  const contentH=Math.max(listH,points.length*rowH),rowW=w-(contentH>listH+u?5*u:0);
  const index=points.findIndex(point=>point.id===this.waypoint);
  if(index>=0)this.listOffset=revealJournalRow(this.listOffset,index*rowH,rowH,listH);
  const content=RpgPanel.scroll(this.hud,side.node,x+rowW/2,-listY-listH/2,rowW,listH,contentH,u);
  const viewport=content.parent!,host=viewport.parent!,scroll=host.getComponent(ScrollView)!;
  const prefix=this.embedded?'MapWaypoint':'Waypoint';
  host.name=prefix+'Scroll';viewport.name=prefix+'Viewport';content.name=prefix+'Content';scroll.elastic=false;
  points.forEach((point,i)=>{
   const selected=point.id===this.waypoint,current=point.area===this.current;
   const row=this.hud.node('map:waypoint:'+point.id,content,0,-(i+.5)*rowH,rowW,rowH);
   if(selected)UiSkin.goldRowFrame(row,rowW,rowH-3*u);
   const button=row.addComponent(Button);button.transition=Button.Transition.NONE;button.interactable=!this.hud.mapTravel.busy;
   ButtonSurface.attach(row,{width:rowW-4*u,height:rowH-4*u,radius:3*u,overlay:true,after:row.children[0]});
   const textW=rowW-12*u-(current?13*u:0);
   const label=this.hud.text(row,fitMapLocation(point.name,textW,13*u),current?6.5*u:0,0,textW,13*u,selected?GOLD:current?CYAN:C.ink,rowH);
   label.fontFamily='SimSun';applyRpgFont(label);
   if(current)this.hud.text(row,'◆',-rowW/2+11*u,0,12*u,10*u,CYAN,rowH);
   row.on(Button.EventType.CLICK,()=>{if(scroll.isScrolling()||scroll.isAutoScrolling()||this.hud.mapTravel.busy)return;this.listOffset=scroll.getScrollOffset().y;this.selectWaypoint(point.id);});
  });
  if(!points.length)this.text(side,T('map.compactEmpty'),x+4*u,listY+8*u,w-8*u,48*u,12*u,C.muted,true);
  this.listOffset=alignedMapOffset(this.listOffset,rowH,listH,contentH);scroll.scrollToOffset(new Vec2(0,this.listOffset),0);
  host.on(ScrollView.EventType.SCROLL_ENDED,()=>{this.listOffset=this.alignList(scroll,rowH,listH,contentH);});
 }
 private button(parent:GComponent,name:string,title:string,x:number,y:number,w:number,h:number,run:()=>void,active=false,gold=false){
  const button=UI.button(parent,name,title,x,y,w,h,()=>{if(!this.hud.mapTravel.busy)this.later(run);},false,this.font);
  for(const key of ['QuietBronze','ActiveTeal','Selected']){const child=button.getChild(key);if(child)child.visible=false;}
  const faceH=this.embedded?Math.min(h,D.footer.buttonHeight*this.unit):h;
  const faceW=this.embedded&&w===this.controlH?faceH:w;
  const skin=active?'rpg-selection-frame-v3':PREPARATION_SKINS[gold?'button-gold':'button-dark'].asset;
  const art=UI.image(button,'EquipmentButton',skin,(w-faceW)/2,(h-faceH)/2,faceW,faceH,Color.WHITE,true);button.setChildIndex(art,0);
  const label=button.getTextField();label.color=gold?C.dark:active?GOLD:F.color('text.preparation');label.setPosition(0,0);label.setSize(w,h);label.autoSize=AutoSizeType.None;label.text=fitRpgLine(title,w-4*this.unit,this.font);const native=label.node.getComponent(Label);if(native)applyRpgFont(native);return button;
 }
 private tab(parent:GComponent,name:string,title:string,x:number,y:number,w:number,run:()=>void,active:boolean):void{
  const tab=this.button(parent,name,title,x,y,w,this.controlH,run,active);
  tab.getChild('EquipmentButton').visible=false;
  if(active)UI.image(tab,'ActiveUnderline','rpg-active-rule-v4',0,this.controlH-6*this.unit,w,6*this.unit,Color.WHITE);
 }
 private destinations():Waypoint[]{return this.game?chapterWaypoints(this.game.state.flags,AREAS,this.waypointChapter):[];}
 private chapterButton(side:GComponent,x:number,y:number,w:number):void{
  const title=T('map.chapter',{chapter:this.waypointChapter}),size=13*this.unit;
  const button=this.compactAction(side,'map:chapters','',x,y,w,()=>this.chapterPicker());
  const label=button.getTextField();label.fontSize=size;
  label.text=fitRpgLine(title,w-18*this.unit,size)+' ▾';
 }
 private chapterPicker(){
  const parent=this.surface;if(!parent)return;
  const u=this.unit,h=this.controlH,gap=8*u,w=Math.min(230*u,parent.width-2*gap);
  const dismiss=UI.place(parent,new GComponent(),'map:chapters:dismiss',0,0,parent.width,parent.height);
  dismiss.opaque=true;dismiss.onClick(()=>this.later(()=>dismiss.dispose()));
  const picker=UI.panel(dismiss,'MapChapterPicker',parent.width-w-gap,0,w,gap+PLAYABLE_CHAPTERS.length*(h+gap),C.panel);
  PLAYABLE_CHAPTERS.forEach((chapter,i)=>{
   const points=chapterWaypoints(this.game.state.flags,AREAS,chapter.id);
   this.button(picker,'map:chapter:'+chapter.id,T('map.chapterChoice',{chapter:chapter.id,name:chapter.name,count:points.length}),
    gap,gap+i*(h+gap),w-2*gap,h,()=>{
     this.waypointChapter=chapter.id;this.listOffset=0;
     this.waypoint=points.find(p=>p.area!==this.current)?.id??points[0]?.id??'';
     this.localMode=false;this.worldMode=false;this.layer=layerFor(this.waypoint||chapter.arena);
     this.selected=this.waypoint;this.focused=undefined;this.selectedPoi='player';this.hud.mapTravel.error='';this.reset();this.build();
    },this.waypointChapter===chapter.id);
  });
 }
 private selectWaypoint(id:string):void{this.hud.actions.previewTravel?.(id);this.focused=undefined;this.waypointChapter=chapterForArea(id);this.waypoint=id;this.selected=id;this.localMode=false;this.worldMode=false;this.layer=layerFor(id);this.hud.mapTravel.error='';this.reset();this.build();this.zoom=Math.max(this.zoom,1.5);const p=this.position(id);this.pan={x:(this.fieldW/2-p.x)*this.zoom,y:(this.fieldH/2-p.y)*this.zoom};this.transform();}
 /** On resume the player may still be looking at a different region or the world. */
 resumeIllustration(game:GameSession):string|undefined{
  if(this.game!==game)return;
  if(this.current!==game.state.area)return regionIllustration(game.state.area);
  if(this.worldMode)return 'atlas/world';
  if(!this.localMode)return 'atlas/'+LAYERS[this.layer].image;
 }
 openRegion(area:string):void{
  this.waypointChapter=chapterForArea(area);this.waypoint='';this.listOffset=0;
  this.layer=layerFor(area);this.worldMode=false;this.localMode=riverArea(area)||!!visitFor(area);
  this.selected=area.startsWith('S01-T')?'S01':area;this.marked='';this.focused=undefined;
  this.focusRequest='';this.focusPending=false;this.focusZoomNeeded=false;this.regionMenuOpen=false;this.modeMenuOpen=false;
  this.reset();
 }
 private reset():void{this.zoom=1;this.pan={x:0,y:0};this.needsFit=true;}
 private regionMenu(parent:GComponent,x:number,y:number,w:number):void{
  const width=this.embedded?this.mapW:this.hud.width,height=this.embedded?this.mapH:this.hud.height,u=this.unit,gap=8*u,pad=8*u;
  const dismiss=UI.place(parent,new GComponent(),'map:regions:dismiss',0,0,width,height);dismiss.opaque=true;dismiss.onClick(()=>this.later(()=>{this.regionMenuOpen=false;if(this.embedded)this.refreshEmbeddedMenus();else this.build();}));
  const room=this.embedded?this.fieldHeight:height;
  const maxRows=Math.max(1,Math.min(this.embedded?3:LAYERS.length,Math.floor((room-pad*2+gap)/(this.controlH+gap))));
  const columns=Math.ceil(LAYERS.length/maxRows),rows=Math.ceil(LAYERS.length/columns);
  const itemW=Math.min(this.embedded?D.footer.buttonWidth*u:w,(width-4*pad-(columns-1)*gap)/columns);
  const pickerW=columns*itemW+(columns-1)*gap+pad*2,pickerH=rows*this.controlH+(rows-1)*gap+pad*2;
  const picker=UI.panel(parent,'MapRegionPicker',Math.max(pad,Math.min(x,width-pickerW-pad)),Math.max(0,Math.min(y,room-pickerH-pad)),pickerW,pickerH,C.panel);
  LAYERS.forEach((layer,index)=>this.button(picker,'map:layer:'+layer.id,layer.name,pad+index%columns*(itemW+gap),pad+Math.floor(index/columns)*(this.controlH+gap),itemW,this.controlH,()=>{
   this.localMode=false;this.worldMode=false;this.layer=index;this.syncWaypointChapter();this.selected='';this.regionMenuOpen=false;this.reset();
   if(this.embedded)this.build();else this.show(this.game,this.visited);
  },!this.localMode&&this.layer===index));
 }
 private legend(parent:GComponent,x:number,y:number,w:number,h:number):void{
  const u=this.unit,panel=UI.panel(parent,'MapLegend',x,y,w,h,C.panel),rows:[string,Color,string][]=[['◆',CYAN,T('legend.player')],['rune',C.purple,T('legend.waypoint')],['○',CYAN,T('legend.exit')],['◇',GOLD,T('legend.quest')],['●',GREEN,T('legend.npc')],['⚑',GOLD,T('legend.mark')]];
  const line=(h-16*u)/rows.length;
  rows.forEach(([symbol,color,text],i)=>{if(symbol==='rune'){const icon=UI.place(panel,new AtlasGraph(),'WaypointLegend',12*u,8*u+i*line+(line-18*u)/2,18*u,18*u);icon.touchable=false;this.exitRune(icon);}else this.text(panel,symbol,8*u,8*u+i*line,28*u,line,this.font,color,true);this.text(panel,text,38*u,8*u+i*line,w-44*u,line,12*u,C.ink);});
 }
 private get fieldHeight(){return this.embedded?Math.max(1,this.mapH-this.controlH-3*this.unit):this.mapH;}
 private createField(viewport:GComponent):void{
  const area=AREAS[this.current];
  const size=mapFieldSize(this.mapW,this.fieldHeight,this.localMode?area.width:1536,this.localMode?area.depth:1024);
  this.fieldW=size.width;this.fieldH=size.height;this.mapScale=size.scale;
  if(this.needsFit){
   this.zoom=1;this.needsFit=false;this.pan={x:0,y:0};
   if(this.localMode){
    const p=this.game.state.player;
    this.pan={x:-p.x*this.mapScale,y:p.z*this.mapScale*this.localZ};
   }else if(!this.worldMode){
    const anchor=this.selected||this.currentId();
    if(AREAS[anchor]&&layerFor(anchor)===this.layer){
     const p=this.position(anchor);this.pan={x:this.fieldW/2-p.x,y:this.fieldH/2-p.y};
    }
   }
  }
  const field=UI.place(viewport,new GComponent(),'MapField',0,0,this.fieldW,this.fieldH);this.field=field;field.opaque=true;field.draggable=true;
  if(this.worldMode){this.createWorld(field);}
  else if(this.localMode){
   const survey=this.hud.areaSurvey?.areaId===area.id?this.hud.areaSurvey:null;
   if(!survey?.frame){
    const floor=UI.place(field,new AtlasGraph(),'CoordinateTerrain',0,0,this.fieldW,this.fieldH);floor.touchable=false;Chart.drawTerrain(floor._content,area,this.mapScale,this.fieldW/2,-this.fieldH/2);
   }
   if(survey){
    const snapshot=UI.place(field,new GComponent(),'TerrainSnapshot',0,0,this.fieldW,this.fieldH);snapshot.touchable=false;
    survey.attach(snapshot.node,this.fieldW,this.fieldH,this.fieldW/2,-this.fieldH/2);
    if(riverArea(area.id)&&this.embedded){
     const edge=Math.max(1,this.unit),ink=new Color(159,126,72,211);
     UI.fill(field,'SurveyTop',0,0,this.fieldW,edge,ink).touchable=false;
     UI.fill(field,'SurveyBase',0,this.fieldH-edge,this.fieldW,edge,ink).touchable=false;
     UI.fill(field,'SurveyLeft',0,0,edge,this.fieldH,ink).touchable=false;
     UI.fill(field,'SurveyRight',this.fieldW-edge,0,edge,this.fieldH,ink).touchable=false;
    }
    if(survey!==this.lastSurvey){this.lastSurvey=survey;this.captureCount++;}
   }
   if(!riverArea(area.id)&&!visitFor(area.id)){
    const roofs=Chart.surveyedRoofs(area,this.game);
    const fog=UI.place(field,new AtlasGraph(),'UnexploredFog',0,0,this.fieldW,this.fieldH);fog.touchable=false;Chart.drawFog(fog._content,area,this.mapScale,this.fieldW/2,-this.fieldH/2,this.game,regionalSite(area.id)?Chart.regionalFog:1,roofs);
   }
   for(const poi of this.pois())this.localPin(field,poi);
   if(this.localMark)this.localPin(field,{id:'custom',label:'自定标记',detail:'探索用标记',point:this.localMark,kind:'quest'},true);
   field.onClick((event:FUIEvent)=>{if(this.dragged)return;const p=field.globalToLocal(event.pos.x,event.pos.y),point={x:(p.x-this.fieldW/2)/this.mapScale,z:(this.fieldH/2-p.y)/this.mapScale*this.localZ};if(Math.abs(point.x)>area.width/2||Math.abs(point.z)>area.depth/2)return;
    if(riverArea(area.id)){
     const site=area.objects.reduce<AreaDef['objects'][number]|undefined>((best,o)=>{
      const d=Math.hypot(o.x-point.x,o.z-point.z);
      return d*this.mapScale*this.zoom<=this.controlH/2&&(!best||d<Math.hypot(best.x-point.x,best.z-point.z))?o:best;
     },undefined);
     if(site){this.selectRiverSite(site.id);return;}
    }
    this.localMark=point;this.selectedPoi='custom';this.waypoint='';if(this.embedded){this.closeMarkerPicker();this.updateLocalMark();this.transform();this.embedded.onSelectPoint?.({area:this.current,point:{...point},label:'自定标记'});return;}this.later(()=>this.build());});
  }else{
   UI.image(field,'TerrainIllustration','atlas/'+LAYERS[this.layer].image,0,0,this.fieldW,this.fieldH,Color.WHITE);
   const areas=this.areas(),known=areas.filter(a=>this.known(a.id));
   if(known.length<areas.length)this.atlasFog(field,known.map(a=>{
    const p=this.position(a.id);return {x:p.x/this.fieldW,y:p.y/this.fieldH};
   }),false);
   const roads=UI.place(field,new AtlasGraph(),'RoadOverlay',0,0,this.fieldW,this.fieldH);roads.touchable=false;const rg=roads._content;rg.lineWidth=1.7;rg.strokeColor=new Color(C.line.r,C.line.g,C.line.b,160);
   for(const[a,b]of this.edges())if(this.known(a)&&this.known(b))this.drawConnection(roads,a,b);
   const route=this.route();rg.lineWidth=3;rg.strokeColor=C.route;for(let i=1;i<route.length;i++)if(this.known(route[i-1])&&this.known(route[i]))this.drawConnection(roads,route[i-1],route[i]);
   for(const a of known)this.worldPin(field,a);
   for(const point of this.destinations()){
    const room=point.area===this.selected&&(visitParent(point.area)||dungeonPlan(point.area));
    if(room&&layerFor(point.area)===this.layer||/^S\d\d-/.test(point.area)&&this.layer===0)this.worldPin(field,AREAS[point.area]);
   }
  }
  field.on(FUIEvent.TOUCH_BEGIN,()=>{this.dragged=false;});field.on(FUIEvent.DRAG_START,()=>{this.dragged=true;});field.on(FUIEvent.DRAG_MOVE,()=>{this.pan={x:field.x-(this.mapW-this.fieldW*this.zoom)/2,y:field.y-(this.fieldHeight-this.fieldH*this.zoom)/2};});viewport.on(FUIEvent.MOUSE_WHEEL,(event:FUIEvent)=>{event.propagationStopped=true;if(event.mouseWheelDelta)this.scale(event.mouseWheelDelta>0?1.15:1/1.15);});
 }
 // River plan images are authored with -Z at the top, including the rooms.
 private get localZ(){return riverArea(this.current)||visitFor(this.current)?-1:1;}
 private pois():Poi[]{
  const area=AREAS[this.current],game=this.game,p=game?.state.area===area.id?game.state.player:area.spawn;const result:Poi[]=[{id:'player',label:'拉斐尔',detail:'队伍当前位置',point:p,kind:'player'}];
  if(riverArea(area.id)){
   const gates=riverPassages(area.id);
   for(const o of area.objects)result.push({id:o.id,label:o.label,point:o,detail:o.description,kind:gates.some(g=>g.site===o.id)?'exit':'quest'});
   return result;
  }
  const markedHouses=new Set<string>();
  for(const e of playableExits(area)){
   if(!Chart.exitRevealed(area.id,e,game))continue;
   const destination=AREAS[e.to]?.name??e.to;
   if(e.visit){
    result.push({id:'exit:'+e.id,label:e.label,detail:e.label,point:e,kind:'exit',destination,doorway:true});
    continue;
   }
   if(e.doorway){
    if(area.id==='S01'&&markedHouses.has(e.to))continue;
    markedHouses.add(e.to);
    const n=e.doorway.direction,side=n.x>0?'东门':n.x<0?'西门':n.z>0?'北门':'南门';
    const label=dungeonPlan(e.to)||dungeonPlan(area.id)?e.label:area.id==='S01'?destination:side+' · '+destination;
    result.push({id:'exit:'+e.id,label,detail:'沿门槛步行通往'+destination+'。',point:e,kind:'exit',destination:label,doorway:true});
    continue;
   }
   const entry=UNDERGROUND_ACCESS[e.id];
   if(entry){
    const blocked=game?.exitRequirement(e),label=entry.name+' · '+destination;
    result.push({id:'exit:'+e.id,label,destination:label,detail:blocked??entry.way,point:e,kind:'exit',locked:!!blocked});
    continue;
   }
   const locked=!!game?.exitRequirement(e);result.push({id:'exit:'+e.id,label:destination,detail:`${locked?`需要 Lv${e.requiredLevel??1}；`:'等级已满足，可自由通行；'}请前往现场${locked?'查看通行条件':sys.isMobile?'点交互进入目的地':'按 F 进入目的地'}。`,point:e,kind:'exit',destination,locked});
  }
  for(const o of area.objects){if(game&&!game.interactionVisible(o)||!Chart.revealed(area.id,o))continue;const kind=visitFor(area.id)&&['inspect','treasure_clue','treasure_chest'].includes(o.action)?'quest':Chart.kind(o);if(kind==='place')continue;
   const merchantKnown=!!o.merchant&&!!game?.state.discoveredMerchants.includes(o.merchant);
   const detail=kind==='checkpoint'?'已发现的休整点；请前往现场休整。':merchantKnown?'已发现的商人；请前往现场交谈，查看本趟余货。':kind==='quest'?'已发现的任务地点；请前往现场交谈或调查。':'已发现的人物；请前往现场交谈。';
   result.push({id:o.id,label:o.label,detail,point:o,kind});
  }return result;
 }
 private localPin(parent:GComponent,poi:Poi,custom=false):void{
  const x=this.fieldW/2+poi.point.x*this.mapScale,y=this.fieldH/2-poi.point.z*this.mapScale*this.localZ,size=poi.doorway?this.controlH:sys.isMobile?Math.max(84,this.controlH):48,color=poi.doorway?GOLD:F.color(poi.kind==='exit'?'map.exit':poi.kind==='player'?'map.player':poi.kind==='npc'||poi.kind==='checkpoint'?'map.ally':'map.task');
  const marker=UI.place(parent,new GComponent(),'map:place:'+poi.id,x,y,size,size);marker.setPivot(.5,.5,true);marker.opaque=true;const icon=UI.place(marker,new AtlasGraph(),'MarkerIcon',size/2-7,size/2-7,14,14);icon.touchable=false;
  if(riverArea(this.current)){
   marker.touchable=false;const r=(poi.kind==='exit'?9:poi.kind==='player'?7:4)*this.unit;
   icon.setSize(2*r,2*r);icon.setPosition(size/2-r,size/2-r);
   if(poi.kind==='exit')this.exitRune(icon);
   else icon.drawRegularPolygon(this.unit,C.dark,poi.kind==='player'?CYAN:GOLD,4,0);
   if(custom)this.text(marker,'⚑',size/2-12,size/2-18,24,32,this.font,GOLD,true);
   return;
  }
  if(poi.doorway){icon.visible=false;this.legendGlyph(marker,'exit',size/2-10,size/2-10,20,color);}
  else if(poi.kind==='exit'){icon.name='ExitRuneIcon';icon.node.name=icon.name;icon.setPosition(size/2-15,size/2-15);icon.setSize(30,30);this.exitRune(icon,poi.locked);}
  else if(poi.kind==='merchant'){icon.visible=false;this.legendGlyph(marker,'merchant',size/2-12,size/2-12,24,color);}
  else if(poi.kind==='npc')icon.drawEllipse(1,C.dark,color);else icon.drawRegularPolygon(1.5,poi.kind==='player'?C.ink:color,poi.kind==='player'?CYAN:C.dark,4,0);
  if(poi.id===this.selectedPoi){const ring=UI.place(marker,new AtlasGraph(),'SelectedRing',size/2-12,size/2-12,24,24);ring.drawEllipse(1,color,Color.TRANSPARENT);ring.touchable=false;}
  if(custom)this.text(marker,'⚑',size/2-12,size/2-18,24,32,this.font,GOLD,true);
  if(poi.kind==='exit'&&(!poi.doorway||poi.id===this.selectedPoi)){
   const width=Math.max(140,Math.min(sys.isMobile?300:230,(poi.destination?.length??6)*this.font+24)),height=this.font+12,dx=Math.max(width/2+4,Math.min(this.fieldW-width/2-4,x))-x,below=y+24+height<this.fieldH;
   const labelX=(size-width)/2+dx,labelY=below?size/2+22:size/2-22-height;
   UI.fill(marker,'ExitNameBacking',labelX-3,labelY-2,width+6,height+4,new Color(16,11,26,242));const text=this.text(marker,poi.destination??poi.label,labelX,labelY,width,height,this.font,poi.locked?C.purple:C.route,true);text.name='ExitDestinationName';text.node.name=text.name;text.touchable=false;
  }
  marker.onClick((event:FUIEvent)=>{event.propagationStopped=true;if(this.dragged)return;this.selectedPoi=poi.id;this.waypoint='';if(this.embedded){if(poi.id==='custom')this.embedded.onSelectPoint?.({area:this.current,point:{...poi.point},label:'自定标记'});else this.embedded.onSelectArea?.(this.current);return;}this.later(()=>this.build());});
 }
 private exitRune(icon:GGraph,locked=false):void{
  const g=icon._content,x=icon.width/2,y=-icon.height/2,r=Math.min(icon.width,icon.height)*.32,ink=new Color(16,11,26),purple=locked?new Color(196,165,237,165):C.purple,cyan=locked?new Color(131,205,230,155):C.route;
  g.strokeColor=ink;g.lineWidth=5;g.circle(x,y,r);g.stroke();g.strokeColor=purple;g.lineWidth=2;g.circle(x,y,r);g.stroke();
  g.strokeColor=cyan;g.fillColor=ink;g.lineWidth=1.8;g.moveTo(x,y+r*.57);g.lineTo(x+r*.48,y);g.lineTo(x,y-r*.57);g.lineTo(x-r*.48,y);g.close();g.fill();g.stroke();
  for(let index=0;index<4;index++){const angle=index*Math.PI/2;g.moveTo(x+Math.cos(angle)*(r-1.6),y+Math.sin(angle)*(r-1.6));g.lineTo(x+Math.cos(angle)*(r+2.5),y+Math.sin(angle)*(r+2.5));}g.stroke();
 }
 private updateTaskMarkers():void{
  const options=this.embedded,field=this.field;if(!options||!field||field.isDisposed)return;
  const signature=JSON.stringify([this.localMode,this.worldMode,this.layer,this.focused?.area,this.focused?.entryId,this.focused?.markerId,this.focused?.regionOnly,this.focused&&this.known(this.focused.area),options.markers.map(marker=>[marker.id,marker.entryId,marker.area,marker.point?.x,marker.point?.z,marker.label,this.known(marker.area)])]);if(signature===this.tasksSignature)return;this.tasksSignature=signature;this.closeMarkerPicker();
  for(const pin of this.taskPins.keys())if(!pin.isDisposed)pin.dispose();this.taskPins.clear();field.getChild('map:focus-region')?.dispose();if(this.worldMode)return;
  this.regionFocusHint(field);
  const buckets=new Map<string,MapTaskMarker[]>();
  for(const marker of options.markers){
   const area=AREAS[marker.area];if(!area||!playableArea(area.id)||!this.known(area.id))continue;
   if(this.localMode&&(area.id!==this.current||!marker.point||!Number.isFinite(marker.point.x)||!Number.isFinite(marker.point.z)||!Chart.revealed(area.id,marker.point,this.game)))continue;
   if(!this.localMode&&layerFor(area.id)!==this.layer)continue;
   const key=this.localMode?`${marker.point!.x.toFixed(2)},${marker.point!.z.toFixed(2)}`:area.id,group=buckets.get(key)??[];if(!group.some(item=>item.id===marker.id))group.push(marker);buckets.set(key,group);
  }
  for(const group of buckets.values()){
   const marker=group[0],p=this.localMode?{x:this.fieldW/2+marker.point!.x*this.mapScale,y:this.fieldH/2-marker.point!.z*this.mapScale}:this.position(marker.area),size=this.controlH,selected=group.some(item=>this.focused?.markerId?item.id===this.focused.markerId:item.entryId===this.focused?.entryId);
   const pin=UI.place(field,new GComponent(),'map:task:'+group.map(item=>item.id).join(','),p.x,p.y,size,size);pin.setPivot(.5,.5,true);pin.opaque=true;
   const icon=UI.place(pin,new AtlasGraph(),'TaskMarker',size/2-10*this.unit,size/2-10*this.unit,20*this.unit,20*this.unit);icon.touchable=false;icon.drawRegularPolygon(2,selected?CYAN:GOLD,C.dark,4,0);
   if(selected){const ring=UI.place(pin,new AtlasGraph(),'SelectedTask',size/2-16*this.unit,size/2-16*this.unit,32*this.unit,32*this.unit);ring.touchable=false;ring.drawEllipse(1.5,CYAN,Color.TRANSPARENT);}
   if(group.length>1){const count=this.text(pin,String(group.length),size/2+7*this.unit,size/2-21*this.unit,22*this.unit,22*this.unit,13*this.unit,GOLD,true);count.touchable=false;}
   pin.onClick((event:FUIEvent)=>{event.propagationStopped=true;if(!this.dragged)this.later(()=>this.chooseTaskMarkers(group));});this.taskPins.set(pin,group);
  }
 }
 private regionFocusHint(field:GComponent):void{
  const target=this.focused;if(!target||this.localMode||!target.regionOnly&&this.known(target.area))return;
  const area=AREAS[target.area];if(!area||!playableArea(area.id)||layerFor(area.id)!==this.layer)return;
  // A journal reference supplies only an approximate region, never a discovered POI.
  const region=AREAS[area.id.startsWith('S')?area.id.slice(0,3):area.id]??area,p=this.position(region.id),u=this.unit;
  const hint=UI.place(field,new GComponent(),'map:focus-region',p.x,p.y,1,1);hint.touchable=false;
  const ring=UI.place(hint,new AtlasGraph(),'RegionFocusRing',-30*u,-30*u,60*u,60*u);ring.touchable=false;ring.drawEllipse(2*u,GOLD,new Color(C.dark.r,C.dark.g,C.dark.b,80));
  if(!target.regionOnly){const question=this.text(hint,'?',-15*u,-22*u,30*u,42*u,24*u,GOLD,true);question.touchable=false;}
  const label=this.text(hint,target.regionOnly?T('map.searchRegion',{name:region.name}):region.name+' · 尚未探索',-100*u,p.y+66*u>this.fieldH?-66*u:36*u,200*u,30*u,13*u,GOLD,true);label.touchable=false;
 }
 private updateLocalMark():void{
  if(!this.embedded||!this.surface||!this.field)return;
  const frame=this.mapFrame??this.surface;this.field.getChild('map:place:custom')?.dispose();frame.getChild('map:clear-mark')?.dispose();
  if(!this.localMode||!this.localMark)return;
  this.localPin(this.field,{id:'custom',label:'自定标记',detail:'探索用标记',point:this.localMark,kind:'quest'},true);
  this.compactAction(frame,'map:clear-mark',T('map.unmark'),8*this.unit,0,this.railWidth,()=>{this.localMark=null;this.selectedPoi='player';this.updateLocalMark();this.transform();this.embedded?.onClearPoint?.();});
 }
 private chooseTaskMarkers(markers:readonly MapTaskMarker[],page=0):void{
  const options=this.embedded,parent=this.mapFrame??this.surface;if(!options||!parent||parent.isDisposed)return;const entries=Array.from(new Map(markers.map(marker=>[marker.id,marker])).values());if(!entries.length)return;
  this.closeMarkerPicker();if(entries.length===1){options.onSelectMarker(entries[0].entryId,entries[0].id);return;}
  const u=this.unit,h=this.controlH,gap=8*u,width=Math.min(this.mapW-16*u,300*u),header=30*u,rows=Math.max(1,Math.floor((this.mapH-24*u-header-h-gap)/(h+gap))),pages=Math.ceil(entries.length/rows),index=Math.max(0,Math.min(page,pages-1)),visible=entries.slice(index*rows,(index+1)*rows),height=header+16*u+visible.length*(h+gap)+(pages>1?h+gap:0);
  const dismiss=UI.place(parent,new GComponent(),'TaskMarkerDismiss',0,0,this.mapW,this.mapH);dismiss.opaque=true;dismiss.onClick(()=>this.closeMarkerPicker());this.markerDismiss=dismiss;
  const panel=UI.panel(parent,'TaskMarkerPicker',(this.mapW-width)/2,Math.max(4*u,(this.mapH-height)/2),width,height,C.panel,false);this.markerPicker=panel;
  this.text(panel,`此处目标 · ${entries.length}`,8*u,4*u,width-16*u,header,14*u,GOLD);
  visible.forEach((entry,row)=>this.button(panel,'map:task-select:'+entry.id,entry.label,8*u,header+8*u+row*(h+gap),width-16*u,h,()=>{this.closeMarkerPicker();this.embedded?.onSelectMarker(entry.entryId,entry.id);}));
  if(pages>1){const y=height-h-8*u,w=(width-24*u)/2;const previous=this.button(panel,'map:task-previous','上一页',8*u,y,w,h,()=>this.chooseTaskMarkers(entries,index-1));previous.enabled=index>0;const next=this.button(panel,'map:task-next','下一页',16*u+w,y,w,h,()=>this.chooseTaskMarkers(entries,index+1));next.enabled=index<pages-1;}
 }
 private drawConnection(roads:GGraph,from:string,to:string){
  const g=roads._content,a=this.position(from),b=this.position(to);
  const forward=from<to,turns=ATLAS_ROADS[forward?from+'|'+to:to+'|'+from];
  g.moveTo(a.x,-a.y);
  if(turns)for(let i=0;i<turns.length;i++){
   const [x,y]=turns[forward?i:turns.length-1-i];g.lineTo(x*this.fieldW/768,-y*this.fieldH/512);
  }
  g.lineTo(b.x,-b.y);g.stroke();
 }
 private position(id:string):XY{
  const atlasId=visitParent(id)??dungeonPlan(id)?.parent??(id.startsWith('S01-T')?'S01':id),site=regionalSite(atlasId);
  const door=atlasId!==id?AREAS[atlasId].exits.find(exit=>exit.to===id):undefined;
  const point=site?atlasPosition(site,door??(atlasId==='S01'?AREAS.S01.spawn:{x:0,z:0})):CAMPAIGN_ATLAS[atlasId]??AREAS[id].atlas;
  return {x:point.x*this.fieldW/100,y:(1-point.z/100)*this.fieldH};
 }
 private worldPin(parent:GComponent,area:AreaDef):void{
  const waypoint=waypointUnlocked(this.game.state.flags,area),p=this.position(area.id),known=this.known(area.id),current=area.id===this.currentId(),selected=area.id===this.selected,size=this.controlH,color=current?CYAN:selected?GOLD:known?C.ink:C.muted;
  const marker=UI.place(parent,new GComponent(),'map:place:'+area.id,p.x,p.y,size,size);marker.setPivot(.5,.5,true);marker.opaque=true;const icon=UI.place(marker,new AtlasGraph(),'MarkerIcon',size/2-9,size/2-9,18,18);icon.touchable=false;if(waypoint){icon.setPosition(size/2-13*this.unit,size/2-13*this.unit);icon.setSize(26*this.unit,26*this.unit);this.exitRune(icon);}else icon.drawRegularPolygon(1.5,color,C.dark,4,0);
  if(selected||current)this.placeCaption(marker,area.name,current,p.y);
  marker.onClick((event:FUIEvent)=>{event.propagationStopped=true;if(!this.dragged){if(this.embedded){this.selected=area.id;if(waypoint){this.hud.actions.previewTravel?.(area.id);this.waypointChapter=chapterForArea(area.id);this.waypoint=area.id;this.listOffset=0;}this.embedded.onSelectArea?.(area.id);return;}if(waypoint)this.later(()=>this.selectWaypoint(area.id));else{this.selected=area.id;this.waypoint='';this.later(()=>this.build());}}});
 }
 private placeCaption(marker:GComponent,name:string,current:boolean,y:number):void{
  const u=this.unit,size=this.controlH,width=Math.max(84*u,name.length*this.font+12*u);
  const top=y>this.fieldH*.6?size/2-this.font-24*u:size/2+14*u;
  const left=Math.max(size/2-marker.x*this.zoom,Math.min((size-width)/2,size/2+(this.fieldW-marker.x)*this.zoom-width));
  UI.fill(marker,'LabelBacking',left,top,width,this.font+6*u,new Color(C.dark.r,C.dark.g,C.dark.b,226));
  this.text(marker,name,left,top,width,this.font+6*u,this.font,current?CYAN:GOLD,true);
  if(current)this.text(marker,'◆',size/2-24*u,size/2-19*u,16*u,20*u,14*u,CYAN,true);
 }
 private atlasFog(field:GComponent,points:XY[],world:boolean):void{
  const {width,height,pixels}=atlasFogMask(points,world,this.fieldW,this.fieldH,this.unit);
  const overlay=UI.place(field,new GComponent(),world?'WorldUnknownFog':'WorldExplorationFog',0,0,this.fieldW,this.fieldH);
  overlay.touchable=false;
  const texture=new Texture2D();
  texture.reset({width,height,format:Texture2D.PixelFormat.RGBA8888});
  texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);
  texture.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
  texture.uploadData(pixels);
  const frame=new SpriteFrame();frame.packable=false;frame.texture=texture;
  const node=this.hud.node('AtlasFog',overlay.node,this.fieldW/2,-this.fieldH/2,this.fieldW,this.fieldH);
  const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.spriteFrame=frame;
  sprite.color=new Color(C.panel.r,C.panel.g,C.panel.b);
  node.once(Node.EventType.NODE_DESTROYED,()=>{frame.destroy();texture.destroy();});
 }
 private createWorld(field:GComponent):void{
  UI.image(field,'WorldIllustration','atlas/world',0,0,this.fieldW,this.fieldH,Color.WHITE);
  // The overview expresses regions. Exact local markers stay on authored regional atlases.
  const positions:Record<string,XY>={surface:{x:.22,y:.53},highlands:{x:.57,y:.27},riverbend:{x:.40,y:.73},undercity:{x:.26,y:.26},necropolis:{x:.70,y:.68}};
  const known=LAYERS.map((layer,i)=>({layer,i})).filter(({layer})=>Object.values(AREAS).some(area=>playableArea(area.id)&&layer.match(area.id)&&this.known(area.id)));
  this.atlasFog(field,known.map(({layer})=>positions[layer.id]),true);
  for(const {layer,i}of known){const p=positions[layer.id],size=this.controlH,marker=UI.place(field,new GComponent(),'map:place:region:'+layer.id,p.x*this.fieldW,p.y*this.fieldH,size,size);marker.setPivot(.5,.5,true);marker.opaque=true;const icon=UI.place(marker,new AtlasGraph(),'RegionRune',size/2-12*this.unit,size/2-12*this.unit,24*this.unit,24*this.unit);this.exitRune(icon);
   this.text(marker,layer.name,size/2-65*this.unit,size/2+16*this.unit,130*this.unit,24*this.unit,this.font,GOLD,true);
   marker.onClick(()=>this.later(()=>{if(this.dragged)return;this.layer=i;this.syncWaypointChapter();this.worldMode=false;this.reset();this.build();}));
  }
 }
 private controls(frame:GComponent):void{
  const u=this.unit,h=this.controlH,pad=8*u,y=this.mapH-h-8*u;
  this.button(frame,'map:regions',LAYERS[this.layer].name+' ▾',pad,6*u,132*u,h,()=>{this.regionMenuOpen=!this.regionMenuOpen;this.legendOpen=false;this.build();});
  if(this.embedded)this.button(frame,'map:world-toggle',this.worldMode?T('map.region'):T('map.world'),pad+140*u,6*u,74*u,h,()=>{this.worldMode=!this.worldMode;this.localMode=false;this.reset();this.build();},this.worldMode);
  if(!this.worldMode)this.button(frame,'map:local',this.localMode?T('map.region'):T('map.local'),this.mapW-96*u,6*u,88*u,h,()=>{this.localMode=!this.localMode;if(this.localMode){this.layer=layerFor(this.current);this.waypointChapter=chapterForArea(this.current);}this.reset();this.build();},this.localMode);
  this.button(frame,'map:legend',T('map.legend'),pad,y,52*u,h,()=>{this.legendOpen=!this.legendOpen;this.regionMenuOpen=false;this.build();},this.legendOpen);
  this.button(frame,'map:zoom-out','−',pad+60*u,y,h,h,()=>this.scale(.8));
  this.zoomLabel=this.text(frame,Math.round(this.zoom*100)+'%',pad+112*u,y,40*u,h,12*u,C.ink,true);
  this.button(frame,'map:zoom-in','+',pad+156*u,y,h,h,()=>this.scale(1.25));
  const locateX=this.mapW-76*u;
  if(this.mapW>=360*u)this.button(frame,'map:fit',T('map.fit'),locateX-60*u,y,52*u,h,()=>this.fit());
  this.button(frame,'map:locate',T('map.locate'),locateX,y,68*u,h,()=>this.locate());
  this.text(frame,this.worldMode?'':T('map.unknown'),8*u,this.mapH-h-32*u,this.mapW-16*u,20*u,11*u,C.muted);
 }
 private sidebar(parent:GComponent,x:number,y:number,w:number,h:number):void{
  const u=this.unit,pad=12*u,cw=w-pad*2,side=UI.panel(parent,'MapSidebar',x,y,w,h,C.panel,false);
  UI.image(side,'WaypointLeather','leather-inset-v8',0,0,w,h,Color.WHITE);UI.image(side,'WaypointFrame','rpg-selection-frame-v3',0,0,w,h,Color.WHITE,true);
  const points=this.destinations();this.chapterButton(side,pad,3*u,cw);
  const foot=h-102*u,listY=58*u,listH=Math.max(48*u,foot-listY-6*u),gap=8*u;
  this.waypointList(side,points,pad,listY,cw,listH);
  const destination=AREAS[this.waypoint],status=destination?this.game.fastTravelAvailability(destination):{available:false,reason:T('map.select')},busy=this.hud.mapTravel.busy;
  const selectedArea=AREAS[this.selected],poi=this.localMode?(this.selectedPoi==='custom'&&this.localMark?{id:'custom',label:T('legend.mark'),point:this.localMark}:this.selectedPoi!=='player'?this.pois().find(p=>p.id===this.selectedPoi):undefined):!this.worldMode&&!this.waypoint&&selectedArea&&this.known(selectedArea.id)?{id:selectedArea.id,label:selectedArea.name,point:selectedArea.spawn}:undefined,note=this.hud.mapTravel.error||(busy?T('map.busy'):poi?poi.label+' · '+T('map.discovered'):status.reason);
  UI.image(side,'TravelRule','rpg-footer-rule-v4',pad,foot,cw,5*u,Color.WHITE);
  this.text(side,note,pad,foot+6*u,cw,34*u,12*u,this.hud.mapTravel.error?F.color('state.failure'):C.muted,true);
  const travelWidth=poi&&this.localMode?(cw-gap)/2:cw,travel=this.button(side,'map:travel',poi?T('map.walk'):busy?T('map.busy'):destination?T('map.travel',{name:destination.name}):T('map.select'),pad,h-this.controlH-12*u,travelWidth,this.controlH,()=>{if(poi){const area=this.localMode?this.current:poi.id,exit=this.localMode?AREAS[area].exits.find(e=>'exit:'+e.id===poi.id):undefined;this.hud.actions.navigate({area,point:{...poi.point},label:poi.label,exitId:exit?.id});}else this.hud.actions.click('map-travel:'+this.waypoint);},false,true);
  travel.enabled=(!!poi||status.available)&&!busy;travel.alpha=travel.enabled?1:.55;
  if(poi&&this.localMode)this.button(side,'map:mark',this.localMark?T('map.unmark'):T('map.mark'),pad+travelWidth+gap,h-this.controlH-12*u,travelWidth,this.controlH,()=>{this.localMark=this.localMark?null:{...poi.point};if(!this.localMark)this.selectedPoi='player';this.build();});
 }
 private fit():void{this.field?.stopDrag();this.zoom=1;this.pan={x:0,y:0};this.transform();}
 private scale(factor:number):void{
  this.field?.stopDrag();
  const zoom=Math.max(1,Math.min(3,this.zoom*factor)),ratio=zoom/this.zoom;
  this.pan={x:this.pan.x*ratio,y:this.pan.y*ratio};this.zoom=zoom;this.transform();
 }
 private clusterMarkers():void{
  if(!this.field||this.localMode&&!this.embedded||this.worldMode)return;
  const field=this.field,old=Array.from({length:field.numChildren},(_,i)=>field.getChildAt(i)).filter(n=>n.name.startsWith('map:cluster:'));for(const node of old)node.dispose();
  const player=this.localMode?field.getChild('map:place:player'):null;
  if(player){player.visible=true;player.touchable=false;}
  if(player&&riverArea(this.current)){
   field.setChildIndex(player,field.numChildren-1);
   for(const o of AREAS[this.current].objects){
    const pin=field.getChild('map:place:'+o.id);
    if(pin){const scale=(this.selectedPoi===o.id?1.6:1)/this.zoom;pin.setScale(scale,scale);}
   }
   return;
  }
  const pins=Array.from({length:field.numChildren},(_,i)=>field.getChildAt(i)).filter(n=>n!==player&&(n.name.startsWith('map:place:')||n.name.startsWith('map:task:'))) as GComponent[];
  for(const pin of pins){pin.visible=true;pin.touchable=true;}
  const remaining=new Set(pins),gap=(this.controlH+8*this.unit)/this.zoom;
  while(remaining.size){const group=[remaining.values().next().value!];remaining.delete(group[0]);for(let i=0;i<group.length;i++)for(const pin of remaining)if(Math.hypot(group[i].x-pin.x,group[i].y-pin.y)<gap){group.push(pin);remaining.delete(pin);}
   if(group.length<2)continue;for(const pin of group){pin.visible=false;pin.touchable=false;}
   const tasks=Array.from(new Map(group.flatMap(pin=>this.taskPins.get(pin)??[]).map(marker=>[marker.id,marker])).values());
   const x=group.reduce((v,p)=>v+p.x,0)/group.length,y=group.reduce((v,p)=>v+p.y,0)/group.length,size=this.controlH,cluster=UI.place(field,new GComponent(),'map:cluster:'+group.map(p=>p.name).join(','),x,y,size,size);cluster.setPivot(.5,.5,true);cluster.setScale(1/this.zoom,1/this.zoom);cluster.opaque=true;
   const icon=UI.place(cluster,new AtlasGraph(),'ClusterRune',size/2-13*this.unit,size/2-13*this.unit,26*this.unit,26*this.unit);this.exitRune(icon);
   const count=this.text(cluster,String(tasks.length||group.length),size/2+9*this.unit,size/2-21*this.unit,20*this.unit,22*this.unit,13*this.unit,tasks.length?GOLD:C.ink,true);count.touchable=false;
   if(!this.localMode){
    // Preserve the party and the selected destination when nearby pins merge.
    const here=group.some(pin=>pin.name==='map:place:'+this.currentId()||pin.name==='map:place:'+this.current);
    const chosen=group.some(pin=>pin.name==='map:place:'+this.selected);
    if(here||chosen)this.placeCaption(cluster,AREAS[here?this.current:this.selected].name,here,y);
   }
   cluster.onClick((event:FUIEvent)=>{event.propagationStopped=true;if(this.dragged)return;this.later(()=>{if(tasks.length){this.chooseTaskMarkers(tasks);return;}this.zoom=Math.min(3,this.zoom*1.6);this.pan={x:(this.fieldW/2-x)*this.zoom,y:(this.fieldH/2-y)*this.zoom};this.transform();});});
  }
  if(player)field.setChildIndex(player,field.numChildren-1);
 }
 private transform():void{
  if(!this.field||this.field.isDisposed)return;
  const heightLimit=this.fieldHeight;
  this.zoom=Math.max(1,Math.min(3,this.zoom));const limitX=Math.max(0,(this.fieldW*this.zoom-this.mapW)/2),limitY=Math.max(0,(this.fieldH*this.zoom-heightLimit)/2);this.pan.x=Math.max(-limitX,Math.min(limitX,this.pan.x));this.pan.y=Math.max(-limitY,Math.min(limitY,this.pan.y));this.field.setScale(this.zoom,this.zoom);this.field.setPosition((this.mapW-this.fieldW*this.zoom)/2+this.pan.x,(heightLimit-this.fieldH*this.zoom)/2+this.pan.y);
  if(this.viewport&&this.root){const global=this.viewport.localToGlobal(),origin=this.root.globalToLocal(global.x,global.y),width=this.fieldW*this.zoom,height=this.fieldH*this.zoom,extraX=Math.max(0,width-this.mapW),extraY=Math.max(0,height-heightLimit);this.field.dragBounds=new Rect(origin.x+(extraX?-extraX:(this.mapW-width)/2),origin.y+(extraY?-extraY:(heightLimit-height)/2),width+extraX,height+extraY);}
  for(let i=0;i<this.field.numChildren;i++){const child=this.field.getChildAt(i);if(child.name.startsWith('map:place:')||child.name.startsWith('map:task:'))child.setScale(1/this.zoom,1/this.zoom);}this.clusterMarkers();if(this.zoomLabel)this.zoomLabel.text=Math.round(this.zoom*100)+'%';
 }
 private locate():void{
  if(this.localMode){
   const p=this.game.state.player;this.zoom=1.2;
   this.pan={x:-p.x*this.mapScale*this.zoom,y:p.z*this.mapScale*this.zoom*this.localZ};
  }else{
   this.worldMode=false;this.layer=layerFor(this.current);this.waypointChapter=chapterForArea(this.current);
   this.selected=this.waypoint=this.current;this.focused=undefined;this.selectedPoi='player';
   this.hud.mapTravel.error='';this.listOffset=0;this.reset();this.build();
   const p=this.position(this.currentId());this.zoom=1.4;
   this.pan={x:(this.fieldW/2-p.x)*this.zoom,y:(this.fieldH/2-p.y)*this.zoom};
  }
  this.transform();
 }
 inspect(){return{open:!!this.root&&!this.root.isDisposed,embedded:!!this.embedded,ownsRoot:this.ownsRoot,mode:this.worldMode?'world':this.localMode?'local':'region',zoom:this.zoom,pan:{...this.pan},captures:this.captureCount,taskMarkers:Array.from(this.taskPins.values()).flat().map(marker=>({id:marker.id,entryId:marker.entryId,area:marker.area})),selectedEntry:this.focused?.entryId??'',selectedMarker:this.focused?.markerId??'',waypoints:this.destinations().map(p=>p.id),selectedWaypoint:this.waypoint,travelBusy:this.hud.mapTravel.busy,region:LAYERS[this.layer].id,regionPickerOpen:this.regionMenuOpen,regionCount:LAYERS.length,regionAreaCount:this.areas().length,selectedPoi:this.selectedPoi,revealedExits:this.localMode?this.pois().filter(p=>p.kind==='exit').map(p=>({id:p.id,name:p.destination,locked:!!p.locked,x:p.point.x,z:p.point.z})):[],worldPositions:this.localMode?[]:this.areas().map(area=>({id:area.id,...this.position(area.id)}))};}
}

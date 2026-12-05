import {game,Game,screen} from 'cc';
import {isHtmlRuntime,minigamePlatform} from './RuntimePlatform';

type MenuRect=Readonly<{left:number;top:number;right:number;bottom:number;windowWidth:number;windowHeight:number}>;
type Metrics=Readonly<{windowSize:Readonly<{width:number;height:number}>;devicePixelRatio:number;menuRect:MenuRect|null}>;
let snapshot:Metrics|undefined;
let owners=0;
let revision=0;
const invalidate=()=>{snapshot=undefined;revision++;};
let releaseMenuChanges:(()=>void)|undefined;

function read():Metrics{
 // The minigame getters can synchronously cross the native bridge. Copy once;
 // never retain the engine's mutable Size or query it from every presenter.
 if(!snapshot||owners===0){
  const size=screen.windowSize;
  let menuRect:MenuRect|null=null;
  // Both hosts return the menu and window dimensions in logical pixels.
  const host=minigamePlatform?.readAPI<{getMenuButtonBoundingClientRect?():{left:number;top:number;right:number;bottom:number};getWindowInfo?():{windowWidth:number;windowHeight:number}}>();
  try{
   const menu=host?.getMenuButtonBoundingClientRect?.(),window=host?.getWindowInfo?.();
   if(menu&&window&&[menu.left,menu.top,menu.right,menu.bottom,window.windowWidth,window.windowHeight].every(Number.isFinite)&&menu.right>menu.left&&menu.bottom>menu.top&&window.windowWidth>0&&window.windowHeight>0)
    menuRect=Object.freeze({...menu,windowWidth:window.windowWidth,windowHeight:window.windowHeight});
  }catch{/* Older hosts retain the Cocos safe rectangle and reserved header corner. */}
  snapshot=Object.freeze({windowSize:Object.freeze({width:size.width,height:size.height}),devicePixelRatio:screen.devicePixelRatio,menuRect});
 }
 return snapshot;
}

export const viewportMetrics={
 get revision(){return revision;},
 get windowSize(){return read().windowSize;},
 get devicePixelRatio(){return read().devicePixelRatio;},
 get menuRect(){return read().menuRect;},
 logicalPixel(designHeight:number){const {windowSize,devicePixelRatio}=read();return designHeight/Math.max(1,windowSize.height/Math.max(1,devicePixelRatio));},
};

/** Retain before constructing UI; release when the owning scene is destroyed. */
export function retainViewportMetrics():()=>void{
 if(owners++===0){
  invalidate();
  screen.on('window-resize',invalidate);
  // Embedded Web exports can resize without a Cocos event when the frame uses percentage sizing.
  if(isHtmlRuntime)globalThis.addEventListener('resize',invalidate);
  game.on(Game.EVENT_SHOW,invalidate);
  releaseMenuChanges=minigamePlatform?.watchMenuChanges?.(invalidate);
 }
 let released=false;
 return()=>{
  if(released)return;released=true;
  if(--owners===0){
   screen.off('window-resize',invalidate);
   if(isHtmlRuntime)globalThis.removeEventListener('resize',invalidate);
   game.off(Game.EVENT_SHOW,invalidate);
   releaseMenuChanges?.();releaseMenuChanges=undefined;
   invalidate();
  }
 };
}

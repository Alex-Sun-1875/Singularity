import {visitFor} from '../../data/world/VisitCatalog';
import {Color,Graphics} from 'cc';
import {verification,chartId} from '../../debug/common/QuickState';
import {platformStorage,testStorage} from '../../platform/PlatformStorage';
import {HISTORY_LIMIT} from '../../persistence/common/SaveStore';
import type {AreaDef,Building,ExitDef,Obstacle,Point} from '../../core/Contracts';
import type {GameSession} from '../../core/GameSession';
import {riverArea} from '../../data/world/ExpeditionAreas';
import {AREAS} from '../../data/world/WorldData';
import {dungeonPlan} from '../../data/world/PalaceDungeons';
import {UNDERGROUND_ACCESS} from '../../data/world/UndergroundAccess';
import {getMapArt,type MapArtFamily,type MapArtTexture} from '../../data/world/MapArt';
import {INN_OPENING} from '../../data/world/SceneDressing';
import {stonebridgeOutbuildings} from '../../data/world/StonebridgeTown';
import {getTerrain} from '../../world/runtime/Terrain';
import {groundNoise} from '../../world/runtime/GroundVariation';
import {Navigation} from './Navigation';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';

type Memory={cells:Map<string,Set<string>>;lastArea:string;last:Point;lastAttempt:number;dirty:boolean};
const CELL=3;
function chartGrid(width:number,depth:number){
 const x0=Math.floor(-width/2/CELL),z0=Math.floor(-depth/2/CELL);
 const nx=Math.ceil(width/2/CELL)-x0,nz=Math.ceil(depth/2/CELL)-z0;
 return {x0,z0,nx,nz,words:Math.ceil(nx*nz/32)};
}
const oldPalaceChart=chartGrid(57,57);
const hex=(value:string)=>new Color().fromHEX(value);
const VAULT_CHART={rock:hex('#312e2b'),chasm:hex('#1a1b1a'),passage:hex('#7c756c'),edge:hex('#a0988c'),plinth:hex('#b19a74')};
// Natural terrain stays distinct from the UI: green canopy, warm earth and neutral grey masonry.
const COLORS={floor:hex('#7c858e'),forest:hex('#3e6852'),earth:hex('#786e65'),wood:hex('#746a63'),stone:hex('#78858c'),wall:hex('#b0bec6'),roof:hex('#4b5964'),line:hex('#263440'),water:hex('#2c6174'),bridge:hex('#a0a7ab'),fog:new Color(C.dark.r,C.dark.g,C.dark.b,250)};
const FOG_SUBDIVISIONS=4;
const UNEXPLORED_MASK=1<<9;
export type MiniMapFogState={masks:Uint16Array;changed:boolean};
const REGIONAL_FOG=.24;
const SURVEY_GROUND:Record<MapArtTexture,Color>={
 meadow:hex('#9b986e'),forest:hex('#81775d'),'wet-earth':hex('#918c89'),bedrock:hex('#908b88'),
 cobble:hex('#b0a497'),flagstone:hex('#9d9c98'),earth:hex('#a2937f'),wood:hex('#9c7e61'),water:hex('#688a94'),
};
// A shaded paper palette follows the chart's art family without using the terrain capture.
const MINIMAP_FOG_PAPER:Record<MapArtFamily,readonly [number,number,number]>={
 'town-stone':[140,125,83],'meadow-earth':[152,133,103],'birch-forest':[132,113,71],
 'reed-marsh':[123,116,99],'mountain-quarry':[137,123,103],'oath-ruin':[135,124,106],
 'warm-interior':[130,112,91],'inhabited-undercity':[108,101,91],'drowned-crypt':[90,86,79],
};
// The centre is unrevealed, leaving at most 255 nonempty neighbour patterns.
// Cache unrounded coverage so every opacity keeps the original alpha rounding.
const fogFeathers=new Map<number,Float64Array>();
const fogFeather=(mask:number):Float64Array=>{
 const samples=FOG_SUBDIVISIONS;
 let values=fogFeathers.get(mask);if(values)return values;
 values=new Float64Array(samples*samples);
 for(let sx=0;sx<samples;sx++)for(let sz=0;sz<samples;sz++){
  const px=(sx+.5)/samples,pz=(sz+.5)/samples;let distance=Infinity,bit=1;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++,bit<<=1)if(mask&bit)distance=Math.min(distance,Math.hypot(Math.max(0,Math.abs(px-dx-.5)-.5),Math.max(0,Math.abs(pz-dz-.5)-.5)));
  values[sx*samples+sz]=Math.min(250,distance*330);
 }
 fogFeathers.set(mask,values);return values;
};

const minimapFeathers=new Map<number,Uint8Array>();
function minimapFeather(mask:number):Uint8Array{
 let values=minimapFeathers.get(mask);if(values)return values;
 // Linear filtering can reach half a texel across either edge of a hidden cell.
 const solid=Math.SQRT2/(2*FOG_SUBDIVISIONS)*330,clear=.72*330;
 values=Uint8Array.from(fogFeather(mask),distance=>{
  const t=Math.max(0,Math.min(1,(distance-solid)/(clear-solid)));
  return Math.round(255*(1-t*t*(3-2*t)));
 });
 minimapFeathers.set(mask,values);return values;
}

function fogGrid(minX:number,minZ:number,maxX:number,maxZ:number,cells:ReadonlySet<string>|undefined,surveyedRoofs:readonly Building[]){
 const padding=1;
 // Include neighbours just outside the region so they can feather the edge.
 const stride=maxX-minX+padding*2,rows=maxZ-minZ+padding*2,grid=new Uint8Array(stride*rows);
 if(cells?.size){
  const left=minX-padding,bottom=minZ-padding;
  if(cells.size<grid.length){
   for(const key of cells){
    const comma=key.indexOf(','),x=Number(key.slice(0,comma)),z=Number(key.slice(comma+1));
    if(x<left||x>=left+stride||z<bottom||z>=bottom+rows||key!==x+','+z)continue;
    grid[(z-bottom)*stride+x-left]=1;
   }
  }else{
   for(let row=0;row<rows;row++)for(let col=0;col<stride;col++)grid[row*stride+col]=Number(cells.has((col+left)+','+(row+bottom)));
  }
 }
 // A discovered doorway identifies its whole roof in the drawing grid.
 for(const roof of surveyedRoofs){
  const radius=Math.hypot(roof.width,roof.depth)/2,angle=(roof.rotation??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const x0=Math.max(minX,Math.floor((roof.x-radius)/CELL)),x1=Math.min(maxX,Math.ceil((roof.x+radius)/CELL));
  const z0=Math.max(minZ,Math.floor((roof.z-radius)/CELL)),z1=Math.min(maxZ,Math.ceil((roof.z+radius)/CELL));
  for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
   const dx=(x+.5)*CELL-roof.x,dz=(z+.5)*CELL-roof.z;
   if(Math.abs(c*dx-s*dz)<=roof.width/2&&Math.abs(s*dx+c*dz)<=roof.depth/2)grid[(z-minZ+padding)*stride+x-minX+padding]=1;
  }
 }
 return {grid,stride};
}
function fogMask(grid:Uint8Array,index:number,stride:number,state=1):number{
 let mask=0,bit=1;
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++,bit<<=1)if(grid[index+dx+dz*stride]===state)mask|=bit;
 return mask;
}

/** Cartography is derived from the same metre coordinates as the walk surface.
 * Exploration is cosmetic, keyed by the journey seed; it never writes game rules. */
export class LocalCartography {
 static readonly regionalFog=REGIONAL_FOG;
 static current:GameSession|null=null;
 // A title or staged scene must not create a chart or evict a real journey.
 static preview?:GameSession;
 private static memories=new WeakMap<GameSession,Memory>();
 private static vision=new WeakMap<AreaDef,Navigation>();
 private static layouts=new Map<string,Obstacle[]>();
 private static currentRoads:{area:string;paths:readonly Point[][]}|undefined;
 static setLayout(areaId:string,obstacles:readonly Obstacle[],paths:readonly Point[][]=[]):void{
  this.currentRoads={area:areaId,paths};
  this.layouts.set(areaId,obstacles.map(o=>({...o})));const area=AREAS[areaId];if(area)this.vision.set(area,new Navigation(area.width,area.depth,this.obstacles(area).filter(o=>o.height>=1.5),true));
 }
 static obstacles(area:AreaDef):Obstacle[]{
  const extras=this.layouts.get(area.id)??(area.id==='S01-T1'?INN_OPENING.map(o=>({x:o.x,z:o.z,width:o.width,depth:o.depth,height:o.height,kind:o.key})):[]);
  const town=area.id==='S01'?getTerrain(area).barriers.filter(o=>o.kind==='orchard'||o.kind==='building'):[];
  return [...area.obstacles,...town,...extras];
 }
 private static memory(game:GameSession):Memory{
  let memory=this.memories.get(game);if(memory)return memory;
  memory={cells:new Map(),lastArea:'',last:{x:Infinity,z:Infinity},lastAttempt:-Infinity,dirty:false};
  try{const data=JSON.parse((verification(game.state)?testStorage('quick'):platformStorage).getItem('sword-fire-chart:'+chartId(game.state))||'{}');
   for(const [id,values]of Object.entries(data))if(AREAS[id]&&Array.isArray(values)&&values.length<=10000){
    if(values.every(v=>typeof v==='number'&&Number.isInteger(v))){
     const a=AREAS[id],current=chartGrid(a.width,a.depth);
     const grid=values.length===current.words?current:dungeonPlan(id)&&values.length===oldPalaceChart.words?oldPalaceChart:undefined;
     if(!grid)continue;
     const cells=new Set<string>();
     for(let i=0;i<grid.nx*grid.nz;i++)if((values[Math.floor(i/32)]>>>(i%32))&1)cells.add((grid.x0+i%grid.nx)+','+(grid.z0+Math.floor(i/grid.nx)));
     memory.cells.set(id,cells);if(grid!==current)memory.dirty=true;
    }
    else memory.cells.set(id,new Set(values.filter(v=>typeof v==='string'&&/^-?\d+,-?\d+$/.test(v))));
   }
  }catch{/* A cosmetic chart cannot prevent a valid journey from loading. */}
  this.memories.set(game,memory);return memory;
 }
 static track(game:GameSession):boolean{
  this.current=game;
  // The supplied chapter survey is already complete. Keep both its cells and
  // the player's permanent chart history out of the temporary map session.
  if(game===this.preview||riverArea(game.state.area)||visitFor(game.state.area))return false;
  const memory=this.memory(game),s=game.state,area=AREAS[s.area];if(!area)return false;
  if(memory.lastArea===area.id&&Math.hypot(s.player.x-memory.last.x,s.player.z-memory.last.z)<1.2)return false;
  memory.lastArea=area.id;memory.last={x:s.player.x,z:s.player.z};
  let visible=this.vision.get(area);if(!visible){visible=new Navigation(area.width,area.depth,this.obstacles(area).filter(o=>o.height>=1.5),true);this.vision.set(area,visible);}
  let cells=memory.cells.get(area.id);if(!cells){cells=new Set();memory.cells.set(area.id,cells);}
  const radius=area.kind==='interior'?13:17,cx=Math.floor(s.player.x/CELL),cz=Math.floor(s.player.z/CELL),r=Math.ceil(radius/CELL),candidates:Point[]=[],keys:string[]=[];let changed=false;
  for(let x=cx-r;x<=cx+r;x++)for(let z=cz-r;z<=cz+r;z++){
   const p={x:(x+.5)*CELL,z:(z+.5)*CELL},key=x+','+z;if(cells.has(key)||Math.abs(p.x)>area.width/2+CELL||Math.abs(p.z)>area.depth/2+CELL||Math.hypot(p.x-s.player.x,p.z-s.player.z)>radius)continue;
   candidates.push(p);keys.push(key);
  }
  const visibility=visible.visibleMany(s.player,candidates);for(let i=0;i<candidates.length;i++)if(visibility[i]){cells.add(keys[i]);changed=true;}
  memory.dirty ||= changed;
  if(memory.dirty){
   const elapsed=Date.now()-memory.lastAttempt;
   if(elapsed<0||elapsed>=4500)this.flush(game);
  }
  return changed;
 }
 static flush(game=this.current):void{
  if(!game||game===this.preview||riverArea(game.state.area))return;const memory=this.memory(game);if(!memory.dirty)return;
  // The host writes synchronously. Pace failed writes too, keeping the chart
  // dirty for the next interval or an explicit flush on map/session changes.
  memory.lastAttempt=Date.now();
  try{
   const data:Record<string,number[]>={};for(const [id,cells]of memory.cells){const a=AREAS[id],grid=chartGrid(a.width,a.depth),{x0,z0,nx,nz}=grid,words=new Array(grid.words).fill(0);for(const key of cells){const[x,z]=key.split(',').map(Number),ix=x-x0,iz=z-z0;if(ix<0||ix>=nx||iz<0||iz>=nz)continue;const i=iz*nx+ix;words[Math.floor(i/32)]|=1<<(i%32);}data[id]=words;}
   const charts=verification(game.state)?testStorage('quick'):platformStorage;
   const key='sword-fire-chart:'+chartId(game.state),raw=charts.getItem('sword-fire-chart-index'),old=JSON.parse(raw||'[]'),index=Array.isArray(old)?old.filter(k=>typeof k==='string'&&/^sword-fire-chart:\d+$/.test(k)&&k!==key):[];
   // One chart per journey, including the current journey and all three backups.
   charts.setItem(key,JSON.stringify(data));
   for(const stale of index.slice(0,-HISTORY_LIMIT))charts.removeItem(stale);
   const next=JSON.stringify(index.slice(-HISTORY_LIMIT).concat(key));
   if(raw!==next)charts.setItem('sword-fire-chart-index',next);
   memory.dirty=false;
  }catch{/* Keep the in-memory chart when storage is unavailable. */}
 }
 static exitRevealed(area:string,exit:ExitDef,game=this.current):boolean{
  const hint=UNDERGROUND_ACCESS[exit.id]?.hintFlag;
  return !!(hint&&game?.state.flags[hint])||this.revealed(area,exit,game);
 }
 static revealed(area:string,p:Point,game=this.current):boolean{
  if(!game)return false;if((riverArea(area)||visitFor(area))&&game.state.area===area)return true;const cells=this.memory(game).cells.get(area);return !!cells?.has(Math.floor(p.x/CELL)+','+Math.floor(p.z/CELL));
 }
 static canSee(area:string,from:Point,to:Point):boolean{return this.vision.get(AREAS[area])?.visible(from,to)??false;}
 static drawTerrain(g:Graphics,area:AreaDef,scale:number,ox:number,oy:number):void{
  const terrain=getTerrain(area),step=area.kind==='interior'?2:6;
  const point=(p:Point)=>({x:ox+p.x*scale,y:oy+p.z*scale});
  const rect=(p:Point,w:number,d:number,fill:Color,stroke?:Color)=>{const q=point(p);g.fillColor=fill;g.rect(q.x-w*scale/2,q.y-d*scale/2,w*scale,d*scale);g.fill();if(stroke){g.strokeColor=stroke;g.lineWidth=Math.max(.7,scale*.08);g.stroke();}};
  const vault=dungeonPlan(area.id);
  if(vault){
   rect({x:0,z:0},vault.width,vault.depth,VAULT_CHART.rock);
   for(const [i,ring] of vault.contours.entries()){
    const start=point(ring[0]);g.moveTo(start.x,start.y);
    for(const vertex of ring.slice(1)){const p=point(vertex);g.lineTo(p.x,p.y);}
    g.close();g.fillColor=i===0?VAULT_CHART.passage:vault.chasms[i]?VAULT_CHART.chasm:VAULT_CHART.rock;g.fill();
    g.strokeColor=VAULT_CHART.edge;g.lineWidth=Math.max(.7,scale*.18);g.stroke();
   }
   for(const item of [vault.relic,...vault.details.map(d=>d.furnishing)])if(item)rect(item,item.width,item.depth,VAULT_CHART.plinth,VAULT_CHART.rock);
   return;
  }
  const base=SURVEY_GROUND[getMapArt(area).ground.key];
  for(let x=-area.width/2;x<area.width/2;x+=step)for(let z=-area.depth/2;z<area.depth/2;z+=step){
   const w=Math.min(step,area.width/2-x),d=Math.min(step,area.depth/2-z),h=terrain.height({x,z}),grain=Math.sin(x*7.31+z*3.13)*3+Math.min(12,h*2),c=new Color(Math.max(0,base.r+grain),Math.max(0,base.g+grain),Math.max(0,base.b+grain),255);
   rect({x:x+w/2,z:z+d/2},w,d,c);if(area.kind==='interior'){g.strokeColor=new Color(C.dark.r,C.dark.g,C.dark.b,50);g.lineWidth=.6;g.stroke();}
  }
  if(this.currentRoads?.area===area.id){
   g.strokeColor=area.kind==='underground'?COLORS.stone:COLORS.bridge;g.lineWidth=Math.max(.8,1.8*scale);
   for(const road of this.currentRoads.paths){
    if(road.length<2)continue;const start=point(road[0]);g.moveTo(start.x,start.y);
    for(let i=1;i<road.length;i++){const p=point(road[i]);g.lineTo(p.x,p.y);}g.stroke();
   }
  }
  for(const water of terrain.waters){
   if(water.banks){
    const south=water.z-water.depth/2;g.fillColor=COLORS.water;
    water.banks.forEach(([x],i)=>{const p=point({x,z:south+i});if(i)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);});
    for(let i=water.banks.length-1;i>=0;i--){const p=point({x:water.banks[i][1],z:south+i});g.lineTo(p.x,p.y);}
    g.close();g.fill();continue;
   }
   rect(water,water.width,water.depth,COLORS.water);const p=point(water);g.strokeColor=new Color(C.route.r,C.route.g,C.route.b,70);g.lineWidth=.7;for(let n=-2;n<=2;n++){const y=p.y+n*water.depth*scale/6;g.moveTo(p.x-water.width*scale*.4,y);g.lineTo(p.x+water.width*scale*.4,y);g.stroke();}}
  for(const gorge of terrain.gorges)if(!gorge.walkable)rect(gorge,gorge.width,gorge.depth,COLORS.line,COLORS.stone);
  for(const bridge of terrain.bridges)rect(bridge,bridge.width,bridge.depth,COLORS.bridge,COLORS.line);
  const lift=terrain.liftBridge;
  if(lift){
   const {deck}=lift;
   const open=!!this.current?.state.flags[lift.requires];
   rect(deck,deck.width,deck.depth,open?COLORS.bridge:COLORS.line,open?COLORS.line:COLORS.bridge);
  }
  for(const obstacle of this.obstacles(area)){
   if(obstacle.kind==='atlas-rock'||obstacle.kind==='atlas-water'){rect(obstacle,obstacle.width,obstacle.depth,obstacle.kind==='atlas-water'?COLORS.water:COLORS.line);continue;}
   if(obstacle.kind==='building')continue;
   const wall=obstacle.kind==='wall'||obstacle.height>2.8,tree=/tree|orchard/i.test(obstacle.kind??''),rock=/rock|cliff|rubble/i.test(obstacle.kind??'');
   const p=point(obstacle);if(tree||rock){g.fillColor=tree?hex('#285340'):hex('#85929a');g.ellipse(p.x,p.y,Math.max(1.3,obstacle.width*scale*.55),Math.max(1.3,obstacle.depth*scale*.55));g.fill();g.strokeColor=COLORS.line;g.lineWidth=.6;g.stroke();}
   else if(/round-table|stool|barrel/.test(obstacle.kind??'')){g.fillColor=hex('#918279');g.ellipse(p.x,p.y,obstacle.width*scale/2,obstacle.depth*scale/2);g.fill();g.strokeColor=COLORS.line;g.lineWidth=.8;g.stroke();}
   else rect(obstacle,obstacle.width,obstacle.depth,wall?COLORS.wall:COLORS.roof,COLORS.line);
  }
  const buildings=area.id==='S01'?[...area.buildings.filter(b=>b.enter),...stonebridgeOutbuildings]:area.buildings;
  for(const b of buildings){
   const p=point(b),angle=(b.rotation??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>({x:p.x+(x*b.width/2*c+z*b.depth/2*s)*scale,y:p.y+(-x*b.width/2*s+z*b.depth/2*c)*scale}));
   g.fillColor=COLORS.roof;g.strokeColor=COLORS.wall;g.lineWidth=Math.max(.8,scale*.15);g.moveTo(corners[0].x,corners[0].y);for(const q of corners.slice(1))g.lineTo(q.x,q.y);g.close();g.fill();g.stroke();
   g.strokeColor=new Color(C.muted.r,C.muted.g,C.muted.b,170);g.moveTo(p.x-b.width*scale*.35*c,p.y+b.width*scale*.35*s);g.lineTo(p.x+b.width*scale*.35*c,p.y-b.width*scale*.35*s);g.stroke();
  }
 }
 /** Keep actual road centrelines readable beneath the dial's exploration fog. */
 static drawMiniRoads(g:Graphics,area:AreaDef,scale:number){
  g.clear();
  if(area.kind==='interior'||this.currentRoads?.area!==area.id)return;
  const paths=this.currentRoads.paths;
  for(const [width,color] of [[3,new Color(60,47,39,109)],[1.4,new Color(243,218,171,183)]] as const){
   g.lineWidth=width;g.strokeColor=color;
   for(const path of paths){
    if(path.length<2)continue;
    g.moveTo(path[0].x*scale,path[0].z*scale);
    for(let i=1;i<path.length;i++)g.lineTo(path[i].x*scale,path[i].z*scale);
   }
   if(paths.length)g.stroke();
  }
 }
 static miniMapFogLayout(area:AreaDef){
  const {x0,z0,nx,nz}=chartGrid(area.width,area.depth);
  return {
   x:(x0+nx/2)*CELL,z:(z0+nz/2)*CELL,
   worldWidth:nx*CELL,worldDepth:nz*CELL,
   width:nx*FOG_SUBDIVISIONS,height:nz*FOG_SUBDIVISIONS
  };
 }
 /** Paint the cover once per area. Exploration updates only the alpha channel. */
 static paintMiniMapFog(pixels:Uint8Array,area:AreaDef):MiniMapFogState{
  const {x,z,width,height,worldWidth,worldDepth}=this.miniMapFogLayout(area);
  const [red,green,blue]=MINIMAP_FOG_PAPER[getMapArt(area).family];
  for(let row=0;row<height;row++){
   const worldZ=z+worldDepth*(.5-(row+.5)/height);
   for(let col=0;col<width;col++){
    const worldX=x+worldWidth*((col+.5)/width-.5);
    const clouds=groundNoise(worldX/11+17,worldZ/11-29)-.5;
    const grain=groundNoise(worldX/1.7-37,worldZ/1.7+19)-.5;
    const shade=22*clouds+11*grain,index=(row*width+col)*4;
    pixels[index]=Math.round(red+shade);
    pixels[index+1]=Math.round(green+shade);
    pixels[index+2]=Math.round(blue+shade);
    pixels[index+3]=255;
   }
  }
  const sub=FOG_SUBDIVISIONS;
  return {masks:new Uint16Array(width*height/(sub*sub)).fill(UNEXPLORED_MASK),changed:false};
 }
 /** Unexplored ground is fully covered. Feather inward across explored ground. */
 static rasterizeMiniMapFog(pixels:Uint8Array,area:AreaDef,game:GameSession,previous?:MiniMapFogState):boolean{
  const {x0,z0,nx,nz}=chartGrid(area.width,area.depth),sub=FOG_SUBDIVISIONS;
  const {grid,stride}=fogGrid(x0,z0,x0+nx,z0+nz,this.memory(game).cells.get(area.id),this.surveyedRoofs(area,game));
  const width=nx*sub,height=nz*sub;
  grid.fill(1,0,stride);grid.fill(1,(nz+1)*stride);
  for(let z=1;z<=nz;z++){grid[z*stride]=1;grid[(z+1)*stride-1]=1;}
  if(previous)previous.changed=false;
  let hasFog=false;
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
   const index=(z+1)*stride+x+1,explored=grid[index]!==0;
   const mask=explored?fogMask(grid,index,stride,0):UNEXPLORED_MASK;
   hasFog ||= !explored;
   // Only the revealed tile and its neighbours can have a different feather.
   if(previous){
    const cell=z*nx+x;
    if(previous.masks[cell]===mask)continue;
    previous.masks[cell]=mask;
    previous.changed=true;
   }
   const feather=explored&&mask?minimapFeather(mask):undefined;
   const alpha=explored?0:255;
   // The top row of the sprite is +Z in chart space.
   for(let sz=0;sz<sub;sz++){
    const row=((height-1-(z*sub+sz))*width+x*sub)*4+3;
    for(let sx=0;sx<sub;sx++)pixels[row+sx*4]=feather?.[sx*sub+sz]??alpha;
   }
  }
  return hasFog;
 }
 static surveyedRoofs(area:AreaDef,game:GameSession):Building[]{
  return area.buildings.filter(building=>{
   const door=building.enter&&area.exits.find(exit=>exit.to===building.enter);
   if(door)return this.revealed(area.id,door,game);
   if(area.id==='S01')return false;
   // Workshops and ruins without an interior can be identified from an
   // explored exterior wall. The reveal only affects their roof footprint.
   const angle=(building.rotation??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
   const dx=building.width/2+CELL/2,dz=building.depth/2+CELL/2;
   return [[0,-dz],[0,dz],[-dx,0],[dx,0]].some(([x,z])=>this.revealed(area.id,{x:building.x+c*x+s*z,z:building.z-s*x+c*z},game));
  });
 }
 static drawFog(g:Graphics,area:AreaDef,scale:number,ox:number,oy:number,game=this.current,opacity=1,surveyedRoofs:readonly Building[]=[]):void{
  const alpha=Math.max(0,Math.min(1,opacity)),cells=game?this.memory(game).cells.get(area.id):undefined;
  const frontier:{x:number;z:number;mask:number}[]=[];
  const minX=Math.floor(-area.width/2/CELL),maxX=Math.ceil(area.width/2/CELL),minZ=Math.floor(-area.depth/2/CELL),maxZ=Math.ceil(area.depth/2/CELL);
  const {grid,stride}=fogGrid(minX,minZ,maxX,maxZ,cells,surveyedRoofs);
  g.fillColor=new Color(COLORS.fog.r,COLORS.fog.g,COLORS.fog.b,Math.round(COLORS.fog.a*alpha));let rectangles=0;
  // Adjacent translucent fog runs meet at a shared edge to avoid dark hatching.
  const overlap=alpha===1?.5:0;
  // Merge opaque runs; Graphics retains much less geometry while walking reveals new cells.
  for(let z=minZ;z<maxZ;z++){
   let start:number|undefined;
   for(let x=minX;x<=maxX;x++){
    let opaque=false;
    const index=(z-minZ+1)*stride+x-minX+1;
    if(x<maxX&&!grid[index]){
     const mask=fogMask(grid,index,stride);
     opaque=!mask;if(mask)frontier.push({x,z,mask});
    }
    if(opaque){start??=x;continue;}
    if(start!==undefined){g.rect(ox+start*CELL*scale,oy+z*CELL*scale,(x-start)*CELL*scale+overlap,CELL*scale+overlap);rectangles++;start=undefined;}
   }
  }
  if(rectangles)g.fill();
  // Keep the approved feathered frontier; batch equal alpha instead of filling each tile.
  const shades=new Map<number,number[]>(),sub=FOG_SUBDIVISIONS;
  for(const {x,z,mask}of frontier){const feather=fogFeather(mask);for(let sx=0;sx<sub;sx++)for(let sz=0;sz<sub;sz++){
   const shade=Math.round(feather[sx*sub+sz]*alpha);let positions=shades.get(shade);if(!positions){positions=[];shades.set(shade,positions);}positions.push(x+sx/sub,z+sz/sub);
  }
  }
  const tile=CELL/sub*scale,step=1/sub;
  for(const [shade,positions]of shades){
   g.fillColor=new Color(C.dark.r,C.dark.g,C.dark.b,shade);
   for(let i=0;i<positions.length;){
    const x=positions[i++],start=positions[i++],y=oy+start*CELL*scale;
    let end=start,bottom=y+tile;
    // Opaque tiles deliberately overlap. For translucent tiles, join only
    // vertical neighbours whose shared edge coincides in the vertex buffer.
    while(overlap===0&&positions[i]===x&&positions[i+1]===end+step){
     const next=end+step,nextY=oy+next*CELL*scale;
     if(Math.fround(bottom)!==Math.fround(nextY))break;
     i+=2;end=next;bottom=nextY+tile;
    }
    g.rect(ox+x*CELL*scale,y,tile+overlap,end===start?tile+overlap:bottom-y);
   }
   g.fill();
  }
 }
 static kind(object:{action:string;actor?:string;merchant?:string}):'quest'|'npc'|'merchant'|'checkpoint'|'place'{return object.merchant?'merchant':object.action==='checkpoint'?'checkpoint':['offer','recover','meeting','finish','captain_gate','campaign_event','growing_scene','growing_rematch','journey_board','journey_task'].includes(object.action)?'quest':object.actor?'npc':'place';}
}

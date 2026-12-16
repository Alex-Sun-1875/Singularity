import {atlasBanks} from './AtlasBanks';
import type {AreaDef,Obstacle,Point} from '../../core/Contracts';
import {CAMPAIGN_TERRAIN} from '../../data/world/CampaignTerrain';
import {stonebridgeOutbuildings,stonebridgeTrees} from '../../data/world/StonebridgeTown';

/** All dimensions and elevations are metres in the area's local +X east/+Z north frame. */
export interface WaterDef extends Point {
  id:string; width:number; depth:number; y:number;
  kind:'river'|'harbor'|'canal'|'pool';
  banks?:readonly (readonly [number,number])[];
}
// Survey at one metre along the river. The bridge throat is steady, with
// wider shallows and bends beside the fields. Endpoints are west/east banks.
function townRiverBanks(w:WaterDef):[number,number][]{
  const stations=w.id==='s01-west-reach'
    ?[[-90,19,12],[-76,-9,9],[-66,-26,9],[-57,-40,9],[-48,-54,7.5],[-39,-69,7],[-30,-76,7.5],[-12,-73,8.7],[6,-75,7],[20,-68,4.7],[25,-68,4.7],[46,-78,7.4],[70,-83,6],[90,-92,7]]
    :[[-90,19,7],[-72,23,6],[-57,13,4.7],[-39,15,3.5],[-22,19,4.1],[-5,14,3],[5,14,3],[23,18,3.6],[39,16,4],[56,23,5.1],[72,33,6.2],[90,38,7]];
  return Array.from({length:w.depth+1},(_,i)=>{
    const z=w.z-w.depth/2+i,k=stations.findIndex(s=>s[0]>=z),a=stations[Math.max(0,k-1)],b=stations[k];
    const t=smooth((z-a[0])/(b[0]-a[0]||1)),x=a[1]+(b[1]-a[1])*t,r=a[2]+(b[2]-a[2])*t;
    return [x-r,x+r];
  });
}
/** u goes from zero at the west bank to one at the east bank. */
export function waterX(w:WaterDef,z:number,u:number):number{
  if(!w.banks)return w.x+(u-.5)*w.width;
  const n=w.banks.length-1,s=Math.max(0,Math.min(n,((z-w.z)/w.depth+.5)*n)),i=Math.floor(s),a=w.banks[i],b=w.banks[Math.min(n,i+1)],t=s-i;
  return (a[0]+(b[0]-a[0])*t)*(1-u)+(a[1]+(b[1]-a[1])*t)*u;
}
export function waterInset(w:WaterDef,x:number,z:number):number{
  return w.banks?Math.min(x-waterX(w,z,0),waterX(w,z,1)-x):w.width/2-Math.abs(x-w.x);
}
export interface BridgeDef extends Point {
  id:string; width:number; depth:number; axis:'x'|'z'; deckHeight:number;
  material:'stone'|'wood'; supports:Point[];
}
export interface BrokenBridgeDef extends BridgeDef {gapWidth:number}
export interface LiftBridgeDef {deck:BridgeDef;requires:string;exit:string;closedBarrier:Obstacle}
/** Dry landform, never a water surface. y is the centre's bed elevation;
 * height(point) retains the surrounding analytic slope across the whole bed. */
export interface GorgeDef extends Point {
  id:string;width:number;depth:number;y:number;drop:number;bankWidth:number;
  kind:'gorge'|'dry-moat'|'quarry';walkable:boolean;
}
// Signed metres from the rim. Quarry benches follow the two elliptical pits
// drawn in the highlands plate; engineered channels keep their straight walls.
export function gorgeEdge(gorge:GorgeDef,x:number,z:number){
  const dx=x-gorge.x,dz=z-gorge.z,rx=gorge.width/2,rz=gorge.depth/2;
  return gorge.kind==='quarry'&&gorge.id.startsWith('h04-')
    ?(1-Math.hypot(dx/rx,dz/rz))*Math.min(rx,rz)
    :Math.min(rx-Math.abs(dx),rz-Math.abs(dz));
}
export interface RampDef {
  id:string; start:Point; end:Point; width:number; rise:number;
  startHeight:number; endHeight:number; material:'earth'|'stone'|'rock';
}
export interface TerrainDef {
  id:string;
  /** The actual walk surface AND ground mesh elevation, including intact decks.
   * Render bridge slab top at deckHeight; never add an invisible flat floor.
   * Water beds are below y and their blocked pieces leave intact bridge gaps. */
  height(point:Point):number;
  atlasBanks?:ReturnType<typeof atlasBanks>;
  waters:WaterDef[]; bridges:BridgeDef[]; brokenBridges:BrokenBridgeDef[];
  liftBridge?:LiftBridgeDef;
  mineCrossing?:{deck:BridgeDef;outward:1|-1};
  groundHeight?(point:Point):number;
  gorges:GorgeDef[];
  ramps:RampDef[];
  /** Merge with area.obstacles for navigation and physical collision. Water is
   * owned here, so WorldData does not also include solid water boxes. */
  barriers:Obstacle[];
}

const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const point=(x:number,z:number):Point=>({x,z});
type RampSpec=[string,number,number,number,number,number];
// These are broad landforms with a low plateau and a high plateau connected by
// a continuous dry ramp. Their gradients are analytic, not decorative noise.
const RAMP_SPECS:Record<string,RampSpec>={
  S03:['s03-cemetery-rise',0,-50,0,25,1.6],
  S04:['s04-bridge-bank',-12,0,32,0,3.4],
  S05:['s05-birch-ridge',-15,0,45,0,2.2],
  S06:['s06-dry-platform',0,-38,0,22,1],
  S07:['s07-mill-street',0,-40,0,30,1.2],
  S08:['s08-quarry-high-road',-18,0,42,0,4.2],
  S09:['s09-camp-terrace',0,-20,0,44,2.4],
  S10:['s10-north-wall-slope',0,18,0,58,2],
  S11:['s11-tower-ascent',0,0,0,40,5.2],
  S12:['s12-oath-court',0,-26,0,35,3.2],
  S13:['s13-quarry-ramp',-30,0,35,0,3.8],
  S14:['s14-manor-court',0,-35,0,38,1.4],
  S15:['s15-canal-dyke',-30,0,48,0,1.8],
  S16:['s16-highland-pass',-40,0,42,0,3.1],
  S17:['s17-cliff-platform',0,-30,0,40,4.4],
  S18:['s18-old-cart-slope',0,-30,0,34,1.1],
  S19:['s19-arrow-bank',-35,0,34,0,3],
  S20:['s20-iron-ridge',-35,0,32,0,4],
  'U1-01':['u101-loading-ramp',0,-20,0,34,1.4],
  'U1-02':['u102-dry-ramp',-25,-12,5,-12,5],
  'U1-03':['u103-extraction-ramp',-40,0,35,0,3],
  'U1-04':['u104-residential-terrace',0,-30,0,30,1.1],
  'U1-05':['u105-work-band',-30,0,40,0,1.6],
  'U2-01':['u201-dry-stair-approach',0,-30,0,25,1.2],
};
type WaterSpec=[string,number,number,number,number,WaterDef['kind']];
const WATER_SPECS:Record<string,WaterSpec[]>={
  S01:[['s01-stonebridge-river',14,0,6,180,'river']],
  S02:[['s02-south-harbor',-38,-28,22,18,'harbor']],
  S06:[['s06-reed-pool',43,0,12,22,'pool']],
  S07:[['s07-waterwheel-race',-42.4,43,6.8,18,'canal']],
  S11:[['s11-broken-bridge-gully',-10,-23,6,18,'river']],
  S14:[['s14-wet-wood-pool',-53,-44,12,10,'pool']],
  S15:[['s15-old-pump-canal',-47,-29,16,30,'canal']],
  'S01-T4':[['t4-warehouse-waterfront',-6.5,-4.35,3.15,3.5,'harbor']],
  'U2-01':[['u201-retreated-water',-42,-25,13,22,'canal']],
};

function bridge(id:string,x:number,z:number,width:number,depth:number,axis:BridgeDef['axis'],deckHeight:number,material:BridgeDef['material']):BridgeDef{
  const supports:Point[]=[];
  for(const a of [-1,1])for(const b of [-1,1])supports.push({x:x+a*width*.32,z:z+b*depth*.32});
  return {id,x,z,width,depth,axis,deckHeight,material,supports};
}
interface Rect extends Point {width:number;depth:number}
// Subtract the deck footprint from water collision, retaining separately
// addressable water strips on both sides rather than an invisible river wall.
function subtract(rect:Rect,cut:Rect):Rect[]{
  const left=Math.max(rect.x-rect.width/2,cut.x-cut.width/2),right=Math.min(rect.x+rect.width/2,cut.x+cut.width/2);
  const south=Math.max(rect.z-rect.depth/2,cut.z-cut.depth/2),north=Math.min(rect.z+rect.depth/2,cut.z+cut.depth/2);
  if(right<=left||north<=south)return [rect];
  const result:Rect[]=[];
  const add=(x1:number,z1:number,x2:number,z2:number)=>{if(x2-x1>.01&&z2-z1>.01)result.push({x:(x1+x2)/2,z:(z1+z2)/2,width:x2-x1,depth:z2-z1});};
  add(rect.x-rect.width/2,rect.z-rect.depth/2,left,rect.z+rect.depth/2);
  add(right,rect.z-rect.depth/2,rect.x+rect.width/2,rect.z+rect.depth/2);
  add(left,rect.z-rect.depth/2,right,south);
  add(left,north,right,rect.z+rect.depth/2);
  return result;
}

const cache=new WeakMap<AreaDef,TerrainDef>();
function curvedWaterBarriers(w:WaterDef,area:AreaDef):Rect[]{
  const rows=w.banks!,out:Rect[]=[];
  for(let i=0;i<rows.length-1;){
    let j=i+1;
    // Merge successive nearly straight rows, keeping the solid shore within
    // one walking radius of the surveyed curve.
    let left=Math.min(rows[i][0],rows[j][0]),right=Math.max(rows[i][1],rows[j][1]);
    while(j+1<rows.length&&Math.abs(rows[j+1][0]-rows[i][0])<.28&&Math.abs(rows[j+1][1]-rows[i][1])<.28){
      j++;left=Math.min(left,rows[j][0]);right=Math.max(right,rows[j][1]);
    }
    left=Math.max(-area.width/2,left);right=Math.min(area.width/2,right);
    const south=Math.max(-area.depth/2,w.z-w.depth/2+i),north=Math.min(area.depth/2,w.z-w.depth/2+j);
    if(right>left&&north>south)out.push({x:(left+right)/2,z:(south+north)/2,width:right-left,depth:north-south});
    i=j;
  }
  return out;
}
// Height is sampled by movement, collision, actors and effects. Keep bank
// interpolation outside that hot path instead of allocating a closure per bank.
const shore=(distance:number,half:number,width:number)=>1-smooth((distance-half)/width);
import {riverDistrict} from '../../data/chapters/chapter-03/RiverFields';
export function getTerrain(area:AreaDef):TerrainDef{
  if(riverDistrict(area.id)&&area.width===360)return {id:area.id,height:()=>0,waters:[],bridges:[],brokenBridges:[],gorges:[],ramps:[],barriers:[]};
  const existing=cache.get(area);if(existing)return existing;
  const campaign=CAMPAIGN_TERRAIN[area.id],spec=RAMP_SPECS[area.id]??campaign?.ramp;
  const ramps:RampDef[]=spec?[{id:spec[0],start:point(spec[1],spec[2]),end:point(spec[3],spec[4]),rise:spec[5],startHeight:0,endHeight:spec[5],width:Math.max(area.width,area.depth),material:area.palette==='stone'||area.kind==='underground'?'rock':'earth'}]:[];
  const baseHeight=(p:Point):number=>{
    let height=0;
    for(let i=0;i<ramps.length;i++){
      const ramp=ramps[i],dx=ramp.end.x-ramp.start.x,dz=ramp.end.z-ramp.start.z;
      height=height+ramp.rise*smooth(((p.x-ramp.start.x)*dx+(p.z-ramp.start.z)*dz)/(dx*dx+dz*dz));
    }
    return height;
  };
  const waters:WaterDef[]=(WATER_SPECS[area.id]??campaign?.waters??[]).map(([id,x,z,width,depth,kind])=>({id,x,z,width,depth,kind,y:baseHeight({x,z})-.65}));
  if(area.id==='S01'){
    waters.push({id:'s01-west-reach',x:-73,z:0,width:16,depth:180,kind:'river',y:-.65});
    for(const w of waters)w.banks=townRiverBanks(w);
  }
  if(area.id==='H18'||area.id==='S02'){
    // Round the heads of both inlets. The ferry pier projects into open
    // water, while the south landing keeps a walkable bank at each end.
    const w=waters[0];
    w.banks=Array.from({length:w.depth+1},(_,i):[number,number]=>{
      const z=w.z-w.depth/2+i;
      if(area.id==='H18'){
        const head=smooth((z+20)/11);
        return [46+2.5*Math.sin((z+19)*.185)+1.4*Math.sin(z*.36)+8*head,98];
      }
      const distance=Math.abs(z-w.z),inset=3.8*smooth((distance-3)/6);
      return [w.x-11+inset+.65*Math.sin(z*.57),w.x+11-inset+.65*Math.sin(z*.71)];
    });
  }
  const gorges:GorgeDef[]=(campaign?.gorges??[]).map(([id,x,z,width,depth,drop,kind,walkable])=>({id,x,z,width,depth,drop,kind,walkable,bankWidth:9,y:baseHeight({x,z})-drop}));
  const bridges:BridgeDef[]=area.id==='S01'?[
    bridge('s01-complete-stone-bridge',14,0,12,4.8,'x',0,'stone'),
    bridge('s01-west-towpath-bridge',-68,22,13.2,3.6,'x',0,'stone'),
    bridge('s01-south-quay',-15,-66,10,3.3,'x',0,'wood'),
  ]
    :area.id==='S02'?[bridge('s02-working-wooden-landing',-38,-28,36,6,'x',0,'wood')]
    :area.id==='S11'?[bridge('s11-repaired-gully-crossing',-10,-18,20,6,'x',0,'wood')]
    :(campaign?.bridges??[]).map(campaignBridge);
  function campaignBridge([id,x,z,width,depth,axis,material]:NonNullable<typeof campaign.bridges>[number]){
    return bridge(id,x,z,width,depth,axis,baseHeight({x,z}),material);
  }
  const lift=campaign?.lift;
  const liftDeck=lift?campaignBridge(lift.bridge):undefined;
  const liftBridge:LiftBridgeDef|undefined=lift&&liftDeck?{deck:liftDeck,requires:lift.requires,exit:lift.exit,
    closedBarrier:{...liftDeck,height:2.5,kind:'bridge-limit'}}:undefined;
  const decks=liftBridge?[...bridges,liftBridge.deck]:bridges;
  const mineCrossing:TerrainDef['mineCrossing']=campaign?.mineCrossing?{deck:decks[0],outward:campaign.mineCrossing==='fort'?1:-1}:undefined;
  if(mineCrossing){
    const deck=mineCrossing.deck;
    // The bend clears the two other fort roads north of the bridge.
    // Use the very same one-metre survey on both maps, including the far bank.
    const depth=200,banks=Array.from({length:depth+1},(_,i):[number,number]=>{
      const s=i-depth/2,bend=17*smooth((s-6)/13),wear=smooth((Math.abs(s)-2)/5);
      const centre=deck.x+bend+wear*(1.2*Math.sin(s*.23)+.65*Math.sin(s*.51));
      const radius=5.75+wear*(.67*Math.cos(s*.36)+.55*Math.sin(s*.13));
      return [centre-radius,centre+radius];
    });
    waters.push({id:'highland-millrace',x:deck.x,z:deck.z,width:11.5,depth,y:deck.deckHeight-1.45,kind:'river',banks});
  }
  const brokenBridges:BrokenBridgeDef[]=area.id==='S11'?[{...bridge('s11-broken-old-stone-span',-10,-29,20,3,'x',0,'stone'),gapWidth:6}]:[];
  const barriers:Obstacle[]=waters.flatMap(water=>{
    let pieces:Rect[]=water.banks?curvedWaterBarriers(water,area):[water];
    for(const deck of decks)pieces=pieces.flatMap(piece=>subtract(piece,deck));
    return pieces.map(piece=>({...piece,height:2.5,kind:'water'}));
  });
  if(mineCrossing){
    const {deck,outward}=mineCrossing;
    // Keep the rune centre reachable even with the route planner's clearance.
    // The far leaf is scenery. Walking into the rune never bypasses travel().
    barriers.push({kind:'bridge-limit',x:deck.x+outward*1.5,z:deck.z,width:1.5,depth:deck.depth,height:1});
    for(const side of [-1,1])barriers.push({kind:'bridge-rail',x:deck.x,z:deck.z+side*(deck.depth/2-.09),width:deck.width,depth:.26,height:1});
    for(const bank of [-1,1])for(const side of [-1,1])barriers.push({kind:'bridge-rail',x:deck.x+bank*(deck.width/2+1.14),z:deck.z+side*(deck.depth/2+.39),width:2.72,depth:1.19,height:1});
  }
  // Reuse rectangle subtraction without changing the original water records.
  for(const gorge of gorges.filter(gorge=>!gorge.walkable)){
    let pieces:Rect[]=[gorge];
    for(const deck of decks)pieces=pieces.flatMap(piece=>subtract(piece,deck));
    barriers.push(...pieces.map(piece=>({...piece,height:2.5,kind:'gorge'})));
  }
  const banks=atlasBanks(area);
  if(banks)barriers.push(...banks.barriers);
  if(area.id==='S01'){
    barriers.push(...stonebridgeTrees.filter(p=>waters.every(w=>waterInset(w,p.x,p.z)<-1)),...stonebridgeOutbuildings.map(b=>({...b,kind:'building'})));
  }
  const surfaceHeight=(p:Point,walkableDeck:boolean):number=>{
    let elevation=baseHeight(p);
    for(let waterIndex=0;waterIndex<waters.length;waterIndex++){
      const water=waters[waterIndex];
      // 1.2m beds / 6m banks and 8m bridge approaches keep the combined
      // gradient below35degrees. Smooth endpoints meet flat deck tops exactly.
      // The mill and pump have a masonry lip. Retain a level working
      // apron up to that lip instead of tilting the whole building plot.
      const lined=water.id==='s07-waterwheel-race'||water.id==='s15-old-pump-canal';
      const bank=lined?1.75:water.id==='s01-west-reach'?10:6;
      let depression=shore(-waterInset(water,p.x,p.z),0,bank)*shore(Math.abs(p.z-water.z),water.depth/2,lined?bank:6);
      for(let deckIndex=0;deckIndex<decks.length;deckIndex++){
        const deck=decks[deckIndex];
        if(waterInset(water,deck.x,deck.z)<-deck.width/2||Math.abs(deck.z-water.z)>water.depth/2+deck.depth/2)continue;
        const across=deck.axis==='x'?Math.abs(p.z-deck.z):Math.abs(p.x-deck.x);
        const half=(deck.axis==='x'?deck.depth:deck.width)/2;
        depression*=smooth((across-half)/8);
      }
      elevation-=(lined?.69:water.id==='highland-millrace'?.48:1.2)*depression;
    }
    for(let gorgeIndex=0;gorgeIndex<gorges.length;gorgeIndex++){
      const gorge=gorges[gorgeIndex];
      let depression=shore(Math.abs(p.x-gorge.x),gorge.width/2,gorge.bankWidth)*shore(Math.abs(p.z-gorge.z),gorge.depth/2,gorge.bankWidth);
      if(gorge.kind==='quarry'&&area.id==='H04'){
        const along=smooth((gorgeEdge(gorge,p.x,p.z)+2)/(gorge.depth/2+2));
        depression=(Math.floor(along*4)+smooth(along*4%1))/4;
      }
      for(const deck of decks){
        if(!walkableDeck&&deck===liftBridge?.deck)continue;
        if(Math.abs(deck.x-gorge.x)>gorge.width/2+deck.width/2||Math.abs(deck.z-gorge.z)>gorge.depth/2+deck.depth/2)continue;
        const across=deck.axis==='x'?Math.abs(p.z-deck.z):Math.abs(p.x-deck.x),half=(deck.axis==='x'?deck.depth:deck.width)/2;
        depression*=smooth((across-half)/8);
      }
      elevation-=gorge.drop*depression;
    }
    // Only expanded campaign decks flatten their inherited broad slope. This
    // leaves every original first-chapter height calculation unchanged.
    if(campaign?.bridges?.length||liftBridge)for(const deck of decks){
      if(!walkableDeck&&deck===liftBridge?.deck&&!mineCrossing)continue;
      const along=deck.axis==='x'?Math.abs(p.x-deck.x):Math.abs(p.z-deck.z),across=deck.axis==='x'?Math.abs(p.z-deck.z):Math.abs(p.x-deck.x),halfLength=(deck.axis==='x'?deck.width:deck.depth)/2,halfWidth=(deck.axis==='x'?deck.depth:deck.width)/2;
      const weight=(1-smooth((along-halfLength)/8))*(1-smooth((across-halfWidth)/8));
      if(weight===1)elevation=deck.deckHeight;else if(weight>0)elevation+=(deck.deckHeight-elevation)*weight;
    }
    return elevation;
  };
  const terrain:TerrainDef={id:area.id,atlasBanks:banks,height:p=>surfaceHeight(p,true),waters,bridges,brokenBridges,gorges,ramps,barriers,mineCrossing,
    ...(liftBridge?{liftBridge,groundHeight:(p:Point)=>surfaceHeight(p,false)}:{})};cache.set(area,terrain);return terrain;
}

import {HouseGeometry,type P} from './HouseGeometry';
import {waterX,type BridgeDef,type TerrainDef} from './Terrain';

// One opaque batch for fixed stonework, a separate child of the lift for
// everything that moves. Small fittings sample the brass strip or iron field.
enum Face {Boards,Granite,Oak,Bound,Iron,Brass}
type Works=HouseGeometry<Face>;
const {Boards,Granite,Oak,Bound,Iron,Brass}=Face;
export function worksMesh(){
 return new HouseGeometry<Face>(undefined,0,0,0,0,1,{
  tiles:[0,3.4,2.4,0,0,0],rows:2,splitAt:6,
  regions:[[0,0,.5,.5],[.5,0,.5,.5],[0,.5,.5,.5],[.5,.5,.5,.5],[.53,.59,.44,.32],[.508,.501,.48,.056]],
 });
}
export function usesIronwood(terrain:TerrainDef){
 return terrain.bridges.some(b=>b.material==='wood')||!!terrain.mineCrossing||['S07','S15','H04','H05','H07','H15','H19'].includes(terrain.id);
}

// Local Z runs along the road. Transverse planks have a single continuous
// pair of inset straps. End grain and side girders sit below the tread.
export function timberSpan(mesh:Works,deck:BridgeDef){
 const east=deck.axis==='x',span=east?deck.depth:deck.width,run=east?deck.width:deck.depth;
 const g=mesh.frame(deck.x,deck.deckHeight,deck.z,east?1:0,east?0:1);
 const sections=Math.max(1,Math.round(run/4.1)),step=run/sections;
 g.box(0,-.34,0,span,.32,run,Oak,0xbab6ad);
 for(let i=0;i<sections;i++){
  const z=-run/2+i*step;
  g.quad([-span/2,.004,z+step],[span/2,.004,z+step],[span/2,.004,z],[-span/2,.004,z],Boards,i%2?0xd8d8d9:0xdedee0,!!(i%2));
 }
 const count=Math.max(1,Math.ceil((run-.24)/2.3));
 for(const side of [-1,1]){
  const rail=g.frame(side*(span/2-.16),0,0,-side,0);
  rail.box(0,-.49,0,run,.23,.35,Iron,0xbdb4a5);
  for(let i=0;i<=count;i++){
   const x=(i/count-.5)*(run-.24);
   rail.box(x,-.29,0,.205,1.19,.21,Oak);
   rail.box(x,.025,0,.255,.23,.26,Bound);
   rail.box(x,.824,0,.24,.104,.245,Brass,0xe0d7bf);
   rail.box(x,.928,0,.194,.039,.2,Iron);
   if(i===count)continue;
   const length=(run-.24)/count,c=x+length/2;
   rail.box(c,.348,0,length-.16,.093,.109,Iron);
   rail.box(c,.687,0,length-.16,.118,.158,Oak,0xffebcb);
   rail.box(c,.801,0,length-.18,.027,.167,Iron,0xffedc9);
   if(i%2===0)rail.box(c,-.476,0,.28,.322,.39,Bound);
  }
 }
 return {posts:(count+1)*2,runs:2};
}

// The pulley is built in elevation so both banks and the survey camera see
// the same hub, axle and sheaves. This is fixed rigging, outside the deck.
function sheave(g:Works,x:number,y:number,z:number,r:number){
 const sector=(a:number,s:number):P=>[x+r*s*Math.cos(a),y+r*s*Math.sin(a),z];
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,b=a+Math.PI/8;
  g.quad(sector(a,.71),sector(a,1),sector(b,1),sector(b,.71),i%2?Brass:Bound);
  if(i%2===0)g.beam([x,y,z-.03],sector(a,.79),r*.14,.068,Iron);
 }
 g.box(x,y-r*.2,z,.39*r,.4*r,.22,Bound);
}
export function bridgeHeads(mesh:Works,deck:BridgeDef){
 const g=mesh.frame(deck.x,deck.deckHeight,deck.z);
 for(const bank of [-1,1]){
  const head=g.frame(bank*(deck.width/2+.48),0,0),fort=bank<0;
  const leg=deck.depth/2+.39;
  for(const side of [-1,1]){
   const post=head.frame(0,0,leg*side);
   post.box(0,-2.2,0,1.54,2.62,1.19,Granite,0xd4dce0);
   post.box(0,.42,0,1.28,.2,1.08,Granite);
   post.box(0,.62,0,.56,5.03,.54,Oak);
   for(const h of [.62,1.47,4.44,5.36])post.box(0,h,0,.633,.32,.614,Bound);
   post.box(0,5.68,0,.76,.15,.73,Iron);
   post.box(0,5.83,0,.58,.074,.55,Brass);
   post.beam([bank*1.7,-.25,0],[0,3.25,0],.26,.31,Oak);
   post.box(bank*1.62,-.68,0,.67,.99,.75,Granite);
   post.box(bank*1.62,.31,0,.61,.19,.6,Bound);
   post.box(-bank*.27,4.96,0,1.84,.28,.43,Oak);
   post.beam([0,3.85,0],[-bank*.97,5.07,0],.15,.22,Iron);
   sheave(post,-bank*.88,5.02,.265,.405);
   post.box(-bank*1.16,.04,-side*.28,.068,4.92,.068,Iron);
   post.box(bank*.52,2.08,.23,.074,2.94,.074,Iron);
   post.box(bank*.52,1.35,.23,.37,.91,.4,Bound);
  }
  // The fort end carries a heavier lintel and two stone wing walls.
  if(fort){
   const lintel=head.frame(0,0,0,1,0);
   lintel.box(0,5.13,0,leg*2+.25,.27,.46,Oak);
   for(const s of [-1,1]){
    lintel.beam([s*leg,3.75,0],[s*(leg-1.38),5.24,0],.21,.25,Oak);
    lintel.box(s*(leg+1.29),-1.35,0,1.8,2.41,.81,Granite);
    lintel.box(s*(leg+1.29),1.06,0,1.92,.17,.92,Granite,0xffeed4);
   }
  }
 }
}

// Centre lines in metres. Keep the loaded cart on the quarry's upper bench.
export const mineTracks:Readonly<Partial<Record<string,readonly [number,number,number,number,number]>>>={
 H04:[34,11,-1,.63,8],H05:[29,-24,1,.17,12],H15:[38,-24,1,0,9],
};

function riverRock(mesh:Works,terrain:TerrainDef,deck:BridgeDef){
 const water=terrain.waters[0];
 for(const side of [-1,1]){
  // A chipped lip follows the actual survey instead of the coarse ground
  // triangles. It returns under the dry bank and below the water surface.
  const section=(i:number):P[]=>{
   const z=deck.z+i,x=waterX(water,z,side<0?0:1),chip=.21*Math.sin(i*7.4+side*16);
   const top=terrain.height({x,z});
   return [[x+side*1.45,top-.38,z],[x+side*.34,top+.04+chip*.31,z],
    [x-side*(.6+chip),water.y+.56+chip,z],[x-side*(1.3+chip),water.y-.18,z]];
  };
  let a=section(-19);
  for(let i=-18;i<=19;i++){
   const b=section(i);
   if(Math.abs(i-.5)>deck.depth/2)for(let k=0;k<3;k++){
    mesh.quad(a[k],b[k],b[k+1],a[k+1],Granite,[0xfff8ee,0xd4d8d5,0x8fa8ac][k],i%2===0);
   }
   a=b;
  }
 }
}

// Timber quay faces sit on the water side of the existing harbour limits.
// Divide the retaining walls at the actual deck so the approach stays open.
function quays(mesh:Works,terrain:TerrainDef){
 const water=terrain.waters[0],deck=terrain.bridges[0];
 if(!water||!deck||water.kind!=='harbor'||deck.axis!=='x'||!terrain.id.startsWith('B'))return;
 const g=mesh.frame(water.x,water.y,water.z);
 for(const side of [-1,1]){
  const zEnd=side*(water.depth/2-.36);
  if(Math.abs(water.z+zEnd-deck.z)>deck.depth/2+.42){
   const n=Math.ceil(water.width/3.5),step=(water.width-1.36)/n;
   for(let i=0;i<n;i++){
    const along=(i+.5-n/2)*step;
    g.box(along,-.65,zEnd,step-.024,1.02,.62,Granite,0xded9cc);
    g.box(along,.37,zEnd,step-.029,.16,.69,Oak,0xefe7de);
    if(i%2===0)g.box(along,-.4,zEnd-side*.42,.32,1.46,.34,Bound);
   }
  }
  const x=side*(water.width/2-.36);
  for(const dir of [-1,1]){
   const start=deck.z-water.z+dir*(deck.depth/2+.3),end=dir*(water.depth/2-.3);
   const length=(end-start)*dir;if(length<1)continue;
   const count=Math.ceil(length/3.7),span=length/count;
   for(let i=0;i<count;i++){
    const z=start+dir*span*(i+.5);
    g.box(x,-.48,z,.63,.96,span-.018,Granite,0xa4a59b);
    g.box(x,.48,z,.74,.16,span-.032,Oak,0xe4d8bb);
    if(i===0||i===count-1)g.box(x-side*.42,-.38,z,.36,1.5,.36,Bound);
   }
  }
 }
}
// Face the intake and outfall into the channel. All fittings stay inside
// the existing wet rectangle, clear of the towpath and the mill chest.
function sluices(mesh:Works,terrain:TerrainDef){
 const water=terrain.waters[0],width=water.width-.32;
 const count=terrain.id==='S07'?2:5,step=width/count;
 const race=mesh.frame(water.x,water.y,water.z);
 for(const dir of [-1,1]){
  const end=race.frame(0,0,dir*(water.depth/2-.63),0,-dir);
  end.box(0,-.36,-.12,width,1.78,.77,Granite,0x918d82);
  end.box(0,1.42,-.04,width+.14,.18,.99,Granite,0xded7c9);
  for(let i=0;i<count;i++){
   const x=(i+.5)*step-width/2,r=step/2-.34;
   const bay=end.frame(x,0,.32);
   // Dark recessed mouth behind individual keyed stones and iron bars.
   bay.panel(0,-.06,0,r*2,.53,Iron,0x423e36);
   for(let j=0;j<8;j++){
    const a=j*Math.PI/8,b=a+Math.PI/8;
    const p:P=[r*Math.cos(a),.46+.65*Math.sin(a),0],q:P=[r*Math.cos(b),.46+.65*Math.sin(b),0];
    bay.quad([0,.46,0],p,q,[0,.46,0],Iron,0x423e36);
   }
   bay.arch(0,.46,.09,r,.65,.24,.29,Granite,0xe3d9c0,9);
   for(const sign of [-1,1])bay.box(sign*(r+.12),-.16,.09,.24,.64,.29,Granite,0xc2b5a3);
   for(let j=-2;j<=2;j++)bay.box(j*r*.33,-.06,.05,.069,1.17-.08*j*j,.08,Iron);
  }
  if(dir===1)continue;
  end.box(0,1.89,.12,width-.35,.17,.22,Oak);
  for(let i=0;i<=count;i++){
   const x=(i-count/2)*(width-.67)/count;
   end.box(x,1.6,.12,.21,.62,.23,Bound);
   end.box(x,2.2,.12,.25,.07,.27,Brass);
  }
  sheave(end,0,1.98,.25,.44);
 }
 const mill=terrain.id==='S07';
 const side=mill?-1:1;
 // The timber stays below the wheel and the pump's copper elbow.
 const chute=race.frame(side*(water.width/2-.64),0,mill?-3.5:0,side,0);
 chute.box(0,.34,0,2.55,.17,1.38,Boards,0xb49d79);
 for(const s of [-1,1]){
  chute.box(s*1.24,.38,0,.16,.47,1.41,Oak);
  chute.box(s*1.15,-.23,-.58,.24,1.19,.25,Bound);
 }
}
export function industrialDetails(mesh:Works,terrain:TerrainDef){
 quays(mesh,terrain);
 if(terrain.id==='S07'||terrain.id==='S15')sluices(mesh,terrain);
 if(terrain.mineCrossing)riverRock(mesh,terrain,terrain.mineCrossing.deck);
 if(terrain.id==='H07'){
  const deck=terrain.bridges[0],g=mesh.frame(deck.x,deck.deckHeight,deck.z);
  for(const side of [-1,1]){
   g.arch(0,-2.25,side*2.95,3.45,1.54,.44,.86,Granite,0xc8c5ba);
   g.box(0,-.35,side*3.2,9,.32,.44,Granite);
  }
 }
 if(terrain.id==='H19'){
  const water=terrain.waters[0],g=mesh.frame(water.x,water.y,water.z+5);
  for(const side of [-1,1]){
   for(const offset of [-1,1]){
    const length=water.depth/2-4.5+offset*(water.z-terrain.bridges[0].z);
    const z=terrain.bridges[0].z+offset*(4.5+length/2)-water.z-5;
    g.box(side*5.69,-.32,z,.59,1.18,length,Granite,0xc1cbcd);
    g.box(side*5.69,.86,z,.61,.11,length,Granite);
   }
   g.box(side*5.18,-.2,0,1.18,3.24,1.33,Granite);
   g.box(side*5.18,3.04,0,1.31,.22,1.45,Bound);
   g.box(side*4.49,0,0,.23,2.81,.75,Iron);
  }
  for(let i=0;i<5;i++)g.box(0,.08+i*.4,0,8.84,.38,.4,Oak,0xe2ddd8);
  for(const x of [-3.6,-1.1,1.1,3.6])g.box(x,0,0,.21,2.17,.5,Bound);
 }
 const track=mineTracks[terrain.id];
 if(!track)return;
 const [x,z,slope,drift,n]=track;
 const point=(i:number,offset:number,h:number):P=>{
  const p={x:x+drift*i+offset,z:z+slope*i};
  return [p.x,terrain.height(p)+h,p.z];
 };
 for(let i=0;i<n;i++){
  const end=1.04+.055*Math.cos(i*5);
  for(const side of [-1,1]){
   mesh.quad(point(i,0,.052),point(i,side*end,.052),point(i+.21,side*end,.052),point(i+.21,0,.052),Oak,0xe8e0d2);
  }
  for(const side of [-1,1]){
   const l=side*.68-.072,r=l+.144;
   mesh.quad(point(i,l,.084),point(i,r,.084),point(i+1,r,.084),point(i+1,l,.084),Iron);
   mesh.quad(point(i,l,.096),point(i+.18,l,.096),point(i+.18,r,.096),point(i,r,.096),Brass,0xcbb89f);
  }
 }
}

import type {AreaDef,Point} from '../../core/Contracts';
import type {MapArtProfile} from '../../data/world/MapArt';
import {gorgeEdge,waterInset,type TerrainDef} from './Terrain';

const clamp=(value:number)=>Math.max(0,Math.min(1,value));
const smooth=(value:number)=>{const t=clamp(value);return t*t*(3-2*t);};
const noise=(x:number,z:number)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
export function groundNoise(x:number,z:number){
 const ix=Math.floor(x),iz=Math.floor(z),sx=smooth(x-ix),sz=smooth(z-iz);
 const a=noise(ix,iz),b=noise(ix+1,iz),c=noise(ix,iz+1),d=noise(ix+1,iz+1);
 const lower=a+(b-a)*sx,upper=c+(d-c)*sx;
 return lower+(upper-lower)*sz;
}

// The paved apron has repaired bays and missing corners around the watch
// court. These coordinates define the extent of the paving alone.
const WATCH_PAVING=[
 [-28,5],[-24,-7],[-20,-17],[-10,-17],[-6,-22],[6,-22],[11,-15],
 [22,-18],[25,-9],[20,-4],[27,9],[18,18],[8,16],[1,23],[-11,17],[-20,21],[-26,12],
] as const;

function watchPavingDistance(x:number,z:number){
 let inside=false,closest=Infinity;
 for(let i=0,j=WATCH_PAVING.length-1;i<WATCH_PAVING.length;j=i++){
  const [ax,az]=WATCH_PAVING[j],[bx,bz]=WATCH_PAVING[i],dx=bx-ax,dz=bz-az;
  const along=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
  closest=Math.min(closest,(x-ax-along*dx)**2+(z-az-along*dz)**2);
  if((az>z)!==(bz>z)&&x<ax+dx*(z-az)/dz)inside=!inside;
 }
 return Math.sqrt(closest)*(inside?1:-1);
}

/** Mark the area beside actual roads once; follow local surface uses without
 * adding geometry, colliders or scene-specific rules to movement code. */
export function groundVariation(area:AreaDef,terrain:TerrainDef,art:MapArtProfile,roads:readonly {path:Point[];width:number}[]){
 const cell=2,x0=-area.width/2-36,z0=-area.depth/2-36;
 const cols=Math.ceil((area.width+72)/cell)+1,rows=Math.ceil((area.depth+72)/cell)+1;
 const roadMask=new Float32Array(cols*rows);
 for(const {path,width} of roads)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,span=dx*dx+dz*dz;
  if(span<.001)continue;
  const reach=width/2+5;
  const minX=Math.floor((Math.min(a.x,b.x)-reach-x0)/cell),maxX=Math.ceil((Math.max(a.x,b.x)+reach-x0)/cell);
  const minZ=Math.floor((Math.min(a.z,b.z)-reach-z0)/cell),maxZ=Math.ceil((Math.max(a.z,b.z)+reach-z0)/cell);
  for(let j=minZ;j<=maxZ;j++)for(let k=minX;k<=maxX;k++){
   if(j<0||j>=rows||k<0||k>=cols)continue;
   const x=x0+k*cell-a.x,z=z0+j*cell-a.z,t=clamp((x*dx+z*dz)/span);
   const edge=Math.hypot(x-t*dx,z-t*dz)-width/2;
   const index=j*cols+k;roadMask[index]=Math.max(roadMask[index],smooth(1-edge/5));
  }
 }
 const nearRoad=(x:number,z:number)=>{
  const u=Math.max(0,Math.min(cols-1.001,(x-x0)/cell)),v=Math.max(0,Math.min(rows-1.001,(z-z0)/cell));
  const col=Math.floor(u),row=Math.floor(v),i=row*cols+col,sx=u-col,sz=v-row;
  const a=roadMask[i]+(roadMask[i+1]-roadMask[i])*sx,b=roadMask[i+cols]+(roadMask[i+cols+1]-roadMask[i+cols])*sx;
  return a+(b-a)*sz;
 };
 const courtyard=area.id==='S10'?(area.enemies.find(enemy=>enemy.bossId==='BOSS_R1')??{x:0,z:5}):undefined;
 const stone=art.ground.key==='cobble'||art.ground.key==='flagstone';
 const highland=/^H\d\d$/.test(area.id);
 const upland=highland&&(art.groundVariation?.key==='meadow'||art.groundVariation?.key==='forest');
 const naturalCave=area.kind==='underground'&&!stone;
 const crypt=area.id==='S17'||/^U[12]-\d\d$/.test(area.id);
 // Flagstone survives at inhabited thresholds and the faces of old workshops.
 // Beyond these aprons the same bedding breaks through the travelling surface.
 const aprons=crypt?[...area.buildings,...area.exits,...area.objects.filter(p=>p.actor||p.action==='meeting'||p.action==='checkpoint')]:[];
 const seed=area.id.split('').reduce((n,c)=>(n*17+c.charCodeAt(0))%157,0);
 return (x:number,z:number)=>{
  const grain=groundNoise(x/3.8+seed,z/3.8-seed);
  const driftX=8*(groundNoise(x/12+seed,z/12)-.5),driftZ=8*(groundNoise(x/12,z/12+seed+19)-.5);
  const patches=groundNoise((x*.9+z*.44+driftX)/11+seed,(z*.9-x*.44+driftZ)/12);
  const patch=smooth((.72*patches+.28*grain-.23)/.56);
  const shoulder=nearRoad(x,z);
  if(upland){
   let worn=shoulder;
   for(const b of area.buildings){
    const edge=Math.max(Math.abs(x-b.x)-b.width/2,Math.abs(z-b.z)-b.depth/2);
    worn=Math.max(worn,1-smooth((edge+grain*.85)/4.2));
   }
   // Moss and pine litter survive between outcrops, away from cart traffic.
   const cover=smooth((patch+.12*grain-.21)/.58);
   return (.14+.83*cover)*(1-.9*worn);
  }
  if(courtyard){
   const distance=watchPavingDistance(x-courtyard.x,z-courtyard.z);
   const edge=distance+(grain-.5)*3.8+(patches-.5)*2;
   const paving=smooth((edge+2.5)/5.1),wear=.09+.09*patch;
   return paving*(1-wear)+(1-paving)*.20*patch;
  }
  if(crypt){
   const rim=terrain.atlasBanks?.distance(x,z)??-14;
   const seam=groundNoise((x+.56*z)/16+seed,(z-.56*x)/4.2-seed);
   const strata=smooth((.55*seam+.29*patch+.16*grain-.41)/.30);
   let apron=0;
   for(const p of aprons){
    const dx=(x-p.x)/7.3,dz=(z-p.z)/4.6;
    apron=Math.max(apron,smooth(1.45-dx*dx-dz*dz+(grain-.5)*.62));
   }
   const travelled=Math.max(apron,shoulder*(.49+.51*patch));
   const rockRim=smooth((rim+5+(grain-.5)*2.4)/5);
   if(!stone)return clamp(.84*travelled+.18*patch-.41*strata)*(1-rockRim);
   return clamp(Math.max(rockRim,.11+.71*strata+.19*patch)*(1-.83*travelled));
  }
  if(area.kind==='underground'){
   const rim=terrain.atlasBanks?.distance(x,z)??-12;
   return naturalCave
    ?clamp(.68*shoulder+.30*patch)*(1-smooth((rim+3)/4))
    : Math.max(.58*patch*(1-.73*shoulder),.86*smooth((rim+7)/8));
  }
  let bank=terrain.atlasBanks?1-smooth(Math.abs(terrain.atlasBanks.distance(x,z))/8):0;
  for(const water of terrain.waters){
   const edge=Math.min(waterInset(water,x,z),water.depth/2-Math.abs(z-water.z));
   bank=Math.max(bank,1-smooth(Math.abs(edge)/7));
  }
  if(art.ground.key==='wet-earth')return clamp(.12+patch*.77+shoulder*.11)*(1-.84*bank);
  // Soft turf recedes along travelled shoulders and dry rises. Litter collects
  // in sheltered woodland, while the actual ribbon keeps its earth surface.
  if(art.ground.key==='meadow')return clamp(.15+.55*patch+.26*shoulder-.22*bank);
  if(art.ground.key==='forest')return clamp(.22+.55*patch+.15*shoulder-.22*bank);
  if(stone&&(area.campaignRegion==='R3'||area.campaignRegion==='R4')){
   // Worn flagstones by the river give way to silt at the waterline.
   // In the capital, inset setts wrap the raised plinths and street edges.
   let yard=0;
   for(const b of area.buildings){
    const edge=Math.max(Math.abs(x-b.x)-b.width/2,Math.abs(z-b.z)-b.depth/2);
    yard=Math.max(yard,1-smooth((edge-1+grain)/3));
   }
   return area.campaignRegion==='R4'
    ?clamp(.12*patch+.72*yard+.52*shoulder*(1-yard))
    :Math.max(.73*patch*(1-.78*Math.max(yard,shoulder)),.8*bank);
  }
  if(stone)return Math.max(.67*patch*(1-.55*shoulder),.63*bank);
  if(art.ground.key==='bedrock'){
   let cut=0;
   for(const gorge of terrain.gorges)cut=Math.max(cut,smooth((gorgeEdge(gorge,x,z)+2)/5));
   return clamp(.22+patch*.52+shoulder*.36+bank*.15)*(1-.74*cut);
  }
  return clamp(.10+patch*.56+shoulder*.38+bank*.12);
 };
}

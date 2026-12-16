import {Color,EffectAsset,Material,Mesh,MeshRenderer,Node,Texture2D,Vec4,gfx,primitives,utils} from 'cc';
import {ironwood,MAP_ART_SURFACES,type MapArtProfile,type MapArtSurface} from '../../data/world/MapArt';
import {bridgeHeads,industrialDetails,timberSpan,worksMesh} from './HighlandWorks';
import {gorgeEdge,waterInset,waterX} from './Terrain';
import {marketPaving,townGround,townPlots,type TownGround} from '../../data/world/StonebridgeTown';
import type {SceneBuilder,FlatEnvironmentPatch} from './SceneBuilder';
import type {BridgeDef} from './Terrain';

type Geometry={positions:number[];normals:number[];uvs:number[];colors:number[];indices:number[]};
type BridgeBatch={surface:MapArtSurface;tint:string;geometry:Geometry};
const smooth=(value:number)=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};

/** Painted water edges and continuous, metre-aligned bridge structures.
 * All geometry is visual only: the original terrain, decks and colliders keep
 * ownership of walkable space, water barriers and the broken-bridge gap. */
export class PaintedTerrainDetails {
 private readonly root:Node;
 private readonly meshes=new Set<Mesh>();
 private readonly materials=new Map<string,Material>();
 private readonly waterNodes=new Set<Node>();
 private readonly boxes=new Map<string,ReturnType<typeof primitives.box>>();
 private readonly bridgeBatches=new Map<string,BridgeBatch>();
 private disposed=false;
 private bridgesBuilt=false;
 private waterPatches=0;
 private waterVertices=0;
 private bridgeRailingRuns=0;
 private bridgeBeams=0;
 private bridgePosts=0;
 private bridgeSupportPiers=0;
 private bridgeBatchCount=0;
 private gorgePatches=0;
 private canalRims=0;

 constructor(private readonly world:SceneBuilder,parent:Node,private readonly style:MapArtProfile,private readonly textures:ReadonlyMap<string,Texture2D>,private readonly waterEffect?:EffectAsset){
  this.root=new Node('PaintedTerrainDetails');this.root.layer=world.root.layer;parent.addChild(this.root);
 }

 private texture(surface:MapArtSurface):Texture2D{
  const texture=this.textures.get(surface.resource);
  if(!texture)throw new Error('Missing painted terrain detail texture '+surface.resource);
  return texture;
 }

 private material(surface:MapArtSurface,tint:string,blend=false):Material{
  const key=surface.resource+':'+tint+':'+blend,cached=this.materials.get(key);if(cached)return cached;
  const material=new Material();material.name=blend?'PaintedWaterEdge':'PaintedBridgeStructure';
  if(surface.key==='water'){
   if(!this.waterEffect)throw new Error('Missing water effect for '+this.world.area.id);
   material.name='PaintedWater';material.initialize({effectAsset:this.waterEffect});
   // Vary the ambient colour for vaults and sheltered marshes without
   // projecting blue-black shapes from boats or quays onto the ripples.
   if(this.world.area.kind==='underground'){
    material.setProperty('sunlit',new Vec4(.115,.46,.50,1));
    material.setProperty('shallows',new Vec4(.35,.64,.61,1));
   }else if(this.world.area.id==='S07'||this.world.area.id==='S15'){
    // Reflected stone and silt in the narrow millrace and pump channel.
    material.setProperty('sunlit',new Vec4(.095,.47,.49,1));
    material.setProperty('shallows',new Vec4(.40,.67,.56,1));
   }else if(this.style.family==='reed-marsh'&&!this.world.area.id.startsWith('H')){
    material.setProperty('sunlit',new Vec4(.085,.535,.59,1));
    material.setProperty('shallows',new Vec4(.43,.78,.72,1));
   }
   material.setProperty('mainTexture',this.texture(surface));
   this.materials.set(key,material);return material;
  }
  material.initialize({effectName:'builtin-unlit',technique:blend?1:0,
   defines:{USE_TEXTURE:true,USE_VERTEX_COLOR:true,USE_INSTANCING:false},
   states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:!blend}}});
  if(!material.passes.length){material.destroy();throw new Error('Painted terrain details require builtin-unlit');}
  material.setProperty('mainColor',new Color().fromHEX(tint));material.setProperty('mainTexture',this.texture(surface));material.setProperty('tilingOffset',new Vec4(1,1,0,0));
  this.materials.set(key,material);return material;
 }

 private renderer(node:Node,mesh:Mesh,material:Material):MeshRenderer{
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;return renderer;
 }

 /** Sample the narrow fade at sub-metre spacing and the softer depth gradient
  * on a coarser grid through the middle of the water. */
 private waterAxis(length:number):number[]{
  const half=length/2,distances=new Set<number>([0,length]);
  for(const distance of [.12,.25,.4,.6,.85])if(distance<half){distances.add(distance);distances.add(length-distance);}
  for(let distance=1.4;distance<length-1.2;distance+=1.4)distances.add(distance);
  return Array.from(distances).sort((a,b)=>a-b).map(distance=>distance-half);
 }

 water(patch:FlatEnvironmentPatch):void{
  if(this.disposed||!this.root.isValid||patch.kind!=='water'||!patch.node.isValid||this.waterNodes.has(patch.node))return;
  const source=patch.node,size=source.worldScale,position=source.worldPosition,width=Math.abs(size.x),depth=Math.abs(size.z);
  if(width<.02||depth<.02)return;
  const water=this.style.water,terrain=this.world.terrain;
  const channel=terrain.waters.find(w=>w.x===position.x&&w.z===position.z);
  const decks=terrain.mineCrossing?[terrain.mineCrossing.deck]:terrain.bridges.filter(b=>
   channel&&Math.abs(b.z-channel.z)<(channel.depth+b.depth)/2&&waterInset(channel,b.x,b.z)>-b.width/2);
  const natural=channel&&!channel.banks&&(channel.kind==='pool'||channel.kind==='river'||terrain.id==='B14');
  const xs=this.waterAxis(width),zs=this.waterAxis(depth),positions:number[]=[],normals:number[]=[],uvs:number[]=[],colors:number[]=[],indices:number[]=[],tile=water.tileMetres;
  for(const z of zs)for(const x of xs){
   const wz=position.z+z,wx=channel?.banks?waterX(channel,wz,x/width+.5):position.x+x;
   const dx=width/2-Math.abs(x),dz=depth/2-Math.abs(z);
   let distance=Math.min(dx,dz);
   if(natural){
    // Round just the corners of the blocked pool and scallop its margins.
    const r=Math.min(width*.32,depth*.32,3.8);
    distance=Math.min(distance,r-Math.hypot(Math.max(0,r-dx),Math.max(0,r-dz)))
     -.24-.16*Math.sin(wx*.89+wz*.73)-.08*Math.cos(wx*2.2-wz*1.45);
   }
   positions.push(wx-position.x,0,z);normals.push(0,1,0);
   // Both views of the lift share coordinates measured from its centre.
   uvs.push((wx-position.x)/tile,z/tile);
   let shadow=8;
   for(const deck of decks)shadow=Math.min(shadow,Math.max(Math.abs(wz-deck.z+.48)-deck.depth/2,Math.abs(wx-deck.x)-deck.width/2));
   colors.push(distance,shadow,0,1);
  }
  const stride=xs.length;
  for(let z=0;z<zs.length-1;z++)for(let x=0;x<xs.length-1;x++){const i=z*stride+x;indices.push(i,i+stride,i+1,i+1,i+stride,i+stride+1);}
  const mesh=utils.createMesh({positions,normals,uvs,colors,indices},undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node('PaintedWater:'+source.name);this.root.addChild(node);node.layer=source.layer;
  node.setWorldPosition(position.x,position.y+Math.abs(size.y)/2+.003,position.z);node.setWorldRotation(source.worldRotation);
  const renderer=this.renderer(node,mesh,this.material(water,water.tint));renderer.priority=-99;
  this.waterNodes.add(source);this.waterPatches++;this.waterVertices+=positions.length/3;
 }

 /** One terrain-following mesh per local material. Fields have their own
  * furrow direction; yard paving runs up to the actual shop thresholds. */
 townGrounds(){
  if(this.world.area.id!=='S01')return;
  const rivers=this.world.terrain.waters,batches=new Map<TownGround,Geometry>();
  const grid=(key:TownGround,cols:number,rows:number,sample:(u:number,v:number)=>[number,number,number,number,number])=>{
   let g=batches.get(key);if(!g){g={positions:[],indices:[],uvs:[],colors:[],normals:[]};batches.set(key,g);}
   const start=g.positions.length/3,market=key==='market';
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,z,tu,tv,alpha]=sample(i/cols,j/rows),n=start+j*(cols+1)+i;
    // Stop the shore and lane paint at the abutments, including the
    // triangles that straddle the first row of stones on each side.
    const overDeck=this.world.terrain.bridges.some(b=>Math.abs(x-b.x)<=b.width/2+.65&&Math.abs(z-b.z)<=b.depth/2+.65);
    const dry=overDeck?0:key==='shore'?1:smooth(-Math.max(...rivers.map(w=>waterInset(w,x,z))));
    g.positions.push(x,this.world.height({x,z},market)+(market?.048:.023),z);g.uvs.push(tu,tv);g.normals.push(0,1,0);g.colors.push(1,1,1,alpha*dry);
    if(i<cols&&j<rows)g.indices.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);
   }
  };
  const softPatch=(key:'leaf'|'lane',cx:number,cz:number,rx:number,rz:number,strength:number)=>{
   const tile=townGround[key].metres;
   grid(key,Math.ceil(rx),Math.ceil(rz),(u,v)=>{
    const a=u*2-1,b=v*2-1,x=cx+a*rx,z=cz+b*rz;
    const taper=1-Math.hypot(a,b),grain=Math.sin(x*.37+z*.17)*.07+Math.cos(z*.41-x*.09)*.05;
    return [x,z,x/tile,z/tile,strength*smooth((taper+grain)*3)];
   });
  };
  for(const tree of this.world.terrain.barriers)if(tree.kind==='orchard')softPatch('leaf',tree.x+.5,tree.z-.4,tree.height*.99,tree.height*.82,.88);
  // Worn shared forecourts join neighbouring buildings into distinct streets.
  for(const [x,z,rx,rz] of [[-28,-20,26,13],[-26,20,26,14],[36,19,23,15],[40,-23,24,14],[-1,-10,20,17],[25,2,14,10],[-10,43,14,8],[-11,-41,13,9]])
   softPatch('lane',x,z,rx,rz,.92);
  for(const [kind,x,z,w,d] of townPlots)softPatch('lane',x,z,w*.73,d*.83,kind==='garden'?.83:.68);
  const plot=(key:TownGround,cx:number,cz:number,w:number,d:number,yaw:number)=>{
   const angle=yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),tile=townGround[key].metres;
   grid(key,Math.ceil(w),Math.ceil(d),(u,v)=>{
    const dx=(u-.5)*w,dz=(v-.5)*d,x=cx+dx*c+dz*s,z=cz-dx*s+dz*c;
    const edge=Math.min(u*w,(1-u)*w,v*d,(1-v)*d),wear=.45+.34*Math.sin(x*1.3+z*.56)+.16*Math.cos(z*2.4);
    // Adjacent limestone aprons share the same joints where their faded edges meet.
    const market=key==='market';
    return [x,z,(market?x:dx)/tile,(market?z:dz)/tile,smooth((edge-wear)/(key==='court'?1.7:.85))];
   });
  };
  for(const [key,x,z,w,d,yaw] of townPlots)plot(key,x,z,w,d,yaw);
  for(const b of this.world.area.buildings){
   const front=b.rotation===180?1:-1;
   plot('court',b.x,b.z+front*(b.enter?1.8:.8),b.width+(b.enter?4:2.4),b.depth+(b.enter?6:3.5),0);
  }
  for(const [x,z,w,d,yaw] of marketPaving)plot('market',x,z,w,d,yaw);
  const quay=this.world.terrain.bridges.find(b=>b.id==='s01-south-quay');
  if(quay)plot('court',quay.x+quay.width/2+1,quay.z,8,6,8);
  const tile=townGround.shore.metres;
  for(const river of rivers)for(const side of [-1,1])grid('shore',7,Math.ceil(river.depth),(u,v)=>{
   const z=river.z+(v-.5)*river.depth,edge=waterX(river,z,side<0?0:1);
   const width=2.5+1.1*Math.sin(z*.12+side)+.4*Math.cos(z*.42),x=edge+side*(u*(width+.7)-.7);
   return [x,z,x/tile,z/tile,smooth(u*7)*smooth((1-u)*3)];
  });
  for(const [key,g] of batches){
   const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);
   const n=new Node('TownGround:'+key);this.root.addChild(n);n.layer=this.world.root.layer;
   const spec=townGround[key],surface:MapArtSurface={key:'earth',resource:spec.resource,tileMetres:spec.metres,tint:key==='market'?'#E9E2CF':'#ffffff'};
   const r=this.renderer(n,mesh,this.material(surface,surface.tint,true));r.priority=key==='market'?-99:key==='leaf'||key==='lane'?-104:-102;
  }
 }

 private batch(stone:boolean):BridgeBatch{
  const key=stone?'stone':'wood',cached=this.bridgeBatches.get(key);if(cached)return cached;
  const tint=stone&&this.world.area.id==='S01'?'#ABA796':stone?this.style.propTints.stone:this.style.propTints.timber;
  const batch:BridgeBatch={surface:stone?this.style.paving:this.style.wood,tint,geometry:{positions:[],normals:[],uvs:[],colors:[],indices:[]}};
  this.bridgeBatches.set(key,batch);return batch;
 }

 /** Cocos owns the native box's topology and per-face UVs. Only world-size UV
  * density, face values and translations are adapted before material batching. */
 private box(stone:boolean,x:number,y:number,z:number,width:number,height:number,depth:number):void{
  if(Math.min(width,height,depth)<=.005)return;
  const key=[width,height,depth].map(value=>value.toFixed(4)).join(',');let primitive=this.boxes.get(key);
  if(!primitive){primitive=primitives.box({width,height,length:depth});this.boxes.set(key,primitive);}
  const batch=this.batch(stone),g=batch.geometry,start=g.positions.length/3,normals=primitive.normals!,uvs=primitive.uvs!,tile=batch.surface.tileMetres;
  for(let vertex=0;vertex<primitive.positions.length/3;vertex++){
   const i=vertex*3,nx=normals[i],ny=normals[i+1],nz=normals[i+2],uScale=Math.abs(nx)>.5?depth:width,vScale=Math.abs(ny)>.5?depth:height;
   g.positions.push(primitive.positions[i]+x,primitive.positions[i+1]+y,primitive.positions[i+2]+z);g.normals.push(nx,ny,nz);
   g.uvs.push(uvs[vertex*2]*uScale/tile,uvs[vertex*2+1]*vScale/tile);
   const shade=ny>.5?1:ny<-.5?.72:nz>.5?.84:nx<-.5?.79:.92;g.colors.push(shade,shade,shade,1);
  }
  for(const index of primitive.indices!)g.indices.push(start+index);
 }

 private bridge(deck:BridgeDef,works:ReturnType<typeof worksMesh>,gapWidth=0):void{
  const axisX=deck.axis==='x',length=axisX?deck.width:deck.depth,span=axisX?deck.depth:deck.width,stone=deck.material==='stone';
  const gap=Math.max(0,Math.min(length,gapWidth));
  const intervals:readonly [number,number][]=gap>0?[[-length/2,-gap/2],[gap/2,length/2]]:[[-length/2,length/2]];
  const offset=Math.max(0,span/2-.22),postWidth=stone?.4:.18;
  const place=(along:number,cross:number,y:number,run:number,height:number,thickness:number)=>this.box(stone,
   deck.x+(axisX?along:cross),y,deck.z+(axisX?cross:along),axisX?run:thickness,height,axisX?thickness:run);
  if(!stone){
   const {posts,runs}=timberSpan(works,deck);
   this.bridgePosts+=posts;this.bridgeRailingRuns+=runs;this.bridgeBeams+=runs*2;
  }else for(const [start,end]of intervals){
   const run=end-start;if(run<postWidth)continue;
   for(const side of [-1,1]){
    const cross=side*offset,center=(start+end)/2;
    place(center,cross,deck.deckHeight+.28,run,.56,.32);
    place(center,cross,deck.deckHeight+.61,run,.10,.4);
    this.bridgeRailingRuns++;this.bridgeBeams+=2;
    // Include both endpoints of every intact run. Post widths stay strictly
    // within those intervals, so a broken span never gains a rail or pillar.
    const first=start+postWidth/2,last=end-postWidth/2,steps=Math.max(1,Math.ceil((last-first)/(stone?2.8:2.4)));
    for(let index=0;index<=steps;index++){
     const along=first+(last-first)*index/steps,height=stone?.79:.94;
     place(along,cross,deck.deckHeight+height/2,postWidth,height,postWidth);this.bridgePosts++;
     if((index===0||index===steps)&&!gap){
      const endInset=index===0?.13:-.13;
      place(along+endInset,cross,deck.deckHeight+.825,.64,.13,.55);
      place(along+endInset,cross,deck.deckHeight+.97,.43,.16,.41);
     }
    }
   }
  }
  if(this.world.terrain.mineCrossing?.deck===deck)return;
  for(const support of deck.supports){
   const along=axisX?support.x-deck.x:support.z-deck.z,pierWidth=stone?.76:.24;
   if(gap>0&&Math.abs(along)<gap/2+pierWidth/2)continue;
   const water=this.world.terrain.waters.find(w=>Math.abs(support.x-w.x)<=w.width/2+2&&Math.abs(support.z-w.z)<=w.depth/2+2);
   const gorge=this.world.terrain.gorges.find(g=>Math.abs(support.x-g.x)<=g.width/2+2&&Math.abs(support.z-g.z)<=g.depth/2+2);
   const bottom=water?water.y-.12:gorge?gorge.y:Math.min(this.world.height(support),deck.deckHeight-.55),top=deck.deckHeight-.08;
   if(top>bottom){this.box(stone,support.x,(bottom+top)/2,support.z,pierWidth,top-bottom,pierWidth);this.bridgeSupportPiers++;}
  }
 }

 registeredBanks():void{
  const banks=this.world.terrain.atlasBanks;if(!banks)return;
  const cave=banks.rock&&(this.world.area.kind==='underground'||this.world.area.id==='S17');
  const firstCave=cave&&(this.world.area.id==='S17'||this.world.area.id.startsWith('U1-'));
  const bed=this.style.ground.key==='bedrock'?this.style.ground:this.style.groundVariation;
  const surface=banks.rock?(bed?.key==='bedrock'?bed:MAP_ART_SURFACES.bedrock):this.style.water;
  const g:Geometry={positions:[],normals:[],uvs:[],colors:[],indices:[]};
  for(const renderer of this.world.groundChunks){
   const mesh=renderer.mesh!,p=mesh.readAttribute(0,gfx.AttributeName.ATTR_POSITION),indices=mesh.readIndices(0);
   if(!p||!indices)continue;
   const n=p.length/3,depth=new Float32Array(n),mapped=new Int32Array(n).fill(-1);
   for(let i=0;i<n;i++)depth[i]=banks.distance(p[3*i],p[3*i+2]);
   const vertex=(i:number)=>{
    if(mapped[i]>=0)return mapped[i];
    const x=p[i*3],z=p[i*3+2],d=depth[i];
    mapped[i]=g.positions.length/3;
    // Expose separate strata on the surveyed rock side. The bottom seam and
    // walking corridor follow the original survey, including the narrow exits.
    let rise=0,shade=.87+.13*(1-smooth(d/2));
    if(banks.rock){
     const slope=smooth((d+.4)/3.45),grain=Math.sin(x*.34+z*.18)*.50+Math.cos(z*.43-x*.12)*.28;
     rise=slope*(2.0+.55*grain)+1.20*smooth((d-1.4+grain*.5)/3.1);
     const ledge=Math.cos(5.9*rise+.35*grain);
     // Reflected light reaches the shelf face while preserving its recessed seam.
     shade=firstCave?.74+.22*slope+.115*ledge:cave?.57+.29*slope+.15*ledge:.68+.23*slope+.12*ledge;
    }
    g.positions.push(x,p[i*3+1]+.025+rise,z);g.normals.push(0,1,0);
    g.uvs.push(x/surface.tileMetres,(z+rise*.83)/surface.tileMetres);
    if(!banks.rock)g.colors.push(d,8,0,1);
    else g.colors.push(shade,banks.rock&&!cave?shade*.985:shade,banks.rock&&!cave?shade*.95:shade,smooth((d+1)/1.6));
    return mapped[i];
   };
   for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(Math.max(depth[a],depth[b],depth[c])>-.95)g.indices.push(vertex(a),vertex(b),vertex(c));
   }
  }
  if(!g.indices.length)return;
  const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node(banks.rock?'SurveyedCaveWall':'SurveyedShore');this.root.addChild(node);node.layer=this.world.root.layer;
  const tint=firstCave?'#BBBAB3':cave?'#A09C94':banks.rock?'#8C887D':surface.tint;
  this.renderer(node,mesh,this.material(surface,tint,banks.rock)).priority=-98;
 }

 /** The east furnace has a circular working floor and six radial conduits.
  * The collar and flues use local metres around the actual interaction stations. */
 furnaceFloor(ground:Material):void{
  if(this.world.area.id!=='U1-08')return;
  const g={positions:[] as number[],colors:[] as number[],indices:[] as number[]};
  // Keep the opaque inlays apart at every crossing, below road wear (.035)
  // and ground targeting (.045). Neither layer changes the walking surface.
  const ringY=.012,conduitY=.024;
  type Tint=readonly [number,number,number];
  const slate:Tint=[.56,.58,.60],rim:Tint=[.92,.91,.84],lightStone:Tint=[.93,1.06,1.15];
  const bands:[number,number,Tint,Tint?][]=[
   [0,5.4,[1.24,1.41,1.5],lightStone],[5.4,6.2,slate],[6.2,7.3,rim],
   [7.3,12.6,[.66,.69,.72]],[12.6,13.3,lightStone],[13.3,15,slate],
   [15,16.1,rim],[17.4,18.2,slate],[29.4,30.8,slate],[41.2,42.5,slate],
  ];
  const vertex=(x:number,z:number,lift:number,tint:Tint,light=1)=>{
   g.positions.push(x,this.world.height({x,z})+lift,z);
   // PaintedGroundV3 samples stone in world metres. Alpha selects the
   // exposed rock blend, so keep it at zero for dressed flagstone.
   g.colors.push(tint[0]*light,tint[1]*light,tint[2]*light,0);
  };
  for(const [inner,outer,tint,edge=tint] of bands)for(let i=0;i<96;i++){
   const k=g.positions.length/3,light=inner===0?1:.98+.04*Math.sin(i*17);
   for(const a of [i*Math.PI/48,(i+1)*Math.PI/48]){
    const x=Math.cos(a)*.43,z=Math.sin(a)*.43;
    vertex(x*inner,z*inner,ringY,tint,light);
    vertex(x*outer,z*outer,ringY,edge,light);
   }
   if(inner>0)g.indices.push(k,k+2,k+1);
   g.indices.push(k+1,k+2,k+3);
  }
  // Taper the cool reflection across the shoulders and back to worn stone
  // over the final two metres of each conduit.
  const worn:Tint=[.74,.75,.75],edgeLight:Tint=[.77,.87,.94],conduitEnd=22;
  const channel:[number,Tint][]=[
   [-1.8,slate],[-1.65,worn],[-.8,slate],[-.68,edgeLight],[0,[.98,1.14,1.24]],
   [.68,edgeLight],[.8,slate],[1.65,worn],[1.8,slate],
  ];
  for(const angle of [0,72,139,205,248,313]){
   const a=angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
   for(let r=8;r<conduitEnd;r+=2){
    if((this.world.terrain.atlasBanks?.distance(dx*(r+1),dz*(r+1))??-10)>-.8)continue;
    const start=g.positions.length/3;
    for(const [side,tint] of channel){
     const k=g.positions.length/3;
     for(const along of [r,r+2])vertex(dx*along-dz*side,dz*along+dx*side,conduitY,along===conduitEnd?worn:tint);
     if(k>start)g.indices.push(k-2,k-1,k,k,k-1,k+1);
    }
   }
  }
  const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node('SkyfireFurnaceFloor');this.root.addChild(node);node.layer=this.world.root.layer;
  this.renderer(node,mesh,ground);
 }

 gorges():void{
  if(this.disposed||!this.root.isValid)return;
  const surface=MAP_ART_SURFACES.bedrock;
  for(const gorge of this.world.terrain.gorges){
   const g:Geometry={positions:[],normals:[],uvs:[],colors:[],indices:[]},bank=gorge.bankWidth;
   const reachX=gorge.width/2+bank+2,reachZ=gorge.depth/2+bank+2;
   // Reuse the exact rendered ground triangles. Resampling the analytic
   // height on another grid crosses the ground on curved banks and creates
   // alternating pale triangles, even when every sampled vertex is above it.
   for(const renderer of this.world.groundChunks){
    const mesh=renderer.mesh!,lo=mesh.minPosition,hi=mesh.maxPosition;
    if(lo&&hi&&(hi.x<gorge.x-reachX||lo.x>gorge.x+reachX||hi.z<gorge.z-reachZ||lo.z>gorge.z+reachZ))continue;
    const positions=mesh.readAttribute(0,gfx.AttributeName.ATTR_POSITION),indices=mesh.readIndices(0);
    if(!positions||!indices)continue;
    const mapped=new Map<number,number>();
    const vertex=(source:number)=>{
     const existing=mapped.get(source);if(existing!==undefined)return existing;
     const i=source*3,px=positions[i],pz=positions[i+2],edge=gorgeEdge(gorge,px,pz),weight=smooth((edge+bank)/bank),quarry=this.world.area.id==='H04'&&gorge.kind==='quarry',shade=quarry?.64+.23*Math.cos(Math.max(0,edge)*Math.PI*8/gorge.depth):1-.36*weight,index=g.positions.length/3;
     g.positions.push(px,positions[i+1]+.017,pz);g.normals.push(0,1,0);g.uvs.push(px/surface.tileMetres,pz/surface.tileMetres);g.colors.push(shade,shade*.99,shade*.96,weight*.72);mapped.set(source,index);return index;
    };
    for(let triangle=0;triangle<indices.length;triangle+=3){
     const a=indices[triangle],b=indices[triangle+1],c=indices[triangle+2],px=(positions[a*3]+positions[b*3]+positions[c*3])/3,pz=(positions[a*3+2]+positions[b*3+2]+positions[c*3+2])/3;
     if(Math.abs(px-gorge.x)>gorge.width/2+bank+2||Math.abs(pz-gorge.z)>gorge.depth/2+bank+2)continue;
     // Keep edge triangles continuous beneath the deck. The ground is lowered
     // there and the opaque deck depth-tests over it; cutting whole triangles
     // at a centroid would leave pale sawteeth along the bridge boundary.
     g.indices.push(vertex(a),vertex(b),vertex(c));
    }
   }
   if(!g.indices.length)continue;
   const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);const node=new Node('PaintedDryGorge:'+gorge.id);this.root.addChild(node);node.layer=this.world.root.layer;const r=this.renderer(node,mesh,this.material(surface,'#FFFFFF',true));r.priority=-98;this.gorgePatches++;
  }
 }

 // Reuse the existing masonry batch for short wing walls and doorsteps.
 // All raised pieces stay inside a building's blocked rectangle.
 private thresholds():void{
  for(const {key,node,dimensions:d,kind} of this.world.flatMapObjects){
   if(kind!=='building'||!d||!key.startsWith('crown-')&&!key.startsWith('vault-'))continue;
   const base=node.worldPosition,front=base.z+d.z/2,span=Math.min(4.5,d.x*.45);
   const publicDoor=['crown-night-hall','crown-night-gate','crown-night-archive','crown-night-treasury','crown-night-prison','crown-night-shrine'].includes(key);
   if(publicDoor){
    // Low stepped plinth, flush with the pictured doorway. Keep the side
    // stones below the lamp sills and behind the leading edge of the plot.
    for(let i=0;i<3;i++){
     const z=front-.17-i*.33,y=this.world.height({x:base.x,z});
     this.box(true,base.x,y-.07+i*.055,z,span+.48-i*.26,.32+i*.11,.33);
    }
    for(const side of [-1,1]){
     const x=base.x+side*(span/2+.56),z=front-.62,y=this.world.height({x,z});
     this.box(true,x,y+.04,z,.5,.76,1.08);
     this.box(true,x,y+.47,z,.58,.1,1.16);
    }
   }else if(key==='vault-library'||key==='vault-stairs'||key==='vault-shrine'){
    for(let i=0;i<3;i++){
     const x=base.x,z=front-.27-i*.48,y=this.world.height({x,z});
     this.box(true,x,y-.06+i*.06,z,span+.9-i*.33,.35+i*.12,.46);
    }
   }
  }
 }
 private canalEdges():void{
  for(const water of this.world.terrain.waters){if(water.kind!=='canal')continue;
   const alongZ=water.depth>=water.width,length=(alongZ?water.depth:water.width)-.3;
   for(const side of [-1,1]){
    const x=water.x+(alongZ?side*(water.width/2-.2):0),z=water.z+(alongZ?0:side*(water.depth/2-.2));
    // Overlap the waterline slightly so there is no bright seam behind
    // the wall, including on the sloping approach to a bridge.
    const rim=this.world.terrain.id==='H19'?.32:.54;
    this.box(true,x,water.y-.1,z,alongZ?rim:length,1.16,alongZ?length:rim);this.canalRims++;
    if(this.world.terrain.id==='H19')continue;
    const count=Math.ceil(length/3.2);
    for(let i=0;i<count;i++){
     const t=length*((i+.5)/count-.5),px=alongZ?x:x+t,pz=alongZ?z+t:z;
     if(this.world.terrain.bridges.some(b=>Math.abs(px-b.x)<b.width/2+1.7&&Math.abs(pz-b.z)<b.depth/2+1.7))continue;
     this.box(true,px,water.y+.57,pz,alongZ?.62:length/count-.04,.18,alongZ?length/count-.04:.62);
     if(i%3===0)this.box(true,px,water.y+.42,pz,.67,1.26,.67);
    }
   }
  }
 }

 bridges(bridgeCutaway?:Material):void{
  if(this.disposed||!this.root.isValid||this.bridgesBuilt)return;this.bridgesBuilt=true;
  const fixed=worksMesh();
  for(const bridge of this.world.terrain.bridges)this.bridge(bridge,fixed);
  for(const bridge of this.world.terrain.brokenBridges)this.bridge(bridge,fixed,bridge.gapWidth);
  this.canalEdges();
  this.thresholds();
  const lift=this.world.terrain.liftBridge,pivot=this.world.liftBridgeNode;
  const crossing=this.world.terrain.mineCrossing;
  if(crossing)bridgeHeads(fixed,crossing.deck);
  industrialDetails(fixed,this.world.terrain);
  this.mountWorks(fixed,this.root,bridgeCutaway);
  this.flushBridgeBatches(this.root);
  if(lift&&pivot){
   pivot.setParent(this.root);
   const movable=worksMesh();
   this.bridge(lift.deck,movable);
   this.mountWorks(movable,pivot,bridgeCutaway);
  }
  this.boxes.clear();
 }

 private mountWorks(works:ReturnType<typeof worksMesh>,parent:Node,material?:Material){
  if(!works.data.indices.length)return;
  const mesh=utils.createMesh(works.data,undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node('PaintedIronwood');parent.addChild(node);node.layer=this.world.root.layer;
  this.renderer(node,mesh,material??this.material(ironwood,ironwood.tint));this.bridgeBatchCount++;
 }

 private flushBridgeBatches(parent:Node):void{
  // Merge permanent and moving structures into separate textured batches.
  for(const [key,batch]of this.bridgeBatches){
   if(!batch.geometry.indices.length)continue;
   const mesh=utils.createMesh(batch.geometry,undefined,{calculateBounds:true});this.meshes.add(mesh);const node=new Node('PaintedBridge:'+key);parent.addChild(node);node.layer=this.world.root.layer;
   this.renderer(node,mesh,this.material(batch.surface,batch.tint));this.bridgeBatchCount++;
  }
  this.bridgeBatches.clear();
 }

 inspect(){return{ready:!this.disposed&&this.root.isValid,waterPatches:this.waterPatches,waterVertices:this.waterVertices,waterEdgeFadeMetres:[.35,.65],dryGorgePatches:this.gorgePatches,canalRims:this.canalRims,bridgeRailingRuns:this.bridgeRailingRuns,bridgeBeams:this.bridgeBeams,bridgePosts:this.bridgePosts,bridgeSupportPiers:this.bridgeSupportPiers,bridgeBatches:this.bridgeBatchCount};}

 destroy():void{
  if(this.disposed)return;this.disposed=true;if(this.root.isValid){this.root.active=false;this.root.destroy();}
  for(const mesh of this.meshes)if(mesh.isValid)mesh.destroy();for(const material of this.materials.values())if(material.isValid)material.destroy();
  this.meshes.clear();this.materials.clear();this.waterNodes.clear();this.boxes.clear();this.bridgeBatches.clear();
 }
}

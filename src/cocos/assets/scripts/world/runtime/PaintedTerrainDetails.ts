import {Color,Material,Mesh,MeshRenderer,Node,Texture2D,Vec4,gfx,primitives,utils} from 'cc';
import {MAP_ART_SURFACES,type MapArtProfile,type MapArtSurface} from '../data/MapArt';
import {gorgeEdge,waterInset,waterX} from './Terrain';
import {marketPaving,townGround,townPlots,type TownGround} from '../data/StonebridgeTown';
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

 constructor(private readonly world:SceneBuilder,parent:Node,private readonly style:MapArtProfile,private readonly textures:ReadonlyMap<string,Texture2D>){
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

 /** Sample the narrow fade at sub-metre spacing; the interior needs only a
  * coarse grid because the water height and full-opacity color are constant. */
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
  const xs=this.waterAxis(width),zs=this.waterAxis(depth),positions:number[]=[],normals:number[]=[],uvs:number[]=[],colors:number[]=[],indices:number[]=[],tile=this.style.water.tileMetres;
  const channel=this.world.terrain.waters.find(w=>w.banks&&w.x===position.x&&w.z===position.z);
  for(const z of zs)for(const x of xs){
   const wz=position.z+z,wx=channel?waterX(channel,wz,x/width+.5):position.x+x,distance=Math.min(width/2-Math.abs(x),depth/2-Math.abs(z));
   // Both frequencies stay within the requested fade envelope. All vertices
   // remain inside the old rectangle and at its original water elevation.
   const wave=Math.sin(wx*2.17+wz*.83)*.32+Math.sin(wx*.71-wz*2.63)*.18;
   const fadeWidth=.5+.3*wave,inset=.035+.045*(.5+.5*Math.sin(wx*3.1+wz*2.3));
   const alpha=smooth((distance-inset)/Math.max(.1,fadeWidth-inset));
   positions.push(wx-position.x,0,z);normals.push(0,1,0);uvs.push(wx/tile,wz/tile);
   const shallows=1-smooth(distance/2.25),light=.95+.04*Math.sin(wz*.31+wx*.67)*Math.cos(wz*.13);
   colors.push((.83+.17*shallows)*light,(.94+.06*shallows)*light,light,alpha);
  }
  const stride=xs.length;
  for(let z=0;z<zs.length-1;z++)for(let x=0;x<xs.length-1;x++){const i=z*stride+x;indices.push(i,i+stride,i+1,i+1,i+stride,i+stride+1);}
  const mesh=utils.createMesh({positions,normals,uvs,colors,indices},undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node('PaintedWater:'+source.name);this.root.addChild(node);node.layer=source.layer;
  node.setWorldPosition(position.x,position.y+Math.abs(size.y)/2+.003,position.z);node.setWorldRotation(source.worldRotation);
  const renderer=this.renderer(node,mesh,this.material(this.style.water,this.style.water.tint,true));renderer.priority=-99;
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
    const dry=key==='shore'?1:smooth(-Math.max(...rivers.map(w=>waterInset(w,x,z))));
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
  for(const [x,z,rx,rz] of [[-28,-20,26,13],[-26,20,26,14],[36,19,23,15],[40,-23,24,14],[-1,-10,20,17],[25,2,14,10],[-4,46,15,9],[-2,-48,13,11]])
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

 private bridge(deck:BridgeDef,gapWidth=0,withSupports=true):void{
  const axisX=deck.axis==='x',length=axisX?deck.width:deck.depth,span=axisX?deck.depth:deck.width,stone=deck.material==='stone';
  const gap=Math.max(0,Math.min(length,gapWidth));
  const intervals:readonly [number,number][]=gap>0?[[-length/2,-gap/2],[gap/2,length/2]]:[[-length/2,length/2]];
  const offset=Math.max(0,span/2-.22),postWidth=stone?.4:.18;
  const place=(along:number,cross:number,y:number,run:number,height:number,thickness:number)=>this.box(stone,
   deck.x+(axisX?along:cross),y,deck.z+(axisX?cross:along),axisX?run:thickness,height,axisX?thickness:run);
  for(const [start,end]of intervals){
   const run=end-start;if(run<postWidth)continue;
   for(const side of [-1,1]){
    const cross=side*offset,center=(start+end)/2;
    if(stone){
     place(center,cross,deck.deckHeight+.28,run,.56,.32);
     place(center,cross,deck.deckHeight+.60,run,.08,.4);
    }else{
     place(center,cross,deck.deckHeight+.43,run,.13,.12);
     place(center,cross,deck.deckHeight+.77,run,.14,.14);
    }
    this.bridgeRailingRuns++;this.bridgeBeams+=2;
    // Include both endpoints of every intact run. Post widths stay strictly
    // within those intervals, so a broken span never gains a rail or pillar.
    const first=start+postWidth/2,last=end-postWidth/2,steps=Math.max(1,Math.ceil((last-first)/(stone?2.8:2.4)));
    for(let index=0;index<=steps;index++){
     const along=first+(last-first)*index/steps,height=stone?.79:.94;
     place(along,cross,deck.deckHeight+height/2,postWidth,height,postWidth);this.bridgePosts++;
    }
   }
  }
  for(const support of withSupports?deck.supports:[]){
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
    g.colors.push(shade,banks.rock&&!cave?shade*.985:shade,banks.rock&&!cave?shade*.95:shade,smooth((d+1)/1.6));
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
  this.renderer(node,mesh,this.material(surface,firstCave?'#BBBAB3':cave?'#A09C94':banks.rock?'#8C887D':'#9EC4C9',true)).priority=-98;
 }

 /** The east furnace has a circular working floor and six radial conduits.
  * The collar and flues use local metres around the actual interaction stations. */
 furnaceFloor():void{
  if(this.world.area.id!=='U1-08')return;
  const g:Geometry={positions:[],normals:[],uvs:[],colors:[],indices:[]},surface=this.style.paving;
  const bands:[number,number,number[]][]=[
   [0,5.4,[.88,.78,.66]],[5.4,6.2,[.49,.46,.41]],[6.2,7.3,[.99,.80,.57]],
   [7.3,12.6,[.50,.50,.49]],[12.6,13.3,[.65,.65,.63]],[13.3,15,[.39,.39,.39]],
   [15,16.1,[.79,.75,.71]],[17.4,18.2,[.56,.55,.53]],[29.4,30.8,[.49,.48,.47]],
   [41.2,42.5,[.53,.52,.50]],
  ];
  const vertex=(x:number,z:number,tint:number[],light:number)=>{
   g.positions.push(x,this.world.height({x,z})+.078,z);g.normals.push(0,1,0);
   g.uvs.push(x/surface.tileMetres,z/surface.tileMetres);
   g.colors.push(tint[0]*light,tint[1]*light,tint[2]*light,1);
  };
  for(const [inner,outer,tint] of bands)for(let i=0;i<96;i++){
   const angle=i*Math.PI/48,end=angle+Math.PI/48-.002;
   const k=g.positions.length/3,light=.97+.03*Math.sin(i*17);
   for(const [a,r] of [[angle,inner],[angle,outer],[end,inner],[end,outer]])vertex(Math.cos(a)*r*.43,Math.sin(a)*r*.43,tint,light);
   g.indices.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  for(const angle of [0,72,139,205,248,313]){
   const a=angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
   for(const [left,right,tint] of [[-1.8,-.8,[.39,.38,.37]],[-.8,.8,[.76,.70,.65]],[.8,1.8,[.39,.38,.37]]] as [number,number,number[]][]){
    for(let r=8;r<22;r+=2){
     if((this.world.terrain.atlasBanks?.distance(dx*(r+1),dz*(r+1))??-10)>-.8)continue;
     const k=g.positions.length/3;
     for(const [along,side] of [[r,left],[r,right],[r+2,left],[r+2,right]])vertex(dx*along-dz*side,dz*along+dx*side,tint,1);
     g.indices.push(k,k+2,k+1,k+1,k+2,k+3);
    }
   }
  }
  const mesh=utils.createMesh(g,undefined,{calculateBounds:true});this.meshes.add(mesh);
  const node=new Node('SkyfireFurnaceFloor');this.root.addChild(node);node.layer=this.world.root.layer;
  this.renderer(node,mesh,this.material(surface,'#D0CFCA'));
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

 private canalEdges():void{
  for(const water of this.world.terrain.waters){if(water.kind!=='canal')continue;
   const alongZ=water.depth>=water.width,length=(alongZ?water.depth:water.width)-.3;
   for(const side of [-1,1]){
    const x=water.x+(alongZ?side*(water.width/2-.2):0),z=water.z+(alongZ?0:side*(water.depth/2-.2));
    // The whole stone rim stays in blocked water, leaving the dry approaches
    // untouched. Tide staining and the water fade meet this narrow masonry lip.
    this.box(true,x,water.y+.12,z,alongZ?.32:length,.72,alongZ?length:.32);this.canalRims++;
   }
  }
 }

 bridges():void{
  if(this.disposed||!this.root.isValid||this.bridgesBuilt)return;this.bridgesBuilt=true;
  for(const bridge of this.world.terrain.bridges)this.bridge(bridge);
  for(const bridge of this.world.terrain.brokenBridges)this.bridge(bridge,bridge.gapWidth);
  this.canalEdges();
  const lift=this.world.terrain.liftBridge,pivot=this.world.liftBridgeNode;
  if(lift&&pivot){
   const {deck}=lift,{x,z,width,depth,deckHeight:y}=deck;
   for(const side of [-1,1])for(const xx of [x-width/2+.55,x+width/2-.55]){
    const zz=z+side*(depth/2-.22);
    this.box(true,xx,y+.18,zz,1.18,.36,1.16);
    this.box(false,xx,y+2.85,zz,.48,5.7,.48);
   }
  }
  this.flushBridgeBatches(this.root);
  if(lift&&pivot){
   pivot.setParent(this.root);
   const {deck}=lift;
   this.box(false,deck.x,deck.deckHeight-.18,deck.z,deck.width,.36,deck.depth);
   for(let x=deck.x-deck.width/2+.35;x<deck.x+deck.width/2;x+=1.05){
    this.box(false,x,deck.deckHeight+.008,deck.z,.035,.017,deck.depth-.38);
   }
   this.bridge(deck,0,false);
   this.flushBridgeBatches(pivot);
  }
  this.boxes.clear();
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

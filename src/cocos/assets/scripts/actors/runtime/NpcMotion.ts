import {Mesh,MeshRenderer,Vec3,utils} from 'cc';

export type NpcConversation={actorId:string;cue:object;talking:boolean};

const columns=7,rows=15,vertices=columns*rows;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(t:number)=>{const p=clamp(t);return p*p*(3-2*p);};

export function npcTurn(from:number,to:number,dt:number,immediate:boolean){
 const difference=Math.atan2(Math.sin(to-from),Math.cos(to-from));
 return from+difference*(immediate?1:1-Math.exp(-11*dt));
}

/** Animate the shoulders, head and forearm region of the painted view with planted feet. */
export class NpcMotion {
 private readonly geometry={positions:new Float32Array(vertices*3),uvs:new Float32Array(vertices*2),
  indices16:new Uint16Array((columns-1)*(rows-1)*6),minPos:new Vec3(-.7,-.6,0),maxPos:new Vec3(.7,.65,0)};
 private mesh?:Mesh;
 private cue?:object;
 private speech=0;
 private clock:number;
 private sinceSample=1;
 private facing='';

 constructor(phase:number){
  this.clock=phase;
  for(let row=0;row<rows-1;row++)for(let col=0;col<columns-1;col++){
   const a=row*columns+col,b=a+columns;
   this.geometry.indices16.set([a,b,b+1,a,b+1,a+1],(row*(columns-1)+col)*6);
  }
 }

 render(renderer:MeshRenderer,dt:number,facing:string,foot:number,top:number,center:number,width:number,cue?:object){
  if(cue!==this.cue){this.cue=cue;this.speech=0;this.sinceSample=1;}
  this.clock+=dt;
  this.speech+=dt;
  this.sinceSample+=dt;
  if(this.mesh&&this.facing===facing&&this.sinceSample<1/20){if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;return;}
  this.sinceSample=0;this.facing=facing;
  const pulse=(start:number,duration:number)=>Math.sin(Math.PI*clamp((this.speech-start)/duration))**2;
  const nod=cue?pulse(.10,.64)+.60*pulse(1.01,.56):0;
  const gesture=cue?pulse(.25,.86)+.55*pulse(1.1,.78):0;
  const breath=Math.sin(this.clock*2.6),weight=Math.sin(this.clock*1.38);
  const side=facing==='left'?-1:1,span=Math.max(.28,top-foot);
  const {positions,uvs}=this.geometry;
  for(let row=0;row<rows;row++){
   const y=row<=2?-.5+(foot+.5)*row/2:foot+(.5-foot)*(row-2)/(rows-3);
   const height=clamp((y-foot)/span);
   const torso=smooth((height-.35)/.42),head=smooth((height-.78)/.16);
   const forearm=smooth((height-.39)/.12)*(1-smooth((height-.62)/.16));
   for(let col=0;col<columns;col++){
    const index=row*columns+col,x=col/(columns-1)-.5;
    const reach=smooth(((x-center)*side/Math.max(.15,width)+.12)/.49)*forearm*gesture;
    positions[index*3]=x+width*(.010*weight*torso+side*(.027*nod*head+.093*reach));
    positions[index*3+1]=y+span*(.009*breath*torso-.035*nod*head+.055*reach);
    uvs[index*2]=x+.5;uvs[index*2+1]=y+.5;
   }
  }
  if(!this.mesh)this.mesh=utils.MeshUtils.createDynamicMesh(0,this.geometry,undefined,
   {maxSubMeshes:1,maxSubMeshVertices:vertices,maxSubMeshIndices:this.geometry.indices16.length});
  else {this.mesh.updateSubMesh(0,this.geometry);renderer.onGeometryChanged();}
  if(renderer.mesh!==this.mesh)renderer.mesh=this.mesh;
 }

 destroy(){this.mesh?.destroy();}
}

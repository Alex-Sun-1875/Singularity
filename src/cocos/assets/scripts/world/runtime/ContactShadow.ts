import {Material,Mesh,MeshRenderer,Node,Vec4,gfx,utils} from 'cc';

/** One feathered ground disc per presenter. Callers own materials and placement. */
export class ContactShadow {
 private mesh?:Mesh;
 attach(root:Node,name:string,material:Material):Node{
  if(!this.mesh){
   const positions=[0,0,0],colors=[1,1,1,.57],indices:number[]=[];
   const segments=16,rings=[[.44,.43],[.74,.12],[1,0]];
   for(const [ring,[radius,opacity]] of rings.entries())for(let i=0;i<segments;i++){
    const angle=i*2*Math.PI/segments;
    positions.push(radius*Math.cos(angle),0,radius*Math.sin(angle));colors.push(1,1,1,opacity);
    const a=1+ring*segments+i,b=1+ring*segments+(i+1)%segments;
    if(ring===0)indices.push(0,b,a);
    else indices.push(a-segments,b-segments,a,b-segments,b,a);
   }
   this.mesh=utils.createMesh({positions,colors,indices},undefined,{calculateBounds:true});
  }
  const node=new Node(name);node.layer=root.layer;root.addChild(node);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=this.mesh;renderer.setSharedMaterial(material,0);
  renderer.priority=-2;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  return node;
 }

 static material(tint:Vec4):Material{
  const material=new Material();
  material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_VERTEX_COLOR:true},states:{
   rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false},
  }});
  material.setProperty('mainColor',tint);
  return material;
 }

 destroy(){this.mesh?.destroy();}
}

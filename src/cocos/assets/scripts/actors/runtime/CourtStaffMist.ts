import {director,EffectAsset,Material,Mesh,MeshRenderer,Node,Texture2D,utils,Vec4} from 'cc';
import {gameResources as resources} from '../../shared/assets/GameResources';

/** The authored tips and two winding filaments share a single FX draw. */
export class CourtStaffMist {
 private meshes=new Map<string,Mesh>();
 private effect?:Promise<EffectAsset>;
 private materials=new Map<string,Material>();
 private accents=new Map<string,Promise<Texture2D>>();
 private reduced=false;
 private disposed=false;
 private state(resource:string,pulse=-100):Vec4{return new Vec4(resource==='veil-dg-a05'?1:0,this.reduced?0:1,pulse,resource==='veil-dg-a03'?1:0);}
 setReduced(value:boolean){if(this.reduced===value)return;this.reduced=value;for(const [key,m] of this.materials)m.setProperty('veilState',this.state(key));}
 pulse(id:string){if(this.reduced||!['DG_A04','DG_A05'].includes(id))return;const key='veil-'+id.toLowerCase().replace('_','-');this.materials.get(key)?.setProperty('veilState',this.state(key,director.root?.cumulativeTime??-100));}
 async attach(model:Node,resource:string,effect:string,accent?:string,held=false){
  if(!this.effect)this.effect=new Promise<EffectAsset>((resolve,reject)=>resources.load('actors/props-native/'+effect,EffectAsset,(e,a)=>e?reject(e):resolve(a)));
  if(accent&&!this.accents.has(accent)){
   const pending=new Promise<Texture2D>((resolve,reject)=>resources.load(accent,Texture2D,(e,a)=>{if(e){reject(e);return;}a.addRef();resolve(a);}));
   this.accents.set(accent,pending);
  }
  const [asset,map]=await Promise.all([this.effect,accent?this.accents.get(accent):undefined]);if(this.disposed||!model.isValid)return;
  let m=this.materials.get(resource);if(!m){m=new Material();m.initialize({effectAsset:asset});m.name='Veil-'+resource;m.setProperty('veilState',this.state(resource));m.addRef();this.materials.set(resource,m);}
  if(map)m.setProperty('accentMap',map);
  const bow=resource==='veil-dg-a03',gripped=!bow&&held,key=bow?'bow':gripped?'heldStaff':'backStaff';let mesh=this.meshes.get(key);
  if(!mesh){
   const positions:number[]=[],uvs:number[]=[],indices:number[]=[];const steps=80;
   for(let strand=0;strand<2;strand++){const base=positions.length/3;for(let i=0;i<=steps;i++){
    const t=i/steps, u=Math.abs(2*t-1);
    // Curve of the painted limbs in local model space. The idle string remains clear.
    const cx=bow?-.235*u*u*u+.025*Math.sin(Math.PI*u*.98):0;
    const y=bow?(t-.51)*1.35:(t-.145)*1.68;
    for(let side=0;side<2;side++){positions.push(cx+(side-.5)*.22,y,strand*.001);uvs.push(side,t);}
    if(i){const a=base+(i-1)*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
   }}
   if(!bow){const a=positions.length/3;positions.push(-.30,-.3276,-.003,.30,-.3276,-.003,-.30,1.5204,-.003,.30,1.5204,-.003);uvs.push(0,1,1,1,0,0,1,0);indices.push(a,a+1,a+2,a+1,a+3,a+2);}
   // An offset in V tags the held instance without splitting shared pulse materials.
   if(gripped)for(let i=1;i<uvs.length;i+=2)uvs[i]+=2;
   mesh=utils.createMesh({positions,uvs,indices},undefined,{calculateBounds:true});mesh.addRef();this.meshes.set(key,mesh);
  }
  const n=new Node(bow?'CourtBowWind':'CourtStaffMist');n.layer=model.layer;model.addChild(n);const r=n.addComponent(MeshRenderer);r.mesh=mesh;r.setSharedMaterial(m,0);
 }
 destroy(){this.disposed=true;for(const mesh of this.meshes.values())mesh.decRef();this.meshes.clear();for(const m of this.materials.values())m.decRef();this.materials.clear();for(const pending of this.accents.values())void pending.then(t=>t.decRef(),()=>{});this.accents.clear();}
}

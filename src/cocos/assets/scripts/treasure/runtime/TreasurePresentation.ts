import {Asset,Camera,Color,JsonAsset,Material,Mesh,MeshRenderer,Node,Rect,Size,SpriteFrame,Texture2D,Vec3,gfx,primitives,utils} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {InteractionDef} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {chestById} from '../data/TreasureCatalog';

type Art={images:Record<string,{resource:string}>;sprites:Record<string,{image:string;rect:[number,number,number,number]}>};
type Prop={root:Node;card:Node;object:InteractionDef};
/** Existing painted chest, rocks and books; no generated artwork or new HUD layer. */
export class TreasurePresentation {
 private root:Node;private props:Prop[]=[];private meshes:Mesh[]=[];private materials:Material[]=[];private textures:Texture2D[]=[];private frames:SpriteFrame[]=[];private disposed=false;
 constructor(private readonly world:SceneBuilder,private readonly camera:Camera){this.root=new Node('TreasurePresentation');world.root.addChild(this.root);}
 private load<T extends Asset>(path:string,type:{new(...args:any[]):T}):Promise<T>{return new Promise((resolve,reject)=>this.world.loadAsset(path,type,(error,asset)=>error?reject(error):resolve(asset)));}
 async build():Promise<void>{
  const objects=this.world.area.objects.filter(o=>o.action.startsWith('treasure_')||o.action==='highland_patrol_cache');if(!objects.length)return;
  const manifest=await this.load('flat2d/terrain-v1/manifest',JsonAsset),art=manifest.json as Art;
  const sprite=(o:InteractionDef)=>o.action==='treasure_chest'||o.action==='highland_patrol_cache'?'chest':o.action==='treasure_trace'?'rocks':'books';
  const names=Array.from(new Set(objects.map(o=>art.sprites[sprite(o)].image))),textures=new Map<string,Texture2D>();
  await Promise.all(names.map(async name=>{const texture=await this.load(art.images[name].resource+'/texture',Texture2D);if(this.disposed)return;texture.addRef();this.textures.push(texture);textures.set(name,texture);}));
  if(this.disposed||!this.root.isValid)return;
  for(const o of objects){
   const root=new Node('TreasureProp:'+o.id),card=new Node('TreasureArt');root.layer=card.layer=this.world.root.layer;this.root.addChild(root);root.addChild(card);root.setPosition(o.x,this.world.height(o)+.06,o.z);
   const entry=art.sprites[sprite(o)],frame=new SpriteFrame();frame.reset({texture:textures.get(entry.image)!,rect:new Rect(...entry.rect),originalSize:new Size(entry.rect[2],entry.rect[3])});frame.packable=false;this.frames.push(frame);
   const geometry=primitives.quad(),uv=frame.uv;geometry.uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]];
   const mesh=utils.createMesh(geometry),material=new Material();this.meshes.push(mesh);this.materials.push(material);
   material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});material.setProperty('mainTexture',frame.texture);
   const d=o.action==='treasure_chest'?chestById(o.eventId??''):undefined,quality=d?['','精良','稀有','史诗','传奇','神器'][d.tier]:null,c=quality?F.color(qualityFeedbackRole(quality)):Color.WHITE;
   material.setProperty('mainColor',new Color(Math.round(210+c.r*.17),Math.round(210+c.g*.17),Math.round(210+c.b*.17),255));
   const renderer=card.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   const size=o.action==='treasure_trace'?1.15:d?1.25+d.tier*.08:.75;card.setScale(size*entry.rect[2]/entry.rect[3],size,1);this.props.push({root,card,object:o});
  }
 }
 update(game:GameSession):void {
  const up=this.camera.node.up;
  for(const p of this.props){p.root.active=game.interactionVisible(p.object);if(!p.root.active)continue;p.card.setWorldRotation(this.camera.node.worldRotation);const height=p.card.scale.y/2;p.card.setPosition(up.x*height,up.y*height,up.z*height);const d=p.object.action==='treasure_chest'&&chestById(p.object.eventId??'');if(d&&game.state.treasure?.chests[d.id]?.opened)p.root.setScale(.82,.62,.82);}
 }
 inspect(){return this.props.map(p=>({id:p.object.id,visible:p.root.active,x:p.root.position.x,z:p.root.position.z}));}
 destroy(){this.disposed=true;this.root.destroy();for(const m of this.meshes)m.destroy();for(const m of this.materials)m.destroy();for(const frame of this.frames)frame.destroy();for(const texture of this.textures)texture.decRef();this.props=[];}
}

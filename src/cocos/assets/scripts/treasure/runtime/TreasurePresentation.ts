import {Asset,Camera,Color,JsonAsset,Material,Mesh,MeshRenderer,Node,Quat,Rect,Size,SpriteFrame,Texture2D,Vec3,gfx,primitives,utils} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {InteractionDef} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {clueArt} from '../../world/data/InteractionArt';
import {chestById,TREASURE_POLICY} from '../data/TreasureCatalog';

type Art={images:Record<string,{resource:string}>;sprites:Record<string,{image:string;rect:[number,number,number,number]}>};
type Prop={root:Node;card:Node;object:InteractionDef};
/** World-space loot uses the regional chest finish and the saved discovery state. */
export class TreasurePresentation {
 private root:Node;private props:Prop[]=[];private meshes:Mesh[]=[];private materials:Material[]=[];private textures:Texture2D[]=[];private frames:SpriteFrame[]=[];private disposed=false;
 constructor(private readonly world:SceneBuilder,private readonly camera:Camera){this.root=new Node('TreasurePresentation');world.root.addChild(this.root);}
 private load<T extends Asset>(path:string,type:{new(...args:any[]):T}):Promise<T>{return new Promise((resolve,reject)=>this.world.loadAsset(path,type,(error,asset)=>error?reject(error):resolve(asset)));}
 async build():Promise<void>{
  const objects=this.world.area.objects.filter(o=>o.action.startsWith('treasure_')||o.action==='highland_patrol_cache');if(!objects.length)return;
  const manifest=await this.load('flat2d/terrain-v1/manifest',JsonAsset),art=manifest.json as Art;
  const chestSprite=this.world.area.id==='S01'?'town-strongbox':'chest';
  const sprite=(o:InteractionDef)=>o.action==='treasure_clue'?clueArt(o.eventId??'',!!this.world.mapArt.fixtures).key:
   o.action==='treasure_trace'?'rocks-e':chestSprite;
  const names=Array.from(new Set(objects.map(o=>art.sprites[sprite(o)].image))),textures=new Map<string,Texture2D>();
  await Promise.all(names.map(async name=>{const texture=await this.load(art.images[name].resource+'/texture',Texture2D);if(this.disposed)return;texture.addRef();this.textures.push(texture);textures.set(name,texture);}));
  if(this.disposed||!this.root.isValid)return;
  for(const o of objects){
   const root=new Node('TreasureProp:'+o.id),card=new Node('TreasureArt');root.layer=card.layer=this.world.root.layer;this.root.addChild(root);root.addChild(card);const pos=o.action==='treasure_clue'?this.world.fixturePosition(o):o;
   root.setPosition(pos.x,this.world.height(pos)+(o.action==='treasure_clue'?.015:.06),pos.z);
   const entry=art.sprites[sprite(o)],frame=new SpriteFrame();frame.reset({texture:textures.get(entry.image)!,rect:new Rect(...entry.rect),originalSize:new Size(entry.rect[2],entry.rect[3])});frame.packable=false;this.frames.push(frame);
   const geometry=primitives.quad(),uv=frame.uv;geometry.uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]];
   const mesh=utils.createMesh(geometry),material=new Material();this.meshes.push(mesh);this.materials.push(material);
   material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});material.setProperty('mainTexture',frame.texture);
   const d=o.action==='treasure_chest'?chestById(o.eventId??''):undefined;
   material.setProperty('mainColor',d?new Color(219,212,198):o.action==='treasure_trace'?new Color(210,207,197):o.action==='treasure_clue'?this.world.fixtureTint(pos):Color.WHITE);
   const renderer=card.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   const size=o.action==='treasure_clue'?clueArt(o.eventId??'').height:
    o.action==='treasure_trace'?.28:d?d.blueprint?.47:.58+d.tier*.055:.75;
   card.setScale(size*entry.rect[2]/entry.rect[3],size,1);this.props.push({root,card,object:o});
  }
 }
 update(game:GameSession):void {
  const up=this.camera.node.up,player=game.state.player;
  for(const {root,card,object} of this.props){
   const isTrace=object.action==='treasure_trace',isChest=object.action==='treasure_chest';
   const range=isTrace?TREASURE_POLICY.passiveRadius:11;
   root.active=game.interactionVisible(object)&&(!(isTrace||isChest)||
    Math.hypot(player.x-object.x,player.z-object.z)<=range&&this.world.visible(player,object));
   if(!root.active)continue;
   const rotation=this.camera.node.worldRotation;if(!Quat.equals(card.worldRotation,rotation))card.setWorldRotation(rotation);
   const height=card.scale.y/2,x=up.x*height,y=up.y*height,z=up.z*height,position=card.position;if(position.x!==x||position.y!==y||position.z!==z)card.setPosition(x,y,z);
   if(isChest){const opened=game.state.treasure?.chests[object.eventId??'']?.opened,width=opened?.82:1;if(root.scale.x!==width)root.setScale(width,opened?.62:1,width);}
  }
 }
 inspect(){return this.props.map(p=>({id:p.object.id,visible:p.root.active,x:p.root.position.x,z:p.root.position.z}));}
 destroy(){this.disposed=true;this.root.destroy();for(const m of this.meshes)m.destroy();for(const m of this.materials)m.destroy();for(const frame of this.frames)frame.destroy();for(const texture of this.textures)texture.decRef();this.props=[];}
}

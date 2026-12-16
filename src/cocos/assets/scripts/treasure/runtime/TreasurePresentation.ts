import {Asset,Camera,Color,JsonAsset,Material,Mesh,MeshRenderer,Node,Quat,Rect,Size,SpriteFrame,Texture2D,gfx,primitives,utils} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {InteractionDef} from '../../core/Contracts';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {clueArt} from '../../data/world/InteractionArt';
import {chestById,type ChestTier} from '../../data/treasure/TreasureCatalog';
import {chestArt,chestWidth} from './ChestArt';

type Art={images:Record<string,{resource:string}>;sprites:Record<string,{image:string;rect:[number,number,number,number]}>};
type ChestSkin={tier:ChestTier;closed:Texture2D;open:Texture2D;material:Material;opened:boolean};
type Prop={root:Node;card:Node;object:InteractionDef;skin?:ChestSkin};
const SHADOW='ui/treasure-v2/shadow';

/** Keep a single world anchor for a closed chest and its opened lid. */
export class TreasurePresentation {
 private root:Node;private props:Prop[]=[];private meshes:Mesh[]=[];private materials:Material[]=[];private textures:Texture2D[]=[];private frames:SpriteFrame[]=[];private disposed=false;
 constructor(private readonly world:SceneBuilder,private readonly camera:Camera){this.root=new Node('TreasurePresentation');world.root.addChild(this.root);}
 private load<T extends Asset>(path:string,type:{new(...args:any[]):T}):Promise<T>{return new Promise((resolve,reject)=>this.world.loadAsset(path,type,(error,asset)=>error?reject(error):resolve(asset)));}
 private quad(node:Node,texture:Texture2D,tint:Color,rect?:[number,number,number,number]){
  const geometry=primitives.quad();
  if(rect){
   const frame=new SpriteFrame();
   frame.reset({texture,rect:new Rect(...rect),originalSize:new Size(rect[2],rect[3])});frame.packable=false;this.frames.push(frame);
   const uv=frame.uv;geometry.uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]];
  }else geometry.uvs=[0,1,0,0,1,0,1,1]; // Bottom left, top left, top right, bottom right.
  const mesh=utils.createMesh(geometry),material=new Material();this.meshes.push(mesh);this.materials.push(material);
  material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
  material.setProperty('mainTexture',texture);material.setProperty('mainColor',tint);
  const renderer=node.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  return material;
 }
 async build():Promise<void>{
  // A search trace is an action on the chest, not a second prop at its feet.
  const objects=this.world.area.objects.filter(o=>o.action==='treasure_chest'||o.action==='treasure_clue'||o.action==='highland_patrol_cache');
  if(!objects.length)return;
  const art=(await this.load('flat2d/terrain-v1/manifest',JsonAsset)).json as Art;
  const paths=new Set<string>(),textures=new Map<string,Texture2D>();
  const sites=objects.map(o=>{
   const chest=o.action==='treasure_chest'?chestById(o.eventId??''):undefined;
   if(chest&&!chest.blueprint){
    const path=chestArt(chest.tier,false);paths.add(path);paths.add(chestArt(chest.tier,true));paths.add(SHADOW);
    return {o,path,tier:chest.tier};
   }
   const key=o.action==='treasure_clue'?clueArt(o.eventId??'',!!this.world.mapArt.fixtures).key:
    this.world.area.id==='S01'?'town-strongbox':'chest';
   const {image,rect}=art.sprites[key],path=art.images[image].resource;paths.add(path);
   return {o,path,rect};
  });
  await Promise.all(Array.from(paths).map(async path=>{
   const texture=await this.load(path+'/texture',Texture2D);
   if(this.disposed)return;
   texture.addRef();this.textures.push(texture);textures.set(path,texture);
  }));
  if(this.disposed||!this.root.isValid)return;
  for(const {o,path,tier,rect} of sites){
   const root=new Node('TreasureProp:'+o.id),card=new Node('TreasureArt');root.layer=card.layer=this.world.root.layer;this.root.addChild(root);
   const pos=o.action==='treasure_clue'?this.world.fixturePosition(o):o;
   root.setPosition(pos.x,this.world.height(pos)+(o.action==='treasure_clue'?.015:.06),pos.z);
   const texture=textures.get(path)!;
   if(tier){
    const width=chestWidth(tier),shadow=new Node('TreasureShadow');
    shadow.layer=root.layer;root.addChild(shadow);shadow.setRotationFromEuler(-90,0,0);
    shadow.setScale(width*1.45,width*.69,1);
    this.quad(shadow,textures.get(SHADOW)!,new Color(255,255,255,214));
    root.addChild(card);
    const material=this.quad(card,texture,new Color(253,248,240));
    card.setScale(width,width*texture.height/texture.width,1);
    this.props.push({root,card,object:o,skin:{tier,material,opened:false,closed:texture,open:textures.get(chestArt(tier,true))!}});
   }else{
    root.addChild(card);
    const clue=o.action==='treasure_clue';
    this.quad(card,texture,clue?this.world.fixtureTint(pos):Color.WHITE,rect);
    const size=clue?clueArt(o.eventId??'').height:o.action==='treasure_chest'?.47:.75;
    card.setScale(size*rect[2]/rect[3],size,1);this.props.push({root,card,object:o});
   }
  }
 }
 update(game:GameSession):void {
  const up=this.camera.node.up;
  for(const {root,card,object,skin} of this.props){
   const isChest=object.action==='treasure_chest';
   root.active=isChest?game.treasure.siteVisible(object):game.interactionVisible(object);
   if(!root.active)continue;
   if(isChest){
    const opened=!!game.state.treasure?.chests[object.eventId??'']?.opened;
    if(skin&&skin.opened!==opened){
     const texture=opened?skin.open:skin.closed,width=chestWidth(skin.tier);
     skin.material.setProperty('mainTexture',texture);skin.opened=opened;
     card.setScale(width,width*texture.height/texture.width,1);
    }else if(!skin&&root.scale.x!==(opened?.82:1))root.setScale(opened?.82:1,opened?.62:1,1);
   }
   const rotation=this.camera.node.worldRotation;if(!Quat.equals(card.worldRotation,rotation))card.setWorldRotation(rotation);
   const height=card.scale.y/2,x=up.x*height,y=up.y*height,z=up.z*height,position=card.position;if(position.x!==x||position.y!==y||position.z!==z)card.setPosition(x,y,z);
  }
 }
 inspect(){return this.props.map(p=>({id:p.object.id,visible:p.root.active,x:p.root.position.x,z:p.root.position.z}));}
 destroy(){this.disposed=true;this.root.destroy();for(const m of this.meshes)m.destroy();for(const m of this.materials)m.destroy();for(const frame of this.frames)frame.destroy();for(const texture of this.textures)texture.decRef();this.props=[];}
}

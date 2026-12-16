import {Camera,Color,Label,Material,Mesh,MeshRenderer,Node,SpriteFrame,Vec3,Vec4,gfx,isValid,primitives,screen,sys,utils} from 'cc';
import type {GameSession,GroundLoot} from '../../core/GameSession';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {SUPPLIES,isSupplyId} from '../../data/equipment/Supplies';
import {qualityFeedbackRole} from '../../shared/ui/FeedbackPalette';
import {EquipmentArt} from './EquipmentArt';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {UiSkin} from '../../shared/ui/UiSkin';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import type {Hud} from '../../app/Hud';
import type {ItemDef} from '../../data/equipment/Equipment';
import {equipmentDropPriority} from '../common/LootFeedback';
import {equipmentText} from '../locales';

type Pile={root:Node;aura?:Node;auraMaterial?:Material;alpha:number;label?:Label;priority:number;art:string;footprint:number;yaw:number;groundVertices:{x:number;y:number;z:number}[];available:boolean;artReady:boolean;materials:Material[];meshes:Mesh[]};
type GroundArt={drop:GroundLoot;size:number;yaw:number};
const SUPPLY_CLEARANCE=.008,EQUIPMENT_CLEARANCE=.06,LOOT_VIEW_RADIUS=30;

/** Authored equipment and physical bottle props, grounded independently of corpses.
 * No colliders or input interception: SceneInteraction owns the pickup button.
 */
export class GroundLootPresentation {
 private piles=new Map<string,Pile>();
 private disposed=false;
 private labels:Node|undefined;
 private projected=new Vec3();private foot=new Vec3();
 constructor(private world:SceneBuilder,private camera:Camera,private hud:Hud){}
 private tint(material:Material,color:Color){material.setProperty('mainColor',new Vec4(Math.pow(color.r/255,2.2),Math.pow(color.g/255,2.2),Math.pow(color.b/255,2.2),color.a/255));}
 private node(name:string,parent:Node){const node=new Node(name);node.layer=this.world.root.layer;parent.addChild(node);return node;}
 private mount(parent:Node,frame:SpriteFrame,tint:Color,pile:Pile,ground?:GroundArt){
  const uv=frame.uv,geometry=primitives.quad();
  geometry.uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]];
  if(ground){
   const positions=geometry.positions!,base=this.world.height(ground.drop),c=Math.cos(ground.yaw),s=Math.sin(ground.yaw);
   // Map the cutout onto XZ and sample each corner at the local terrain height.
   const longest=Math.max(frame.rect.width,frame.rect.height);
   const width=ground.size*frame.rect.width/longest,depth=ground.size*frame.rect.height/longest;
   for(let i=0;i<positions.length;i+=3){
    const u=positions[i]*width,v=positions[i+1]*depth,x=u*c-v*s,z=u*s+v*c;
    const point={x:ground.drop.x+x,z:ground.drop.z+z},height=this.world.height(point);
    positions[i]=x;positions[i+1]=height-base;positions[i+2]=z;
    pile.groundVertices.push({...point,y:height+pile.root.position.y-base+parent.position.y});
   }
   geometry.normals=positions.map((_,i)=>i%3===1?1:0);
   geometry.minPos={x:Math.min(...positions.filter((_,i)=>i%3===0)),y:Math.min(...positions.filter((_,i)=>i%3===1)),z:Math.min(...positions.filter((_,i)=>i%3===2))};
   geometry.maxPos={x:Math.max(...positions.filter((_,i)=>i%3===0)),y:Math.max(...positions.filter((_,i)=>i%3===1)),z:Math.max(...positions.filter((_,i)=>i%3===2))};
  }
  const mesh=utils.createMesh(geometry),material=new Material();
  material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
  material.setProperty('mainTexture',frame.texture);this.tint(material,tint);
  const renderer=parent.addComponent(MeshRenderer);renderer.mesh=mesh;renderer.setSharedMaterial(material,0);renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  pile.meshes.push(mesh);pile.materials.push(material);
  return material;
 }
 private create(drop:GroundLoot,available:boolean){
  const supply=isSupplyId(drop.item)?SUPPLIES[drop.item]:undefined,item=EQUIPMENT[drop.item];
  const priority=supply?0:equipmentDropPriority(item.quality),highlighted=priority>0;
  const hash=Array.from(drop.id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0),yaw=hash*2.399963229728653%(2*Math.PI);
  const footprint=supply?.groundSize??(highlighted?1:item.slot==='weapon'?.9:.76);
  const root=this.node('GroundLoot:'+drop.id,this.world.root),prop=this.node('Item:'+drop.item,root);
  const pile:Pile={root,priority,alpha:-1,art:supply?.groundArt??'equipment:'+drop.item,footprint,yaw,groundVertices:[],available,artReady:false,materials:[],meshes:[]};
  this.piles.set(drop.id,pile);
  const alive=()=>!this.disposed&&this.piles.get(drop.id)===pile&&isValid(root,true);
  // Painted ground accents sit 0.047m above the height field. Equipment rests
  // above that presentation surface; supplies keep their established geometry.
  root.setPosition(drop.x,this.world.height(drop)+(supply?SUPPLY_CLEARANCE:EQUIPMENT_CLEARANCE),drop.z);
  if(!supply){
   prop.setPosition(0,.015,0);
   const role=qualityFeedbackRole(item.quality),halo=this.node('Quality',root);
   halo.setPosition(0,.006,0);
   void UiSkin.frame('ui/quiet-bronze/loot-drop-ground-v1',0,root).then(frame=>{
    if(alive())this.mount(halo,frame,F.color(role,highlighted?235:165),pile,{drop,size:highlighted?1.5:.86,yaw:0});
   }).catch(error=>{if(alive())console.warn('[GroundLoot] Quality marker',String(error));});
   if(highlighted){
    const aura=pile.aura=this.node('LootSoftAura',root),legendary=priority>=2;
    aura.setScale(legendary?1.1:.95,legendary?1.25:1.05,1);aura.setPosition(0,legendary?.52:.44,0);
    void UiSkin.frame('ui/quiet-bronze/loot-drop-aura-v1',0,root).then(frame=>{
     if(alive())pile.auraMaterial=this.mount(aura,frame,F.color(role,235),pile);
    }).catch(error=>{if(alive())console.warn('[GroundLoot] Soft aura',String(error));});
   }
  }
  const artwork=supply?UiSkin.frame(supply.groundArt,0,root):EquipmentArt.groundFrame(item,root);
  void artwork.then(frame=>{
   if(!frame||!alive())return;
   this.mount(prop,frame,Color.WHITE,pile,{drop,size:footprint,yaw});
   pile.artReady=true;
  }).catch(error=>{if(alive())console.warn('[GroundLoot] Item artwork',String(error));});
  return pile;
 }
 private label(pile:Pile,item:ItemDef){
  if(!this.labels?.isValid){this.labels=this.hud.node('GroundLootNames',this.hud.root,0,0,1,1);this.labels.setSiblingIndex(0);}
  if(!pile.label?.isValid){
   const unit=sys.isMobile?this.hud.height/(screen.windowSize.height/Math.max(1,screen.devicePixelRatio)):1.25;
   pile.label=this.hud.text(this.labels,equipmentText('loot.groundName',{quality:item.quality,name:item.name}),0,0,280*unit,12*unit,F.color(qualityFeedbackRole(item.quality)),22*unit);
   pile.label.node.name='LootName:'+pile.root.name;pile.label.horizontalAlign=Label.HorizontalAlign.CENTER;pile.label.enableWrapText=false;pile.label.overflow=Label.Overflow.CLAMP;
   pile.label.enableOutline=true;pile.label.outlineColor=F.color('text.outline',245);pile.label.outlineWidth=1.2*unit;
  }
  return pile.label;
 }
 hideForStory(){for(const pile of this.piles.values())pile.root.active=false;}
 update(game:GameSession,labelsVisible=true){
  if(this.disposed)return;
  const drops=game.state.groundLoot.filter(d=>d.area===game.state.area),ids=new Set(drops.map(d=>d.id));
  for(const [id,pile]of this.piles)if(!ids.has(id)){this.remove(pile);this.piles.delete(id);}
  const names:{drop:GroundLoot;pile:Pile;distance:number}[]=[];
  for(const drop of drops){
   const distance=Math.hypot(drop.x-game.state.player.x,drop.z-game.state.player.z),visible=distance<LOOT_VIEW_RADIUS;
   const existing=this.piles.get(drop.id);
   if(!existing&&!visible)continue;
   const available=game.canPickupLoot(drop),pile=existing??this.create(drop,available);
   pile.available=available;
   pile.root.active=visible;
   if(pile.label)pile.label.node.active=false;
   if(!visible)continue;
   if(pile.aura){
    pile.aura.setWorldRotation(this.camera.node.worldRotation);
    const up=this.camera.node.up,h=pile.aura.scale.y/2-.03;pile.aura.setPosition(up.x*h,up.y*h,up.z*h);
    const alpha=this.hud.reducedMotion?228:Math.round(228+12*Math.sin(game.state.time*1.6+pile.yaw));
    if(pile.auraMaterial&&alpha!==pile.alpha){pile.alpha=alpha;this.tint(pile.auraMaterial,F.color(qualityFeedbackRole(EQUIPMENT[drop.item].quality),alpha));}
   }
   if(pile.priority&&labelsVisible)names.push({drop,pile,distance});
  }
  names.sort((a,b)=>b.pile.priority-a.pile.priority||a.distance-b.distance);
  let visibleNames=0;
  for(const {drop,pile} of names){
   this.foot.set(drop.x,this.world.height(drop)+.03,drop.z);this.camera.worldToScreen(this.foot,this.projected);
   const x=this.projected.x/Math.max(1,screen.windowSize.width)*this.hud.width-this.hud.width/2,y=this.projected.y/Math.max(1,screen.windowSize.height)*this.hud.height-this.hud.height/2;
   const unit=sys.isMobile?this.hud.height/(screen.windowSize.height/Math.max(1,screen.devicePixelRatio)):1.25;
   if(!Number.isFinite(x+y)||this.projected.z<0||this.projected.z>1||Math.abs(x)>this.hud.width/2-140*unit||Math.abs(y)>this.hud.height/2-24*unit)continue;
   const label=this.label(pile,EQUIPMENT[drop.item]);
   label.node.setPosition(x,y-16*unit);label.node.active=true;
   if(++visibleNames===3)break;
  }
 }
 private remove(pile:Pile){pile.label?.node.destroy();pile.root.destroy();for(const material of pile.materials)material.destroy();for(const mesh of pile.meshes)mesh.destroy();}
 inspect(){return Array.from(this.piles,([id,p])=>({id,visible:p.root.active,available:p.available,art:p.art,grounded:true,highlighted:p.priority>0,auraReady:!!p.auraMaterial,nameVisible:!!p.label?.node.active,name:p.label?.string,yaw:p.yaw,groundVertices:p.groundVertices,position:{x:p.root.position.x,y:p.root.position.y,z:p.root.position.z},size:{width:p.footprint,height:p.footprint},artReady:p.artReady}));}
 destroy(){this.disposed=true;for(const pile of this.piles.values())this.remove(pile);this.piles.clear();if(this.labels?.isValid)this.labels.destroy();}
}

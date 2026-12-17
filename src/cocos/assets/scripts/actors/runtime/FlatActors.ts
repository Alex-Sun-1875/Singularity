import {gameResources as resources} from '../../shared/assets/GameResources';
import {Camera,Color,EffectAsset,JsonAsset,Material,Mesh,MeshRenderer,Node,Quat,Rect,Size,SpriteFrame,Texture2D,Vec3,Vec4,geometry,gfx,primitives,utils} from 'cc';
import type {GameSession} from '../../core/GameSession';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {EQUIPMENT} from '../../data/equipment/Equipment';
import {enemyChargeDistance,enemyGuardContactAge,enemyProfile,enemyWeaponGrip,GUARD_BRACE_SECONDS,GUARD_CONTACT_SECONDS,usesMainStoryCombat} from '../../combat/common/EnemyCombat';
import {ENEMY_COMBAT_PROFILES,type BossAppearance} from '../../data/combat/EnemyCombat';
import {BOSS_ASSET_ROOTS,BOSS_FLAT_ASSETS,BOSS_NATIVE_MODELS} from '../../data/chapters/BossAssets';
import {Actors} from './Actors';
import {MONSTER_ACTORS} from '../../data/world/MonsterEcology';
import {campaignBattle,type CampaignBeat} from '../../data/cinematics/CampaignScenes';
import {CAMPAIGN_SPEAKERS,campaignCastModels,type CampaignScene} from '../../cinematics/common/CinematicTypes';
import {cinematicMark,type CinematicFraming,type CinematicPose} from '../../cinematics/runtime/CinematicBlocking';
import type {GameEvent,InteractionDef,Point,EnemySpawn} from '../../core/Contracts';
import {npcTurn,type NpcConversation} from './NpcMotion';
import {impactStyle,impactKey,falconLean,type EnemyContact} from '../../data/combat/CombatImpact';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {playerActionPose,samplePlayerAction,playerHurtProgress,updateWeaponReadiness,type PlayerActionSample,type PlayerPresentation,type WeaponReadiness} from './PlayerActionPresentation';
import {BOSS_GUARD_STEP_METRES,bossActionFraction,bossActionPose,flatBossTransition,sampleBossAction,type BossActionSample} from './BossActionPresentation';
import {BossAfterimages} from './BossAfterimages';
import {BossFlatMotion} from './BossFlatMotion';
import type {BootAnchors} from './BossFootwork';
import {BossPoseBlend,type BossArmPose,type BossArmSprite} from './BossPoseBlend';
import {FlatCorpsePresentation,type CorpseFrameBounds,type FallenPose,type StandingContact} from './FlatCorpsePresentation';
import {playerHandOffset} from './PlayerHandAnchors';
import {fieldNpcVisible} from '../../data/campaign/FieldQuests';
import {chapterTwoEnemyRetired} from '../../chapters/chapter-02/common/ChapterTwoEncounters';
import {peacefulBossRetirements} from '../../campaign/common/PeacefulBosses';
import {chapterTwoSideQuestNpcVisible} from '../../data/chapters/chapter-02/ChapterTwoSideQuests';
import {earlyNpcVisible} from '../../campaign/common/EarlyChapterState';

type Origin=[number,number]|{x:number;y:number};
type EquipmentAnchor={x:number;y:number;angle:number};
type MovementEquipment={image:string;hands?:Record<string,FlatAction>;weapons:Record<string,Partial<Record<'held'|'stowed'|'quiver',FlatAction>>>};
type FrameOrigins=Origin[]|Record<string,Origin|Origin[]>;
type AtlasRect=[number,number,number,number];
type AtlasFrameAlias={image:string;rect:AtlasRect};
type PackedFrame=AtlasFrameAlias&{offset:[number,number];flipX?:boolean};
type PackedAtlases={sheets:Record<string,[number,number]>;frames:Record<string,Record<string,PackedFrame>>};
type PackedSampling={tiling:Vec4;bounds:Vec4};
export type FlatAction={image?:string;frameImages?:string[];frameWidth?:number;frameHeight?:number;perFrameRects?:[number,number,number,number][];frameRectsByImage?:Record<string,[number,number,number,number][]>;origin?:Origin;frames?:number;fps?:number;columns?:number;frameIndices?:number[];directionFrameIndices?:number[];directionalFrames?:Record<string,number[]>;phaseStarts?:number[];bossPhaseAnchors?:readonly [number,number];bossContinuationFrame?:number;bossHoldFacingOnRecovery?:boolean;worldUnitsPerPixel?:number;loop?:boolean;row?:number;absoluteFrameIndices?:boolean;perFrameOrigins?:FrameOrigins;alphaBounds?:number[][];strideMetres?:number;nominalSpeedMetresPerSecond?:number;equipmentLayer?:'held'|'stowed';equipmentAnchors?:Partial<Record<'held'|'stowed',Record<string,EquipmentAnchor[]>>>;sharedBody?:string;handOcclusion?:string};
type FlatDirectionalAtlas=Required<Pick<FlatAction,'image'|'frameWidth'|'frameHeight'|'columns'|'origin'|'worldUnitsPerPixel'|'alphaBounds'>> & {
 sockets?:Record<string,Origin>;frameSockets?:Record<string,Array<Origin|null>>;
};
type CutoutArtwork={rect:[number,number,number,number];origin:[number,number]};
type ArmPartArtwork=CutoutArtwork&{pivot:[number,number]};
type ArmArtwork={upper:ArmPartArtwork;lower:ArmPartArtwork;pauldron:CutoutArtwork;wrist:[number,number];hammerHead:[number,number];behindBody:boolean;showOuterShoulder?:boolean};
type SurfaceAtlas={image:string;regions:Record<string,[number,number,number,number]>;sheen:number};
type SurfaceMaterial={effect:EffectAsset;texture:Texture2D;regions:Map<string,Vec4>};
export type FlatActorManifest={relief?:SurfaceAtlas;packedAtlases?:PackedAtlases;fallen?:FallenPose;frameWidth:number;frameHeight:number;origin:Origin;directions:string[];columns?:number;image?:string;poseBlendEffect?:string;steadyFrames?:boolean;alphaThreshold?:number;edgeWidth?:number;perFrameOrigins?:FrameOrigins;perFrameFootAnchors?:[number,number][];perFrameBoots?:BootAnchors[];perFrameArmPoses?:BossArmPose[];armFrames?:ArmArtwork[];perFrameRects?:FlatAction['perFrameRects'];frameSockets?:Record<string,Array<Origin|null>>;alphaBounds?:number[][];frameScaleFactors?:Record<string,number[]>;atlasFrameAliases?:Record<string,Record<string,AtlasFrameAlias>>;camera?:{worldUnitsPerPixel?:number;projectedFootprint?:true};directionalAtlases?:Record<string,FlatDirectionalAtlas>;actions:Record<string,FlatAction>;movementEquipment?:MovementEquipment};
type FlatFrame={frame:SpriteFrame;mesh:Mesh;texture:Texture2D;packed?:PackedSampling;reliefRegion?:Vec4;origin:[number,number];foot?:[number,number];arm?:BossArmSprite;armPose?:BossArmPose;index:number;scaleFactor:number};
type CachedFrame={key:string;plain:FlatFrame;meshed?:FlatFrame};
type FlatAsset={relief?:SurfaceMaterial;id:string;manifest:FlatActorManifest;poseEffect?:EffectAsset;textures:Map<string,Texture2D>;frames:Map<string,SpriteFrame>;meshes:Map<string,Mesh>;samples:WeakMap<FlatAction,Map<number,Map<number,CachedFrame>>>;headHeights:number[];presentationRadius:number};
type CampaignActorSnapshot={position:Vec3;active:boolean;angle:number;state:string;requestedAction:string;clock:number;progress?:number;tint?:Color|Vec4};
export type FlatActor={ground?:{x:number;z:number;plane:Vec4};root:Node;model:Node;sprite:Node;renderer:MeshRenderer;material:Material;quadFrame?:SpriteFrame;quadTiling?:Vec4;quadRelief?:Vec4;edgeMaterial?:Material;edges?:{node:Node;renderer:MeshRenderer;x:number;y:number}[];id:string;modelId:string;asset:FlatAsset;state:string;requestedAction:string;sampledAction:string;resolvedPose?:{requested:string;sample:[string,FlatAction]};clock:number;frame:number;ordinal:number;progress?:number;direction:number;facingAngle?:number;facingRevision?:number;facingHysteresis?:number;angle:number;speed:number;actionId?:string;renderedWeaponId?:string;phase?:string;phaseDuration?:number;enemyPose?:string;motion?:PlayerActionSample;bossMotion?:BossActionSample;bossAppearance?:BossAppearance;reusedConcept:boolean;equipment?:{root:Node;sprite:Node;renderer:MeshRenderer;handSprite:Node;handRenderer:MeshRenderer;backRoot:Node;backSprite:Node;backRenderer:MeshRenderer;material:Material}};
export type FlatPortrait={frame:SpriteFrame;texture:Texture2D;rect:Rect;origin:[number,number];worldUnitsPerPixel:number;conceptAsset:string;bounds?:number[]};

const RESOURCE='flat2d/characters/';
const NPC_RESOURCE='flat2d/npcs/';
const WORKSHOP_WORKER_ART=['npc-workshop-porter','npc-workshop-mechanic','npc-workshop-helper'] as const;
const NPC_ART=new Set<string>([
 'npc-bran','npc-linna','npc-severin','npc-orin','npc-eina','npc-millwright','npc-keeper',
 'npc-bren','npc-tarek','npc-ida','npc-luen','npc-ryn','npc-milo',...WORKSHOP_WORKER_ART,
 'npc-ferry-watchman','npc-mill-watchman','npc-hunting-survivor','npc-highland-scout',
]);
const NPC_FOLLOW_UP = new Map([
 ['side-npc-ida','early-npc-repairs'],
 ['field-npc-tarek','early-npc-ledger'],
]);
function npcVisible(id:string,state:GameSession['state']){
 const followUp=NPC_FOLLOW_UP.get(id);
 if(followUp&&earlyNpcVisible(followUp,state))return false;
 return fieldNpcVisible(id,state.flags)&&chapterTwoSideQuestNpcVisible(id,state)&&earlyNpcVisible(id,state);
}
const LAYER=1<<18;
const ENEMY_TEMPLATE_CONCEPTS:Record<string,string>={"R1-1":"raider","R1-2":"raider-shield","R1-3":"raider-archer","R2-1":"mine-worker","R2-3":"mine-crawler","R1-4":"r1-4","R2-2":"r2-2","R2-4":"r2-4","R3-1":"r3-1","R3-2":"r3-2","R3-3":"r3-3","R3-4":"r3-4","R4-1":"r4-1","R4-2":"r4-2","R4-3":"r4-3","R4-4":"r4-4","U1-1":"u1-1","U1-2":"u1-2","U1-3":"u1-3","U1-4":"u1-4","U2-1":"u2-1","U2-2":"u2-2","U2-3":"u2-3","U2-4":"u2-4","ELITE_01":"elite-01","ELITE_02":"elite-02","ELITE_03":"elite-03","ELITE_04":"elite-04","ELITE_05":"elite-05","ELITE_06":"elite-06","ELITE_07":"elite-07","ELITE_08":"elite-08"};
const LEGACY_ENEMY_CONCEPTS:Record<string,string>={captain:'captain',archer:'raider-archer',shield:'raider-shield'};
// These source sheets have one authored primary action, not a separate drawing
// for every move. Reuse that character's action for secondary moves explicitly;
// a future independently authored pose takes precedence in action().
const ENEMY_PRIMARY_POSE_ADAPTERS:Record<string,Record<string,string>>={
 'r2-4':{attack_sword:'interact'},'r4-4':{interact:'attack_sword'},
 'elite-01':{interact:'attack_sword'},'elite-02':{interact:'attack_bow'},
 'elite-03':{interact:'attack_sword'},'elite-04':{interact:'attack_sword'},
 'elite-05':{spell:'attack_sword'},'elite-06':{spell:'attack_sword_step2'},'elite-07':{spell:'attack_sword'},
};
Object.assign(ENEMY_TEMPLATE_CONCEPTS,MONSTER_ACTORS);
const ENEMY_CONCEPTS=new Set(Object.values(ENEMY_TEMPLATE_CONCEPTS));
for(const profile of Object.values(ENEMY_COMBAT_PROFILES))if(profile.bossAppearance)ENEMY_CONCEPTS.add(profile.bossAppearance.flatAsset);
const CONCEPTS=new Set(['raphael','mira','lorn','nightqi','kael','evelyn'].concat(Array.from(ENEMY_CONCEPTS)));
type EnemyActorSource={id:string;x:number;z:number;templateId?:string;bossId?:string;contentId?:string;kind:string};
const enemyConcept=(enemy:EnemyActorSource,appearance?:BossAppearance)=>appearance?.flatAsset??ENEMY_TEMPLATE_CONCEPTS[enemy.templateId??enemy.bossId??enemy.contentId??'']??LEGACY_ENEMY_CONCEPTS[enemy.kind]??'raider';
const poseAlias=(actor:FlatActor,requested:string)=>actor.bossAppearance?actor.bossAppearance.flatPoseAliases?.[requested]:ENEMY_PRIMARY_POSE_ADAPTERS[actor.asset.id]?.[requested];
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const xy=(origin:Origin|undefined,fallback:[number,number]):[number,number]=>Array.isArray(origin)?[origin[0],origin[1]]:origin&&'x'in origin?[origin.x,origin.y]:fallback;
const imageName=(name:string)=>name.replace(/\\/g,'/').replace(/^\.\//,'').replace(/\.(png|webp|jpg|jpeg)$/i,'');
const normalDirection=(name:string)=>name.toLowerCase().replace(/[\s_-]/g,'');
function directionalAtlas(manifest:FlatActorManifest,action:FlatAction,direction:number){
 const name=manifest.directions[direction];
 return action.directionalFrames?.[name]?manifest.directionalAtlases?.[name]:undefined;
}
function frameLayout(manifest:FlatActorManifest,action:FlatAction,direction:number,ordinal:number){
 const view=directionalAtlas(manifest,action,direction),layout=view??action;
 const name=imageName(view?.image??action.frameImages?.[ordinal]??action.image??manifest.image??'atlas.png');
 return {name,view,layout};
}
function frameRegion(m:FlatActorManifest,action:FlatAction,direction:number,ordinal:number,source:ReturnType<typeof frameLayout>,layoutWidth:number){
 const {name,view,layout}=source;
 const cellWidth=layout.frameWidth??m.frameWidth,cellHeight=layout.frameHeight??m.frameHeight;
 const columns=layout.columns??m.columns??Math.max(1,Math.floor(layoutWidth/cellWidth));
 const column=action.frameIndices?.[ordinal]??ordinal;
 const index=action.directionalFrames?.[m.directions[direction]]?.[ordinal]??action.directionFrameIndices?.[direction]??
  (action.absoluteFrameIndices?column:(action.row??direction)*columns+column);
 const rect=view?undefined:action.frameRectsByImage?.[name]?.[index]??action.perFrameRects?.[index]??m.perFrameRects?.[index];
 const sourceRect=rect??[index%columns*cellWidth,Math.floor(index/columns)*cellHeight,cellWidth,cellHeight] as const;
 const alias=m.atlasFrameAliases?.[name]?.[sourceRect.join(',')],sheet=alias?imageName(alias.image):name;
 const logicalRect=alias?.rect??sourceRect;
 return {cellWidth,cellHeight,index,sheet,logicalRect,packed:m.packedAtlases?.frames[sheet]?.[logicalRect.join(',')]};
}
const directionAngles:Record<string,number>={up:0,upright:Math.PI/4,right:Math.PI/2,downright:Math.PI*3/4,down:Math.PI,downleft:-Math.PI*3/4,left:-Math.PI/2,upleft:-Math.PI/4};
const NO_SURFACE=new Vec4(0,0,0,0);
const NEUTRAL_TONE=[1,1,1] as const;
const weaponFamily=(id:string):'bow'|'staff'|'sword'=>EQUIPMENT[id]?.kind==='bow'?'bow':EQUIPMENT[id]?.kind==='staff'?'staff':'sword';
const MONSTER_CONCEPTS=new Set(Object.values(MONSTER_ACTORS));
// Cover every authored pose around the ground anchor. Rigs, authored sockets
// and depth-offset cutouts keep their full presentation path.
function presentationRadius(manifest:FlatActorManifest):number {
 if(manifest.poseBlendEffect||manifest.frameSockets||manifest.armFrames||manifest.directionalAtlases||manifest.camera?.projectedFootprint)return 0;
 let width=manifest.frameWidth,height=manifest.frameHeight,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,scaleFactor=1;
 let units=manifest.camera?.worldUnitsPerPixel??.008;
 const includeRect=([,,w,h]:AtlasRect)=>{width=Math.max(width,w);height=Math.max(height,h);};
 const includeOrigins=(source:Origin|FrameOrigins|undefined):void=>{
  if(!source)return;
  if(Array.isArray(source)&&typeof source[0]!=='number'){for(const origin of source)includeOrigins(origin as Origin);return;}
  if(!Array.isArray(source)&&typeof source.x!=='number'){for(const origin of Object.values(source))includeOrigins(origin as Origin|Origin[]);return;}
  const [x,y]=xy(source as Origin,[0,0]);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
 };
 includeOrigins(manifest.origin);includeOrigins(manifest.perFrameOrigins);
 manifest.perFrameRects?.forEach(includeRect);
 for(const aliases of Object.values(manifest.atlasFrameAliases??{}))for(const alias of Object.values(aliases))includeRect(alias.rect);
 for(const factors of Object.values(manifest.frameScaleFactors??{}))for(const factor of factors)scaleFactor=Math.max(scaleFactor,factor);
 for(const action of Object.values(manifest.actions)){
  width=Math.max(width,action.frameWidth??0);height=Math.max(height,action.frameHeight??0);units=Math.max(units,action.worldUnitsPerPixel??0);
  includeOrigins(action.origin);includeOrigins(action.perFrameOrigins);
  action.perFrameRects?.forEach(includeRect);
  for(const rects of Object.values(action.frameRectsByImage??{}))rects.forEach(includeRect);
 }
 const body=Math.hypot(Math.max(maxX,width-minX),Math.max(maxY,height-minY))*units*scaleFactor;
 // Relief shadows project along a clamped sun ray in enemy-relief.effect.
 // The extra reach also covers recoil and the head-feedback screen margin.
 return Number.isFinite(body)?body*(manifest.relief?5:1.2)+1:0;
}
// Cocos transform setters invalidate descendants even if the values match.
const position=(node:Node,x:number,y:number,z:number)=>{const p=node.position;if(p.x!==x||p.y!==y||p.z!==z)node.setPosition(x,y,z);};
const scale=(node:Node,x:number,y:number,z:number)=>{const s=node.scale;if(s.x!==x||s.y!==y||s.z!==z)node.setScale(x,y,z);};
const faceCamera=(node:Node,camera:Camera)=>{const rotation=camera.node.worldRotation;if(!Quat.equals(node.worldRotation,rotation))node.setWorldRotation(rotation);};
const setActorTint=(actor:FlatActor,r:number,g:number,b:number,a:number)=>{
 const current=actor.material.getProperty('mainColor')as Color|Vec4;
 const x=current instanceof Color?current.r/255:current.x,y=current instanceof Color?current.g/255:current.y,z=current instanceof Color?current.b/255:current.z,w=current instanceof Color?current.a/255:current.w;
 if(x!==r||y!==g||z!==b||w!==a)actor.material.setProperty('mainColor',new Vec4(r,g,b,a));
};

/** Concept-image characters in the existing metre-based world; no model assets.
 * Native quad meshes reuse SpriteFrame UVs with the already bundled unlit
 * transparent technique. The holder is the ground anchor; a camera-facing
 * child carries the image and its per-frame foot correction.
 */
export class FlatActors {
 private active=new Map<string,FlatActor>();
 private arriving=new Set<string>();private arrivalFailure=new Set<string>();
 private assets=new Map<string,FlatAsset>();
 private pending=new Map<string,Promise<FlatAsset>>();
 private enemyTextures=new Set<Texture2D>();
 private cinematicScene?:CampaignScene;
 private readonly hiddenFallen:Node[]=[];
 private readonly cinematicCast=new Map<string,FlatActor>();
 private readonly cinematicOriginals=new Map<FlatActor,CampaignActorSnapshot>();
 private castEffect?:EffectAsset;
 private readonly closeups=new Map<FlatActor,Material>();
 private readonly quad:Mesh;
 private readonly afterimages=new BossAfterimages();
 private readonly bossMeshes=new Map<string,BossFlatMotion>();
 private readonly bossStrides=new WeakMap<FlatActor,number>();
 private readonly bossTransitions=new WeakMap<FlatActor,{facing:number;walkDistance:number;lastWalkAt:number}>();
 private readonly poseBlends=new WeakMap<FlatActor,BossPoseBlend>();
 private readonly corpses:FlatCorpsePresentation;
 private readonly sceneNpcs=new Map<FlatActor,{home:number;locations:InteractionDef[];near:boolean;nextSight:number}>();
 private readonly npcContacts=new WeakMap<FlatActor,StandingContact>();
 private readonly settledInVictory=new WeakSet<FlatActor>();
 private readonly corpseBounds=new WeakMap<FlatFrame,CorpseFrameBounds>();
 private disposed=false;
 private carryReadiness:WeaponReadiness={ready:false,until:-Infinity};
 private combatReady=false;
 reducedMotion=false;
 private impacts=new Map<string,EnemyContact>();
 private readonly hitRotation=new Quat();
 private hurtUntil=new Map<string,number>();
 private electricHurt=new Set<string>();
 private defeatedUntil=new Map<string,number>();
 private readonly frameEnemies=new Map<string,GameSession['state']['enemies'][number]>();
 private nativeEnemies?:Actors;
 private readonly directionTargets=new WeakMap<string[],number[]>();
 private readonly presentationBounds=new geometry.AABB();
 private readonly deferredActors=new Set<FlatActor>();
 private facingRotation:Quat|undefined;private facingRevision=0;
 constructor(readonly scene:Node,readonly world:SceneBuilder,readonly camera:Camera,private readonly omitPlayer=false){this.quad=utils.createMesh(primitives.quad(),undefined,{calculateBounds:true});this.quad.name='FlatActorSharedQuad';this.corpses=new FlatCorpsePresentation(world,camera);}
 onCombatEvents(events:readonly GameEvent[],time:number){
  this.nativeEnemies?.onCombatEvents(events,time);
  const blocked=new Set(events.filter(e=>e.type==='block').map(impactKey));
  const electric=new Set(events.filter(e=>e.type==='skill_hit'&&String(e.skillId).startsWith('THU_')).map(e=>String(e.targetId)));
  for(const event of events){
   if(event.type==='area'){this.impacts.clear();this.hurtUntil.clear();this.electricHurt.clear();this.defeatedUntil.clear();continue;}
   if(!event.id||!this.active.has(event.id))continue;
   const impact=impactStyle(event,blocked.has(impactKey(event)));
   if(impact){
    const previous=this.impacts.get(event.id);
    if(!previous||time-previous.start>.07||impact.priority>previous.style.priority){
     this.impacts.set(event.id,{start:time,style:impact,angle:Number(event.angle??0),falcon:event.skillId==='BOW_06'&&impact.kind!=='armor'});
    }
   }
   if(event.type==='hit'&&Number(event.hpLost)>0){this.hurtUntil.set(event.id,time+.16);if(electric.has(event.id))this.electricHurt.add(event.id);else this.electricHurt.delete(event.id);}
   if(event.type==='defeat')this.defeatedUntil.set(event.id,time+.4);
  }
 }
 private concept(modelId:string):string {
  if(!CONCEPTS.has(modelId)&&!NPC_ART.has(modelId))throw new Error(`Missing independent flat character artwork for '${modelId}'`);
  return modelId;
 }
 /** Match createEnemy's native/painted choice before the destination scene exists. */
 static destinationArt(enemies:readonly EnemySpawn[]){
  const cast=new Set<string>(),native=new Set<string>();
  for(const enemy of enemies.slice().sort((a,b)=>Number(!!b.bossId)-Number(!!a.bossId))){
   const appearance=enemyProfile(enemy)?.bossAppearance;
   const model=!appearance&&enemy.bossId&&BOSS_NATIVE_MODELS[enemy.bossId];
   if(model){native.add(model.prefab);continue;}
   const id=enemyConcept(enemy,appearance);
   cast.add(BOSS_FLAT_ASSETS[id]??RESOURCE+id);
  }
  return {cast:Array.from(cast),native:Array.from(native)};
 }
 static firstImage(manifest:FlatActorManifest){
  // A packed boss has different atlases for each pose. Warm the idle sheet only.
  const first=manifest.packedAtlases&&Object.values(manifest.packedAtlases.frames)[0];
  const image=first?Object.values(first)[0]?.image:manifest.actions.idle?.frameImages?.[0]??manifest.actions.idle?.image??manifest.image;
  return image&&imageName(image);
 }
 /** Use the boss's front-facing field pose. Only its idle texture is needed for UI. */
 static async bossStandingArt(bossId:string){
  const root=BOSS_ASSET_ROOTS[bossId];if(!root)return null;
  const directory=root+'/appearance';
  const manifest=await new Promise<FlatActorManifest>((resolve,reject)=>resources.load(directory+'/manifest',JsonAsset,
   (error,asset)=>error?reject(error):resolve(asset.json as FlatActorManifest)));
  const action=manifest.actions.idle,direction=Math.max(0,manifest.directions.findIndex(name=>normalDirection(name)==='down'));
  const source=frameLayout(manifest,action,direction,0);
  const loadTexture=(image:string)=>new Promise<Texture2D>((resolve,reject)=>resources.load(directory+'/'+image+'/texture',Texture2D,
   (error,texture)=>error?reject(error):resolve(texture)));
  const layoutWidth=manifest.packedAtlases?.sheets[source.name]?.[0]??
   (source.layout.columns??manifest.columns?0:(await loadTexture(source.name)).width);
  const {index,sheet,logicalRect,packed}=frameRegion(manifest,action,direction,0,source,layoutWidth);
  if(manifest.packedAtlases&&!packed)throw new Error('Missing packed standing art: '+bossId);
  const texture=await loadTexture(packed?imageName(packed.image):sheet);
  const [x,y,w,h]=packed?.rect??logicalRect;
  const bounds=packed?undefined:(source.layout.alphaBounds??manifest.alphaBounds)?.[index];
  const rect=bounds?new Rect(x+bounds[0],y+bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]):new Rect(x,y,w,h);
  return {texture,rect,flipX:!!packed?.flipX};
 }
 async load(modelId:string):Promise<FlatAsset>{
  if(this.disposed)throw new Error('Flat actors were destroyed before loading '+modelId);
  const id=this.concept(modelId),cached=this.assets.get(id);if(cached)return cached;
  const pending=this.pending.get(id);if(pending)return pending;
  const directory=BOSS_FLAT_ASSETS[id]??(NPC_ART.has(id)?NPC_RESOURCE+id.slice(4):RESOURCE+id);
  const promise=(async()=>{
   const json=await new Promise<JsonAsset>((resolve,reject)=>this.world.loadAsset(directory+'/manifest',JsonAsset,(error,asset)=>error?reject(new Error(`Missing independent flat character '${id}': ${error.message}`)):resolve(asset)));
   const manifest=json.json as FlatActorManifest;
   if(!(manifest.frameWidth>0&&manifest.frameHeight>0&&manifest.directions?.length&&manifest.actions?.idle))throw new Error('Invalid flat concept manifest: '+id);
   for(const [image,factors]of Object.entries(manifest.frameScaleFactors??{}))if(!Array.isArray(factors)||factors.some(value=>!Number.isFinite(value)||value<=0))throw new Error(`Invalid flat frame scale: ${id}/${image}`);
   for(const[name,action]of Object.entries(manifest.actions)){
    const count=action.frameIndices?.length??action.frames??1,starts=action.phaseStarts;
    if(count<1||!Number.isInteger(count))throw new Error(`Invalid flat frame count: ${id}/${name}`);
    if(action.frameImages&&(action.frameImages.length!==count||action.frameImages.some(image=>typeof image!=='string'||!image)))throw new Error(`Invalid flat frameImages: ${id}/${name}`);
    for(const [direction,indices] of Object.entries(action.directionalFrames??{})){
     const bounds=manifest.directionalAtlases?.[direction]?.alphaBounds??action.alphaBounds;
     if(!bounds||!manifest.directions.includes(direction)||indices.length!==count||
      indices.some(index=>!Number.isInteger(index)||!bounds[index]))throw new Error(`Invalid directional frames: ${id}/${name}/${direction}`);
    }
    if(starts&&(starts.length!==count||starts[0]!==0||starts.some((value,index)=>!Number.isFinite(value)||value<0||value>1||(index>0&&value<starts[index-1]))))throw new Error(`Invalid normalized phaseStarts: ${id}/${name}`);
    const anchors=action.bossPhaseAnchors;
    // Release needs a painted key. A follow-through can hold across the
    // recovery boundary without a second identical frame at that instant.
    if(anchors&&(!starts||anchors.length!==2||!(anchors[0]>0&&anchors[1]>anchors[0]&&anchors[1]<1)||!starts.includes(anchors[0])))throw new Error(`Invalid boss phase anchors: ${id}/${name}`);
    const link=action.bossContinuationFrame;
    if(link!==undefined&&(!anchors||!starts||!Number.isInteger(link)||link<0||link>=count||starts[link]>=anchors[0]))throw new Error(`Invalid boss continuation frame: ${id}/${name}`);
    if(action.worldUnitsPerPixel!==undefined&&(!Number.isFinite(action.worldUnitsPerPixel)||action.worldUnitsPerPixel<=0))throw new Error(`Invalid flat worldUnitsPerPixel: ${id}/${name}`);
    if(action.strideMetres!==undefined&&(!Number.isFinite(action.strideMetres)||action.strideMetres<=0))throw new Error(`Invalid flat strideMetres: ${id}/${name}`);
   }
   const names=new Set<string>(),packed=manifest.packedAtlases;
   if(packed){
    if(!manifest.relief||manifest.poseBlendEffect||manifest.armFrames)throw new Error('Invalid packed relief actor: '+id);
    for(const frames of Object.values(packed.frames))for(const {image} of Object.values(frames))names.add(imageName(image));
   }else{
    for(const a of Object.values(manifest.actions))for(const image of a.frameImages??[a.image??manifest.image??'atlas.png'])names.add(imageName(image));
    for(const atlas of Object.values(manifest.directionalAtlases??{}))names.add(imageName(atlas.image));
    for(const aliases of Object.values(manifest.atlasFrameAliases??{})){
     for(const {image} of Object.values(aliases))names.add(imageName(image));
    }
   }
   if(manifest.relief)names.add(imageName(manifest.relief.image));
   if(manifest.fallen)names.add(imageName(manifest.fallen.image));
   if(manifest.movementEquipment)names.add(imageName(manifest.movementEquipment.image));
   const textures=new Map<string,Texture2D>();
   const poseEffect=manifest.poseBlendEffect?await new Promise<EffectAsset>((resolve,reject)=>
    this.world.loadAsset(directory+'/'+manifest.poseBlendEffect,EffectAsset,(error,effect)=>error?reject(error):resolve(effect))):undefined;
   await Promise.all(Array.from(names,async name=>{
    const texture=await new Promise<Texture2D>((resolve,reject)=>this.world.loadAsset(directory+'/'+name+'/texture',Texture2D,(error,asset)=>{
     if(error){reject(error);return;}
     // Dynamic SpriteFrames/material texture properties do not own loader refs.
     // Each scene instance owns one ref per unique enemy texture. Hero/NPC
     // textures are shared with inventory portraits and are excluded here.
     if(ENEMY_CONCEPTS.has(id)){
      if(this.disposed){asset.addRef();asset.decRef();reject(new Error('Flat enemy texture arrived after scene disposal: '+id));return;}
      if(!this.enemyTextures.has(asset)){asset.addRef();this.enemyTextures.add(asset);}
     }else if(this.disposed){reject(new Error('Flat actor texture arrived after scene disposal: '+id));return;}
     resolve(asset);
    }));
    texture.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
    texture.setFilters(Texture2D.Filter.LINEAR,Texture2D.Filter.LINEAR);texture.setMipFilter(Texture2D.Filter.NONE);textures.set(name,texture);
   }));
   let relief:SurfaceMaterial|undefined;
   if(manifest.relief&&!poseEffect){
    const texture=textures.get(imageName(manifest.relief.image))!;
    const effect=await new Promise<EffectAsset>((resolve,reject)=>this.world.loadAsset('materials/enemy-relief',EffectAsset,
     (error,asset)=>error?reject(error):resolve(asset)));
    const regions=new Map<string,Vec4>();
    for(const [name,[x,y,w,h]] of Object.entries(manifest.relief.regions)){
     if((!packed?.sheets[name]&&!textures.has(name))||w<=0||h<=0||x<0||y<0||x+w>texture.width||y+h>texture.height)throw new Error('Invalid enemy surface atlas: '+id+'/'+name);
     regions.set(name,new Vec4(w/texture.width,h/texture.height,x/texture.width,y/texture.height));
    }
    relief={texture,effect,regions};
   }
   const asset:FlatAsset={id,manifest,poseEffect,relief,textures,frames:new Map(),meshes:new Map(),samples:new WeakMap(),headHeights:[],presentationRadius:ENEMY_CONCEPTS.has(id)?presentationRadius(manifest):0};
   if(!this.disposed)this.assets.set(id,asset);return asset;
  })().catch(error=>{this.pending.delete(id);throw error;});
  this.pending.set(id,promise);return promise;
 }
 private action(actor:FlatActor,requested:string):[string,FlatAction]{
  if(actor.resolvedPose?.requested===requested)return actor.resolvedPose.sample;
  const actions=actor.asset.manifest.actions;
  let name=requested;
  if(!actions[name]){
   const primary=poseAlias(actor,requested);
   if(primary&&actions[primary])name=primary;
   else if(requested==='attack_bow'&&actions.idle_bow)name='idle_bow';
   else if(requested==='attack_staff'&&actions.idle_staff)name='idle_staff';
   else if((requested==='run'||requested==='dodge')&&actions.walk)name='walk';
   else name='idle';
  }
  const sample:[string,FlatAction]=[name,actions[name]];
  actor.resolvedPose={requested,sample};
  return sample;
 }
 private movementAction(actor:FlatActor,state:string,weapon:string,weaponId:string):string{
  weaponId=EQUIPMENT[weaponId]?.artSource??weaponId;
  const actions=actor.asset.manifest.actions;
  if(actions[state+'_'+weaponId])return state+'_'+weaponId;
  if(weapon==='sword')return state;
  const candidates=[state+'_'+weapon,...(state==='run'?['walk_'+weapon]:[]),'idle_'+weapon];
  for(const candidate of candidates)if(actions[candidate])return candidate;
  throw new Error(`Missing held-${weapon} ${state} image for ${actor.modelId}; refusing a sword-pose substitution`);
 }
 private updateCombatReady(game:GameSession){
  this.combatReady=updateWeaponReadiness(this.carryReadiness,game,this.world);
 }
 private playerAction(actor:FlatActor,state:string,weapon:string,weaponId:string):string{
  // Reuse only the authored item artwork or its registered art alias.
  weaponId=EQUIPMENT[weaponId]?.artSource??weaponId;
  const exploration='explore_'+state+'_'+weaponId;
  if(!this.combatReady&&['idle','walk','run','dodge','interact'].includes(state)&&actor.asset.manifest.actions[exploration])return exploration;
  return ['idle','walk','run'].includes(state)?this.movementAction(actor,state,weapon,weaponId):actor.asset.manifest.actions[state+'_'+weaponId]?state+'_'+weaponId:state;
 }
 private origin(asset:FlatAsset,action:FlatAction,direction:number,index:number,ordinal:number):[number,number]{
  const manifest=asset.manifest,fallback=xy(action.origin??manifest.origin,[(action.frameWidth??manifest.frameWidth)/2,action.frameHeight??manifest.frameHeight]);
  const origins=action.perFrameOrigins??manifest.perFrameOrigins;if(!origins)return fallback;
  if(Array.isArray(origins))return xy(origins[index],fallback);
  const value=origins[manifest.directions[direction]]??origins[String(index)];
  if(Array.isArray(value)&&Array.isArray(value[0]))return xy((value as Origin[])[ordinal],fallback);
  return xy(value as Origin|undefined,fallback);
 }
 private frame(asset:FlatAsset,action:FlatAction,direction:number,ordinal:number,withMesh=true):FlatFrame{
  // Loaded manifests are immutable. Share their exact sample metadata across
  // actors/head queries; keep animation clocks and live transforms uncached.
  let directions=asset.samples.get(action);
  if(!directions){directions=new Map();asset.samples.set(action,directions);}
  let ordinals=directions.get(direction);
  if(!ordinals){ordinals=new Map();directions.set(direction,ordinals);}
  let cached=ordinals.get(ordinal);
  if(!cached){
   const m=asset.manifest,source=frameLayout(m,action,direction,ordinal),{name,layout}=source;
   const layoutTexture=asset.textures.get(name);
   const layoutWidth=m.packedAtlases?.sheets[name]?.[0]??layoutTexture!.width;
   // The authored rectangle defines the pose geometry and sockets.
   const {cellWidth,cellHeight,index,sheet,logicalRect,packed}=frameRegion(m,action,direction,ordinal,source,layoutWidth);
   const rectKey=logicalRect.join(',');
   if(m.packedAtlases&&!packed)throw new Error('Missing packed actor frame: '+asset.id+'/'+sheet+'/'+rectKey);
   const texture=asset.textures.get(packed?imageName(packed.image):sheet)!;
   const key=sheet+':'+(m.armFrames?'':index+':')+rectKey;
   const frame=this.atlasFrame(asset,key,texture,...(packed?.rect??logicalRect),[logicalRect[2],logicalRect[3]]);
   let reliefRegion=asset.relief?.regions.get(sheet);
   let sampling:PackedSampling|undefined;
   if(packed){
    const [dx,dy]=packed.offset,[x,y,width,height]=packed.rect,[sx,sy,fullWidth,fullHeight]=logicalRect;
    const [oldWidth,oldHeight]=m.packedAtlases!.sheets[sheet];
    const uStart=(x+(packed.flipX?width:0))/texture.width;
    const uStep=(packed.flipX?-1:1)*fullWidth/texture.width,vStep=-fullHeight/texture.height;
    sampling={
     tiling:new Vec4(uStep,vStep,uStart-dx/fullWidth*uStep,(y+height)/texture.height-(1-(dy+height)/fullHeight)*vStep),
     bounds:new Vec4(x/texture.width,y/texture.height,(x+width)/texture.width,(y+height)/texture.height),
    };
    if(reliefRegion){
     const shiftX=(packed.flipX?-1:1)*texture.width/oldWidth,shiftY=texture.height/oldHeight;
     const fromX=(sx+dx)/oldWidth-uStart*shiftX,fromY=(sy+dy)/oldHeight-y/texture.height*shiftY;
     reliefRegion=new Vec4(reliefRegion.x*shiftX,reliefRegion.y*shiftY,
      reliefRegion.z+reliefRegion.x*fromX,reliefRegion.w+reliefRegion.y*fromY);
    }
   }
   const anchor=m.perFrameFootAnchors?.[index];
   const foot:[number,number]|undefined=anchor&&[anchor[0]/cellWidth,1-anchor[1]/cellHeight];
   const art=m.armFrames?.[direction];
   const arm=art&&{
    upper:{frame:this.atlasFrame(asset,`${name}:upper:${direction}`,layoutTexture!,...art.upper.rect),
     origin:art.upper.origin,pivot:art.upper.pivot},
    lower:{frame:this.atlasFrame(asset,`${name}:lower:${direction}`,layoutTexture!,...art.lower.rect),
     origin:art.lower.origin,pivot:art.lower.pivot},
    pauldron:{frame:this.atlasFrame(asset,`${name}:pauldron:${direction}`,layoutTexture!,...art.pauldron.rect),
     origin:art.pauldron.origin},
    wrist:art.wrist,hammerHead:art.hammerHead,behindBody:art.behindBody,showOuterShoulder:art.showOuterShoulder,
   };
   cached={key,plain:{frame,mesh:this.quad,texture,packed:sampling,reliefRegion,origin:this.origin(asset,layout,direction,index,ordinal),
    foot,arm,armPose:m.perFrameArmPoses?.[index],index,scaleFactor:m.frameScaleFactors?.[name]?.[index]??1}};
   ordinals.set(ordinal,cached);
  }
  if(!withMesh)return cached.plain;
  if(cached.meshed)return cached.meshed;
  const {frame}=cached.plain;
  let mesh=asset.meshes.get(cached.key);
  if(!mesh){
   const geometry=primitives.quad(),uv=frame.uv;
   // SpriteFrame.uv is BL, BR, TL, TR (the same order as native Sprite's
   // simple assembler). Native quad vertices are BL, TL, TR, BR.
   geometry.uvs=[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7],uv[2],uv[3]];
   mesh=utils.createMesh(geometry,undefined,{calculateBounds:true});asset.meshes.set(cached.key,mesh);
  }
  return cached.meshed={...cached.plain,mesh};
 }
 private atlasFrame(asset:FlatAsset,key:string,texture:Texture2D,x:number,y:number,width:number,height:number,logicalSize:[number,number]=[width,height]){
  const cached=asset.frames.get(key);
  if(cached)return cached;
  if(x<0||y<0||x+width>texture.width||y+height>texture.height)throw new Error(`Flat concept frame outside atlas: ${asset.id}/${key}`);
  const frame=new SpriteFrame();
  frame.name=asset.id+':'+key;
  frame.reset({texture,rect:new Rect(x,y,width,height),originalSize:new Size(...logicalSize)});
  frame.packable=false;
  asset.frames.set(key,frame);
  return frame;
 }
 private showEquipment(actor:FlatActor,action:FlatAction,direction:number,ordinal:number){
  const carry=action.equipmentLayer,definition=actor.asset.manifest.movementEquipment;
  if(actor.id!=='player'||!carry||!definition){if(actor.equipment){actor.equipment.root.active=false;actor.equipment.handSprite.active=false;actor.equipment.backRoot.active=false;}return;}
  const weapon=actor.renderedWeaponId??'W01',fallback=weaponFamily(weapon)==='bow'?'W07':weaponFamily(weapon)==='staff'?'W11':'W01';
  const item=definition.weapons[weapon]?.[carry]??definition.weapons[EQUIPMENT[weapon]?.artSource??weapon]?.[carry]??definition.weapons[fallback]?.[carry];
  const facing=actor.asset.manifest.directions[direction],anchor=action.equipmentAnchors?.[carry]?.[facing]?.[ordinal];
  if(!item||!anchor)throw new Error(`Missing shared locomotion weapon/socket: ${weapon}/${carry}/${facing}/${ordinal}`);
  if(!actor.equipment){
   const root=new Node('MovementWeaponSocket'),sprite=new Node('MovementWeaponImage');root.layer=LAYER;sprite.layer=LAYER;actor.model.addChild(root);root.addChild(sprite);
   const material=new Material();material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true,USE_ALPHA_TEST:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
   material.setProperty('mainColor',Color.WHITE);material.setProperty('alphaThreshold',actor.asset.manifest.alphaThreshold??.025);
   const renderer=sprite.addComponent(MeshRenderer);renderer.setSharedMaterial(material,0);renderer.priority=0;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
   const handSprite=new Node('MovementGripOcclusion');handSprite.layer=LAYER;actor.model.addChild(handSprite);const handRenderer=handSprite.addComponent(MeshRenderer);handRenderer.setSharedMaterial(material,0);handRenderer.priority=0;handRenderer.shadowCastingMode=0;handRenderer.receiveShadow=0;
   const backRoot=new Node('MovementQuiverSocket'),backSprite=new Node('MovementQuiverImage');backRoot.layer=LAYER;backSprite.layer=LAYER;actor.model.addChild(backRoot);backRoot.addChild(backSprite);const backRenderer=backSprite.addComponent(MeshRenderer);backRenderer.setSharedMaterial(material,0);backRenderer.priority=0;backRenderer.shadowCastingMode=0;backRenderer.receiveShadow=0;
   actor.equipment={root,sprite,renderer,handSprite,handRenderer,backRoot,backSprite,backRenderer,material};
  }
  const gear=actor.equipment,sample=this.frame(actor.asset,item,direction,0),upp=item.worldUnitsPerPixel??.0025,w=sample.frame.rect.width,h=sample.frame.rect.height;
  gear.root.active=true;gear.root.setPosition(anchor.x,anchor.y,(carry==='held'?normalDirection(facing)!=='up':normalDirection(facing)==='up')?.045:.025);gear.root.setRotationFromEuler(0,0,anchor.angle);
  gear.sprite.setScale(w*upp,h*upp,1);gear.sprite.setPosition((w/2-sample.origin[0])*upp,(sample.origin[1]-h/2)*upp,0);
  if(gear.renderer.mesh!==sample.mesh)gear.renderer.mesh=sample.mesh;
  if(gear.material.getProperty('mainTexture')!==sample.texture)gear.material.setProperty('mainTexture',sample.texture);
  const quiver=carry==='held'?(definition.weapons[weapon]?.quiver??definition.weapons[EQUIPMENT[weapon]?.artSource??weapon]?.quiver??definition.weapons[fallback]?.quiver):undefined,backAnchor=action.equipmentAnchors?.stowed?.[facing]?.[ordinal];gear.backRoot.active=!!quiver&&!!backAnchor;
  if(quiver&&backAnchor){const back=this.frame(actor.asset,quiver,direction,0),unit=quiver.worldUnitsPerPixel??.0025,bw=back.frame.rect.width,bh=back.frame.rect.height;gear.backRoot.setPosition(backAnchor.x,backAnchor.y,normalDirection(facing)==='up'?.045:.025);gear.backRoot.setRotationFromEuler(0,0,backAnchor.angle);gear.backSprite.setScale(bw*unit,bh*unit,1);gear.backSprite.setPosition((bw/2-back.origin[0])*unit,(back.origin[1]-bh/2)*unit,0);if(gear.backRenderer.mesh!==back.mesh)gear.backRenderer.mesh=back.mesh;}
  const handDef=definition.hands?.[action.handOcclusion??''];gear.handSprite.active=!!handDef;
  if(handDef){const hand=this.frame(actor.asset,handDef,direction,ordinal),unit=handDef.worldUnitsPerPixel??.004,hw=hand.frame.rect.width,hh=hand.frame.rect.height;gear.handSprite.setScale(hw*unit,hh*unit,1);gear.handSprite.setPosition((hw/2-hand.origin[0])*unit,(hand.origin[1]-hh/2)*unit,.055);if(gear.handRenderer.mesh!==hand.mesh)gear.handRenderer.mesh=hand.mesh;}
 }
 async create(id:string,modelId:string,x:number,z:number,bossAppearance?:BossAppearance):Promise<FlatActor|undefined>{
  const asset=await this.load(modelId);if(this.disposed||!this.world.root.isValid)return;
  return this.instantiate(id,asset,x,z,bossAppearance);
 }
 private instantiate(id:string,asset:FlatAsset,x:number,z:number,bossAppearance?:BossAppearance){
  const previous=this.active.get(id);if(previous)return previous;
  const modelId=asset.id;
  const root=new Node(id),model=new Node('FlatConcept:'+modelId),sprite=new Node('ConceptImage');
  this.world.root.addChild(root);root.setPosition(x,this.world.height({x,z}),z);root.addChild(model);model.addChild(sprite);
  for(const node of[root,model,sprite])node.layer=LAYER;
  const material=new Material();material.name='FlatConcept:'+id;
  if(asset.poseEffect)material.initialize({effectAsset:asset.poseEffect});
  else if(asset.relief){
   material.initialize({effectAsset:asset.relief.effect});
   material.setProperty('reliefMap',asset.relief.texture);
   material.setProperty('sheen',asset.manifest.relief!.sheen);
  }else material.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true,USE_ALPHA_TEST:!!asset.manifest.alphaThreshold},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
  if(!material.passes.length){root.destroy();material.destroy();throw new Error('Flat actor requires the bundled builtin-unlit transparent technique');}
  material.setProperty('mainColor',Color.WHITE);
  // Some generated cutouts retain 1–5/255 alpha in otherwise empty pixels.
  // The native shader discards that noise without changing source image bytes.
  if(!asset.poseEffect&&asset.manifest.alphaThreshold)material.setProperty('alphaThreshold',asset.manifest.alphaThreshold);
  const renderer=sprite.addComponent(MeshRenderer);renderer.setSharedMaterial(material,0);renderer.mesh=this.quad;renderer.priority=0;renderer.shadowCastingMode=0;renderer.receiveShadow=0;
  const actor:FlatActor={root,model,sprite,renderer,material,id,modelId,asset,bossAppearance,state:'idle',requestedAction:'idle',sampledAction:'idle',clock:0,frame:-1,ordinal:0,direction:-1,angle:Math.atan2(-this.camera.node.forward.x,-this.camera.node.forward.z),speed:0,reusedConcept:false};
  if(asset.poseEffect){
   const {frameWidth:width,frameHeight:height,camera,alphaThreshold}=asset.manifest;
   const origin=xy(asset.manifest.origin,[width/2,height]),unit=camera?.worldUnitsPerPixel??.008;
   scale(sprite,width*unit,height*unit,1);
   position(sprite,(width/2-origin[0])*unit,(origin[1]-height/2)*unit,.035);
   const poses=new BossPoseBlend(material,width,height,origin,alphaThreshold??.025);
   poses.initialize();this.poseBlends.set(actor,poses);
  }
  const edgeWidth=id==='player'?asset.manifest.edgeWidth??0:0;
  if(edgeWidth>0){
   // Reuse native cutout quads for a subpixel dark contour on busy ground.
   // The four offsets share the current frame/texture, rather than a second atlas.
   const edgeMaterial=new Material();edgeMaterial.initialize({effectName:'builtin-unlit',technique:1,defines:{USE_TEXTURE:true,USE_ALPHA_TEST:true},states:{rasterizerState:{cullMode:gfx.CullMode.NONE},depthStencilState:{depthTest:true,depthWrite:false}}});
   edgeMaterial.setProperty('mainColor',new Color(8,13,19,180));edgeMaterial.setProperty('alphaThreshold',asset.manifest.alphaThreshold??.025);actor.edgeMaterial=edgeMaterial;
   actor.edges=[[-edgeWidth,0],[edgeWidth,0],[0,-edgeWidth],[0,edgeWidth]].map(([x,y])=>{
    const node=new Node('ReadabilityEdge');node.layer=LAYER;model.addChild(node);const edge=node.addComponent(MeshRenderer);edge.setSharedMaterial(edgeMaterial,0);edge.priority=0;edge.shadowCastingMode=0;edge.receiveShadow=0;return{node,renderer:edge,x,y};
   });
  }
  try{this.show(actor,'idle',0);this.active.set(id,actor);return actor;}catch(error){root.destroy();actor.edgeMaterial?.destroy();material.destroy();throw error;}
 }
 private createEnemy(enemy:EnemyActorSource){
  const appearance=enemyProfile(enemy)?.bossAppearance;
  if(!appearance&&enemy.bossId&&BOSS_NATIVE_MODELS[enemy.bossId]){
   this.nativeEnemies??=new Actors(this.scene,this.world,true,this.camera);
   return this.nativeEnemies.create(enemy.id,enemy.bossId,enemy.x,enemy.z);
  }
  return this.create(enemy.id,enemyConcept(enemy,appearance),enemy.x,enemy.z,appearance);
 }
 async build(game:GameSession,onProgress?:(completed:number,total:number)=>void){
  const s=game.state,requests:Promise<unknown>[]=this.omitPlayer?[]:[this.create('player','raphael',s.player.x,s.player.z)];
  const scheduled=new Set<string>(['player']);
  for(const object of this.world.area.objects){if(!object.actor)continue;const id=object.actor.toLowerCase();if(scheduled.has(id))continue;scheduled.add(id);requests.push(this.create(id,object.actorModel??id,object.staffPosition?.x??(object.x+(object.action==='meeting'?2.3:0)),object.staffPosition?.z??object.z).then(actor=>{if(actor)actor.root.active=npcVisible(id,s);return actor;}));}
  if(this.world.area.id==='U1-04')for(const[id,x,z]of[['mira',-3,3],['kael',3,3]]as const)if(!scheduled.has(id)){scheduled.add(id);requests.push(this.create(id,id,x,z));}
  for(const enemy of s.enemies)requests.push(this.createEnemy(enemy));
  for(const wave of campaignBattle(s.area)?.waves??[])for(const enemy of wave.enemies)requests.push(this.load(enemyConcept(enemy,enemyProfile(enemy)?.bossAppearance)).then(()=>undefined));
  if(['H08','U1-06'].includes(s.area))for(let i=0;i<3;i++)requests.push(this.create('campaign-sentry-'+i,'u1-1',s.player.x+(i-1)*2.3,s.player.z+5).then(actor=>{if(actor)actor.root.active=false;return actor;}));
  if(s.area==='H03')for(const [i,model] of WORKSHOP_WORKER_ART.entries())requests.push(this.create('campaign-worker-'+i,model,(i-1)*5,-16));
  let completed=0;await Promise.all(requests.map(request=>request.then(result=>{onProgress?.(++completed,requests.length);return result;})));
  for(const actor of this.active.values()){
   if(actor.id==='player'||actor.id.startsWith('campaign-')||s.enemies.some(enemy=>enemy.id===actor.id))continue;
   const locations=this.world.area.objects.filter(object=>object.actor?.toLowerCase()===actor.id||object.npcId===actor.id);
   const counter=locations.find(o=>o.staffPosition);
   if(counter?.staffPosition)actor.angle=Math.atan2(counter.x-counter.staffPosition.x,counter.z-counter.staffPosition.z);
   this.sceneNpcs.set(actor,{home:actor.angle,locations,near:false,nextSight:0});
  }
  // The loading/menu pause can precede the first gameplay update. Sample the
  // actual equipped item now rather than leaving a default sword on restores.
  this.update(game,0,false);
 }
 private direction(actor:FlatActor):number{
  const rotation=this.camera.node.worldRotation,previous=this.facingRotation;
  if(!previous||previous.x!==rotation.x||previous.y!==rotation.y||previous.z!==rotation.z||previous.w!==rotation.w){if(previous)previous.set(rotation);else this.facingRotation=rotation.clone();this.facingRevision++;}
  // Keep animation clocks/recoil at full rate. Only the identical camera/angle
  // calculation is reused, so authored frame and facing changes stay immediate.
  const gait=actor.state==='walk'||actor.state==='run';
  const distanceWalk=gait&&!!actor.asset.manifest.actions[actor.state]?.strideMetres;
  const npc=this.npcContacts.has(actor);
  const hysteresis=actor.bossAppearance?(distanceWalk?.14:actor.asset.manifest.steadyFrames?.04:.10):npc?.10:0;
  if(actor.direction>=0&&actor.facingAngle===actor.angle&&actor.facingRevision===this.facingRevision&&actor.facingHysteresis===hysteresis)return actor.direction;
  const angle=actor.angle,directions=actor.asset.manifest.directions;
  let targets=this.directionTargets.get(directions);if(!targets){targets=directions.map(name=>directionAngles[normalDirection(name)]??0);this.directionTargets.set(directions,targets);}
  const dx=Math.sin(angle),dz=Math.cos(angle),right=this.camera.node.right,up=this.camera.node.up;
  const screen=Math.atan2(dx*right.x+dz*right.z,dx*up.x+dz*up.z);
  let best=0,distance=Infinity;
  for(let index=0;index<targets.length;index++){const target=targets[index],d=Math.abs(Math.atan2(Math.sin(screen-target),Math.cos(screen-target)));if(d<distance){best=index;distance=d;}}
  if(hysteresis&&actor.direction>=0){
   const difference=screen-targets[actor.direction];
   // Avoid alternating two full-body silhouettes at a walking sector boundary.
   if(Math.abs(Math.atan2(Math.sin(difference),Math.cos(difference)))<=distance+hysteresis)best=actor.direction;
  }
  actor.facingAngle=angle;actor.facingRevision=this.facingRevision;actor.facingHysteresis=hysteresis;
  return best;
 }
 private placeLivingShadow(actor:FlatActor){
  const {x,y,z}=actor.root.position;
  const ground=actor.ground??(actor.ground={x,z,plane:new Vec4()});
  const plane=ground.plane;
  if(plane.y===0||Math.abs(x-ground.x)+Math.abs(z-ground.z)>.65){
   const r=.42;
   plane.x=(this.world.height({x:x-r,z})-this.world.height({x:x+r,z}))/(2*r);
   plane.z=(this.world.height({x,z:z-r})-this.world.height({x,z:z+r}))/(2*r);
   plane.y=1;ground.x=x;ground.z=z;
  }else if(Math.abs(plane.x*x+y+plane.z*z+plane.w)<.012)return;
  plane.w=-(plane.x*x+y+plane.z*z);
  actor.material.setProperty('groundPlane',plane);
 }
 private advancePose(actor:FlatActor,state:string,dt:number,progress:number|undefined,restart:boolean,requested:string){
  if(actor.state!==state||actor.requestedAction!==requested||restart){
   // Drawing or stowing a weapon must not restart an otherwise continuous stride.
   if(actor.state!==state||restart||!['walk','run'].includes(state))actor.clock=0;
   else actor.clock+=dt;
   actor.state=state;actor.requestedAction=requested;
  }else actor.clock+=dt;
  actor.progress=progress;
 }
 private show(actor:FlatActor,state:string,dt:number,progress?:number,restart=false,requested=state){
  this.advancePose(actor,state,dt,progress,restart,requested);
  this.paintPose(actor,dt);
 }
 private paintPose(actor:FlatActor,dt:number){
  const {state,requestedAction:requested,progress}=actor;
  if(this.deferredActors.delete(actor))actor.model.active=true;
  if(actor.asset.relief&&state!=='death')this.placeLivingShadow(actor);
  const[name,action]=this.action(actor,requested),count=action.frameIndices?.length??action.frames??1;
  const loop=action.loop??['idle','walk','run'].includes(state);
  let ordinal=loop?Math.floor(actor.clock*(action.fps??8))%count:Math.min(count-1,Math.floor(actor.clock*(action.fps??8)));
  if(progress!==undefined){
   const p=clamp(progress),starts=action.phaseStarts;
   if(starts){ordinal=0;for(let i=1;i<starts.length&&starts[i]<=p;i++)ordinal=i;}
   else ordinal=Math.min(count-1,Math.floor(p*count));
   // 每张图集自己的阶段索引决定拉弓、释放与收势；玩家蓄力进度止于.74。
  }
  const direction=this.direction(actor);
  if(state!=='death'||requested==='death')faceCamera(actor.model,this.camera);
  const poses=this.poseBlends.get(actor);
  if(poses){
   const first=this.frame(actor.asset,action,direction,ordinal,false);
   const nextOrdinal=ordinal+1<count?ordinal+1:loop?0:ordinal;
   const next=this.frame(actor.asset,action,direction,nextOrdinal,false);
   const starts=action.phaseStarts;
   const lower=starts?.[ordinal]??ordinal/count,upper=starts?.[ordinal+1]??(ordinal+1)/count;
   const fraction=progress===undefined?(actor.clock*(action.fps??8))%1:clamp((progress-lower)/Math.max(.001,upper-lower));
   const start=actor.bossAppearance?.flatTransitions?.start;
   const locomotion=!this.reducedMotion&&(name==='walk'||name===start||name==='idle');
   const startsWalk=name==='walk'&&actor.sampledAction===start;
   poses.present(name,direction,first,next,this.reducedMotion?0:fraction,this.reducedMotion?.1:dt,locomotion,startsWalk);
   actor.sampledAction=name;actor.direction=direction;actor.frame=first.index;actor.ordinal=ordinal;actor.progress=progress;
   return;
  }
  // Preserve the full animation clock and phase. Atlas geometry only changes
  // on an authored frame/direction change; recoil/flash still update below.
  if(actor.id!=='player'&&actor.frame>=0&&actor.sampledAction===name&&actor.direction===direction&&actor.ordinal===ordinal){actor.progress=progress;return;}
  const sample=this.frame(actor.asset,action,direction,ordinal,false);actor.sampledAction=name;
  const manifest=actor.asset.manifest,layout=directionalAtlas(manifest,action,direction)??action;
  const upp=(layout.worldUnitsPerPixel??manifest.camera?.worldUnitsPerPixel??.008)*sample.scaleFactor;
  // primitives.quad is one metre at unit scale; SpriteFrame's UI pixelsToUnit
  // is intentionally not part of this geometry's size conversion.
  const {width,height}=sample.frame.originalSize;
  let depth=.035;
  if(manifest.camera?.projectedFootprint){
   // A broad painted footprint extends below its centre on screen. Move only
   // along the camera depth axis so front paws clear the terrain depth buffer.
   const bottom=(layout.alphaBounds??manifest.alphaBounds)?.[sample.index]?.[3];
   if(bottom!==undefined){
    const projectedDrop=Math.max(0,bottom+2-sample.origin[1])*upp;
    const {up,forward}=this.camera.node;
    depth+=projectedDrop*Math.abs(up.y)/Math.max(.24,Math.abs(forward.y));
   }
  }
  scale(actor.sprite,width*upp,height*upp,1);
  position(actor.sprite,(width/2-sample.origin[0])*upp,(sample.origin[1]-height/2)*upp,depth);
  // Every body frame is the same quad. Move its atlas rectangle through the
  // existing unlit UV uniform, retaining native SubModels and uniform buffers.
  if(actor.quadFrame!==sample.frame){
   const uv=sample.frame.uv,tiling=actor.quadTiling??(actor.quadTiling=new Vec4());
   tiling.set(uv[2]-uv[0],uv[5]-uv[1],uv[0],uv[1]);
   actor.material.setProperty('tilingOffset',sample.packed?.tiling??tiling);
   actor.edgeMaterial?.setProperty('tilingOffset',tiling);
   if(sample.packed)actor.material.setProperty('artBounds',sample.packed.bounds);
   if(actor.asset.relief&&actor.quadRelief!==sample.reliefRegion){
    actor.material.setProperty('reliefRegion',sample.reliefRegion??NO_SURFACE);
    actor.quadRelief=sample.reliefRegion;
   }
   actor.quadFrame=sample.frame;
  }
  if(actor.material.getProperty('mainTexture')!==sample.texture)actor.material.setProperty('mainTexture',sample.texture);
  this.showEquipment(actor,action,direction,ordinal);
  if(actor.edges){
   if(actor.edgeMaterial!.getProperty('mainTexture')!==sample.texture)actor.edgeMaterial!.setProperty('mainTexture',sample.texture);
   for(const edge of actor.edges){scale(edge.node,actor.sprite.scale.x,actor.sprite.scale.y,1);position(edge.node,actor.sprite.position.x+edge.x,actor.sprite.position.y+edge.y,.03);if(edge.renderer.mesh!==this.quad)edge.renderer.mesh=this.quad;}
  }
  actor.direction=direction;actor.frame=sample.index;actor.ordinal=ordinal;actor.progress=progress;
 }
 /** The sprite bounds include the ground anchor and every authored head height.
  * Test the four screen edges with extra room for clamped HUD captions. */
 enemyHeadOutsideView(id:string,edgeMargin:number):boolean {
  if(!this.deferredActors.size)return false;
  const actor=this.active.get(id);
  if(!actor||!this.deferredActors.has(actor)||!actor.root.activeInHierarchy)return false;
  const position=actor.root.worldPosition,radius=actor.asset.presentationRadius+edgeMargin;
  const planes=this.camera.camera.frustum.planes;
  for(let i=0;i<4;i++){
   const {n,d}=planes[i];
   if(Vec3.dot(n,position)-d < -radius)return true;
  }
  return false;
 }
 private outsidePresentation(actor:FlatActor,frustum:geometry.Frustum):boolean {
  const radius=actor.asset.presentationRadius;
  if(!radius)return false;
  const {x,y,z}=actor.root.worldPosition;
  geometry.AABB.set(this.presentationBounds,x,y,z,radius,radius,radius);
  return !geometry.intersect.aabbFrustum(this.presentationBounds,frustum);
 }
 update(game:GameSession,dt:number,moving:boolean,paused=false,moveAmount=1,conversation?:NpcConversation,story?:CinematicPose){
  if(this.disposed)return;
  if(this.nativeEnemies){this.nativeEnemies.reducedMotion=this.reducedMotion;this.nativeEnemies.update(game,dt,false,paused);}
  const enemies=game.state.enemies;
  if(this.frameEnemies.size!==enemies.length||enemies.some(enemy=>this.frameEnemies.get(enemy.id)!==enemy)){
   this.frameEnemies.clear();
   for(const enemy of enemies)this.frameEnemies.set(enemy.id,enemy);
  }
  this.afterimages.update(game.state.time,this.camera,this.frameEnemies,this.reducedMotion);
  const retiredBosses=peacefulBossRetirements(game.state);for(const actor of this.active.values()){if(this.cinematicOriginals.has(actor))continue;if(chapterTwoEnemyRetired(game.state,actor.id)||retiredBosses?.has(actor.id))actor.root.active=false;else if(actor.id.includes('-npc-'))actor.root.active=npcVisible(actor.id,game.state);}
  const view=this.camera.projection===Camera.ProjectionType.ORTHO&&(enemies.length||this.deferredActors.size)?this.camera.camera:undefined;
  view?.update();
  const frustum=view?.frustum;
  if(paused){this.updateNpcs(game,dt,true,conversation);this.impacts.clear();for(const actor of this.active.values())if(actor.id!=='player'&&!(this.frameEnemies.get(actor.id)?.hp<=0)){
   if(this.deferredActors.has(actor)){if(frustum&&this.outsidePresentation(actor,frustum))continue;this.paintPose(actor,0);}
   const enemy=this.frameEnemies.get(actor.id),boss=enemy&&enemyProfile(enemy)?.bossEncounter,size=boss?.scale??1;
   const [r,g,b]=boss?.tone??NEUTRAL_TONE;
   scale(actor.model,size,size,1);if(actor.sprite.eulerAngles.z!==0)actor.sprite.setRotationFromEuler(0,0,0);setActorTint(actor,r,g,b,1);
  }
   // Preserve sampled ordinals/progress as well as clocks. Re-sampling from
   // FPS here would jump a manually held bow pose backwards while paused.
   const player=this.active.get('player'),equipped=game.state.equipment.weapon;
   if(player&&story){
    const p=game.state.player,to=story.target;
    if(to&&Math.hypot(to.x-p.x,to.z-p.z)>.12)player.angle=npcTurn(player.angle,Math.atan2(to.x-p.x,to.z-p.z),story.dt,this.reducedMotion);
    this.show(player,'idle',story.dt,undefined,false,this.playerAction(player,'idle',weaponFamily(equipped),equipped));
    player.actionId=undefined;player.motion=undefined;
   }else if(player&&player.renderedWeaponId!==equipped){
    // Equipment menus freeze time, but their changed item must appear now.
    // Begin a complete idle pose for the new item, never an old bow phase.
    const weapon=weaponFamily(equipped);
    player.renderedWeaponId=equipped;
    this.show(player,'idle',0,undefined,true,this.playerAction(player,'idle',weapon,equipped));
    player.renderedWeaponId=equipped;player.actionId=undefined;
   }
   for(const actor of this.active.values())if(!this.deferredActors.has(actor)&&!(this.frameEnemies.get(actor.id)?.hp<=0))faceCamera(actor.model,this.camera);
   return;
  }
  const p=game.state.player,action=game.state.action,player=this.active.get('player');
  if(player){
   this.updateCombatReady(game);
   const dx=p.x-player.root.position.x,dz=p.z-player.root.position.z,speed=Math.hypot(dx,dz)/Math.max(.001,dt);player.speed=speed;
   // A moving draw keeps its aim just like the native hero and the released
   // arrow. The stride must not turn the upper body toward a retreat step.
   player.angle=action?action.angle:moving&&speed>.08?Math.atan2(dx,dz):p.angle;
   position(player.root,p.x,this.world.playerHeight(p),p.z);
   const weapon=weaponFamily(game.state.equipment.weapon);
   const hurtProgress=playerHurtProgress(p.hurtTime),flinch=p.hp>0&&hurtProgress!==undefined;
   // Input selects the gait; actual displacement only determines whether the
   // feet should move. Capsule contacts/slopes must not turn a full run into a walk.
   const gait=moving?moveAmount>.7?'run':'walk':speed>2.5?'run':'walk';
   let state=p.hp<=0?'death':flinch?'hit':speed>.08?gait:'idle';
   if(p.hp>0&&action&&!flinch)state=playerActionPose(action,weapon);
   const equipped=game.state.equipment.weapon;
   let variant=this.playerAction(player,state,weapon,equipped),progress:number|undefined;
   player.motion=undefined;
   if(flinch)progress=hurtProgress;
   if(action&&state!=='hit'&&state!=='death'){
    const[,clip]=this.action(player,variant),cast=game.state.combat.casts.find(c=>c.id===action.id);
    player.motion=samplePlayerAction(action,state,clip,cast,game.state.equipment.hands==='A10'?.72:.8);
    if(player.motion.rushRun){
     state='run';variant=this.playerAction(player,state,weapon,equipped);
     progress=cast?.rush?Math.min(.999,cast.rush.elapsed/cast.rush.duration/.72):0;
    }else if(player.motion.settle){
     state=speed>.08?gait:'idle';variant=this.movementAction(player,state,weapon,equipped);
    }else progress=player.motion.progress;
   }

   player.renderedWeaponId=equipped;
   const cadence=state==='walk'?Math.max(.4,moveAmount*1.5):state==='run'?Math.max(.55,Math.min(1.3,speed/3.6)):1;
   this.show(player,state,dt*cadence,progress,!!action&&player.actionId!==action.id,variant);player.actionId=action?.id;
  }
  for(const enemy of game.state.enemies){
   if(this.nativeEnemies?.hasNativeBoss(enemy.id))continue;
   const actor=this.active.get(enemy.id);if(!actor){if(!this.arriving.has(enemy.id)&&!this.arrivalFailure.has(enemy.id)){this.arriving.add(enemy.id);void this.createEnemy(enemy).catch(error=>{this.arrivalFailure.add(enemy.id);console.error('[Campaign] Reinforcement could not load',error);}).finally(()=>this.arriving.delete(enemy.id));}continue;}
   const previous=actor.root.position,dx=enemy.x-previous.x,dz=enemy.z-previous.z,travelDistance=Math.hypot(dx,dz);
   if(enemy.bossId&&!this.reducedMotion&&travelDistance>.001)this.afterimages.sample(actor,enemy,this.quad,game.state.time,dx,dz);
   actor.speed=travelDistance/Math.max(.001,dt);
   if(dx||dz)position(actor.root,enemy.x,this.world.height(enemy),enemy.z);
   const profile=enemyProfile(enemy),boss=profile?.bossEncounter,attack=profile?.attacks[enemy.combat?.moveId??''];
   if(enemy.hp<=0){
    if(this.deferredActors.delete(actor))actor.model.active=true;
    this.presentCorpse(actor,enemy,game,dt,boss?.scale??1,boss?.tone??NEUTRAL_TONE);
    continue;
   }
   if(actor.phase==='dead'){this.settledInVictory.delete(actor);this.corpses.hide(actor.root);position(actor.model,0,0,0);faceCamera(actor.model,this.camera);}
   const grip=profile?.bossThrownWeapons?enemyWeaponGrip(enemy,game.state.projectiles):undefined;
   const attackPhase=enemy.phase==='windup'||enemy.phase==='active'||enemy.phase==='recovery';
   const motion=profile&&attackPhase?sampleBossAction(enemy,profile):undefined;
   actor.bossMotion=motion;
   const attacking=boss?!!motion:attackPhase,genericPose=attack?.pose;
   const stepPose=genericPose&&`${genericPose}_step${enemy.combat?.stepIndex??0}`,pose=stepPose&&actor.asset.manifest.actions[stepPose]?stepPose:genericPose;
   // Keep the completed move's pose during recovery after core clears moveId.
   if(pose)actor.enemyPose=pose;else if(!attacking)actor.enemyPose=undefined;
   // The shared stone base glides as a formation; it has no walking frames.
   const gliding=actor.bossAppearance?actor.bossAppearance.flatGlide:actor.modelId==='elite-06';
   const actions=actor.asset.manifest.actions;
   // The first recovery sample still includes the last charge displacement.
   // Show the brake before any subsequent pursuit stride.
   const braking=actor.phase!=='recovery'&&motion?.step.selfMove?.mode==='charge';
   const recoveryWalk=motion?.beat==='recover'&&!braking&&actor.speed>.12&&!gliding&&!!actions.walk;
   const movingBetweenMoves=enemy.phase==='approach'||!!boss&&enemy.phase==='idle';
   const hurtUntil=this.hurtUntil.get(enemy.id);
   const hurtAge=hurtUntil===undefined?Infinity:Math.max(0,.16+game.state.time-hurtUntil);
   // During a boss beat the hit tint can react without replacing its authored pose.
   const committed=!!motion||enemy.phase==='active'||enemy.phase==='windup'&&enemy.combat?.locked;
   const steadyFrames=actor.asset.manifest.steadyFrames||!!actor.asset.poseEffect;
   const hurtFrame=steadyFrames&&!!actions.hit&&hurtAge<.14&&!committed;
   const reaction=game.enemyHitReaction(enemy.id),state=enemy.phase==='stagger'||hurtFrame||reaction?.flinch&&!attacking?'hit':
    motion?recoveryWalk?'walk':bossActionPose(motion,pose=>!!(actions[pose]||actions[actor.bossAppearance?.flatPoseAliases?.[pose]??'']),gliding):
    attacking?(pose??actor.enemyPose??(enemy.kind==='archer'?'attack_bow':'attack_sword')):movingBetweenMoves&&actor.speed>.08&&!gliding?'walk':'idle';
   if(actor.phase!==enemy.phase){actor.phase=enemy.phase;actor.phaseDuration=Math.max(.001,enemy.phaseTime);}
   const authored=actor.bossAppearance?.flatTransitions;
   let transition:ReturnType<typeof flatBossTransition>;
   let walkDistance:number|undefined;
   actor.angle=enemy.angle;
   if(authored||actor.bossAppearance&&actor.asset.manifest.steadyFrames){
    const holdRecoveryFacing=enemy.phase==='recovery'&&motion&&this.action(actor,state)[1].bossHoldFacingOnRecovery;
    const locked=enemy.phase==='active'||enemy.phase==='windup'&&enemy.combat?.locked||
     enemy.phase==='recovery'&&(motion?.step.bossSweptContact||motion?.step.guard||holdRecoveryFacing);
    const story=usesMainStoryCombat(profile);
    const tracking=enemy.hp>0&&!enemy.bossReturning&&!locked;
    const px=game.state.player.x-enemy.x,pz=game.state.player.z-enemy.z;
    const prior=this.bossTransitions.get(actor);
    const walking=state==='walk'||state==='run';
    // Directional gait follows the path around corners. Authored attacks keep their committed facing.
    const faceTarget=actor.bossAppearance?.flatFaceTarget&&tracking;
    const followingPath=!faceTarget&&!locked&&walking&&!!actions[state]?.strideMetres&&actor.speed>.12;
    // Aim offsets and movement leads already belong to the attack. Showing
    // the player's feet instead would turn the silhouette at the lock frame.
    const aiming=!faceTarget&&enemy.phase==='windup'&&!!actor.bossAppearance?.flatMotion;
    const facing=motion?.beat==='handoff'&&prior?prior.facing:story?enemy.angle:aiming?enemy.targetAngle:followingPath?Math.atan2(dx,dz):tracking?(Math.hypot(px,pz)>.18?Math.atan2(px,pz):prior?.facing??enemy.angle):
     holdRecoveryFacing?enemy.targetAngle:enemy.angle;
    const previous=prior??{facing,walkDistance:0,lastWalkAt:-Infinity};
    const turn=Math.atan2(Math.sin(facing-previous.facing),Math.cos(facing-previous.facing));
    const turnSpeed=Math.min(16,Math.max(6,Math.abs(turn)*16));
    previous.facing=faceTarget||story||locked||dt<=0?facing:previous.facing+Math.sign(turn)*Math.min(Math.abs(turn),dt*turnSpeed);
    const continuousStride=!!actions.walk?.strideMetres&&!authored?.start;
    if(walking){
     if(continuousStride&&game.state.time-previous.lastWalkAt>.22)previous.walkDistance=0;
     // Backpedal through the gait without turning the bow away from the target.
     const stride=actions.walk?.strideMetres;
     if(faceTarget&&stride&&dx*px+dz*pz<0)previous.walkDistance=(previous.walkDistance+stride-travelDistance%stride)%stride;
     else previous.walkDistance+=travelDistance;
     previous.lastWalkAt=game.state.time;
     walkDistance=previous.walkDistance;
    }else if(!continuousStride)previous.walkDistance=0;
    this.bossTransitions.set(actor,previous);actor.angle=previous.facing;
    const step=attack?.steps[enemy.combat?.stepIndex??0];
    if(authored&&state!=='hit')transition=flatBossTransition(authored,enemy,motion,step,walking,previous.walkDistance);
   }
   const outbound=!!actions.idle_outbound&&game.state.projectiles.some(q=>q.enemyId===enemy.id&&q.owner==='enemy');
   const weaponVariant=grip?state+'_'+grip:undefined;
   const armorVariant=grip&&enemy.combat?.bossRage?state+'_open_'+grip:undefined;
   const variant=armorVariant&&actions[armorVariant]?armorVariant:weaponVariant&&actions[weaponVariant]?weaponVariant:
    !motion&&outbound?'idle_outbound':transition?.clip??(enemy.kind==='archer'&&(state==='idle'||state==='walk')&&actions[state+'_bow']?state+'_bow':state);
   // Idle and ordinary locomotion use the animation clock in show(). Keep
   // phase sampling for attacks, authored transitions and steady hit poses.
   const walking=!!actor.bossAppearance&&(state==='walk'||state==='run');
   const steadyHit=state==='hit'&&steadyFrames;
   let progress=transition?.progress;
   if(motion||attacking||walking||steadyHit){
    const [sampled,clip]=this.action(actor,variant);
    const count=clip.frameIndices?.length??clip.frames??1;
    const activeStart=clip.phaseStarts?.[Math.max(0,count-2)]??(sampled==='attack_bow'?.75:.28),recoveryStart=clip.phaseStarts?.[count-1]??(sampled==='attack_bow'?.875:.6);
    const fraction=clamp(1-enemy.phaseTime/(actor.phaseDuration??1));
    const anchors=clip.bossPhaseAnchors;
    const castElapsed=enemy.combat?.stepElapsed??0;
    const castFraction=clamp(castElapsed/Math.max(.001,castElapsed+enemy.phaseTime));
    const entry=motion&&motion.stepIndex>0&&clip.bossContinuationFrame!==undefined?clip.phaseStarts![clip.bossContinuationFrame]:0;
    const windupProgress=motion?.beat==='travel'?castFraction:motion?.progress??0;
    const authoredProgress=anchors&&motion?(motion.beat==='handoff'?anchors[1]:
     enemy.phase==='windup'?Math.min(anchors[0]-.000001,entry+(anchors[0]-entry)*windupProgress):
     enemy.phase==='active'?anchors[0]+motion.strike*(anchors[1]-anchors[0]):anchors[1]+motion.progress*(1-anchors[1])):undefined;
    let guardProgress:number|undefined;
    if(motion?.step.guard&&clip.phaseStarts){
     const age=enemyGuardContactAge(enemy,game.state.time);
     if(age!==undefined&&age<GUARD_BRACE_SECONDS)guardProgress=clip.phaseStarts[age<GUARD_CONTACT_SECONDS?4:5];
     else if(enemy.phase==='active')guardProgress=clip.phaseStarts[age===undefined?3:6];
    }
    // A reused bow clip keeps its own draw and release timing.
    const strideMetres=clip.strideMetres??1.25;
    const stride=walking?(walkDistance===undefined?(this.bossStrides.get(actor)??0)+travelDistance/strideMetres:
     Math.max(0,walkDistance-(authored?.start?BOSS_GUARD_STEP_METRES:0))/strideMetres)%1:undefined;
    if(stride!==undefined&&walkDistance===undefined)this.bossStrides.set(actor,stride);
    const hurtProgress=steadyHit?hurtFrame?clamp(hurtAge/.14):Math.min(.45,fraction):undefined;
    progress=hurtProgress??guardProgress??authoredProgress??progress??stride??(motion?bossActionFraction(motion,clip.phaseStarts?.[Math.max(0,count-3)]??.12,activeStart,recoveryStart,
     sampled==='walk'||sampled==='run'):
     attacking?(enemy.phase==='windup'?fraction*Math.max(0,activeStart-.000001):enemy.phase==='active'?activeStart+fraction*Math.max(0,recoveryStart-activeStart-.000001):recoveryStart+fraction*(1-recoveryStart)):undefined);
   }
   const nominal=state==='walk'?actor.asset.manifest.actions[variant]?.nominalSpeedMetresPerSecond:undefined;
   const impact=this.impacts.get(enemy.id),age=impact?game.state.time-impact.start:Infinity,hold=!steadyFrames&&!this.reducedMotion&&!attacking&&age<(impact?.style.hold??0);
   const poseDelta=nominal&&!steadyFrames?dt*Math.max(.1,Math.min(2,actor.speed/nominal)):dt;
   if(age>.3)this.impacts.delete(enemy.id);
   actor.root.active=true;
   if((this.hurtUntil.get(enemy.id)??Infinity)<=game.state.time){this.hurtUntil.delete(enemy.id);this.electricHurt.delete(enemy.id);}
   if((this.defeatedUntil.get(enemy.id)??Infinity)<=game.state.time)this.defeatedUntil.delete(enemy.id);
   if(frustum&&!boss&&!actor.bossAppearance&&!enemy.bossId&&this.outsidePresentation(actor,frustum)){
    if(!hold)this.advancePose(actor,state,poseDelta,progress,false,variant);
    if(!this.deferredActors.has(actor)){this.deferredActors.add(actor);actor.model.active=false;}
    continue;
   }
   if(!hold)this.show(actor,state,poseDelta,progress,false,variant);
   else if(this.deferredActors.has(actor))this.paintPose(actor,0);
   const size=boss?.scale??1;
   const animatedFeet=this.poseBlends.get(actor);
   if(animatedFeet){
    if(walkDistance!==undefined&&!this.reducedMotion&&travelDistance>.001){
     const {right,up}=this.camera.node,{x:width,y:height}=actor.sprite.scale;
     animatedFeet.step(walkDistance,(dx*right.x+dz*right.z)/(travelDistance*width*size),
      (dx*up.x+dz*up.z)/(travelDistance*height*size),up.y/(height*size),dt);
    }else animatedFeet.step(undefined,0,0,0,this.reducedMotion?0:dt);
   }
   const movement=actor.bossAppearance?.flatMotion;
   let rig=this.bossMeshes.get(actor.id);
   if(movement&&motion&&!rig&&!this.reducedMotion){rig=new BossFlatMotion(!!actor.asset.manifest.perFrameBoots);this.bossMeshes.set(actor.id,rig);}
   if(rig&&movement&&!this.reducedMotion){
    const right=this.camera.node.right;
    const facing=Math.sin(actor.angle)*right.x+Math.cos(actor.angle)*right.z;
    const travel=travelDistance>.001?(dx*right.x+dz*right.z)/travelDistance:facing;
    const {position:at,scale:frameScale}=actor.sprite;
    const across=Math.cos(actor.angle)*right.x-Math.sin(actor.angle)*right.z;
    const soles=actor.asset.manifest.perFrameBoots?.[actor.frame],rect=actor.quadFrame?.originalSize;
    const boots=soles&&rect?{anchors:soles,direction:actor.direction,width:rect.width,height:rect.height}:undefined;
    rig.render(actor.renderer,movement,motion&&state!=='hit'?motion:undefined,facing,across,travel,
     -at.x/frameScale.x,clamp(.5-at.y/frameScale.y)-.5,dt,boots);
   }else if(actor.renderer.mesh!==this.quad)actor.renderer.mesh=this.quad;
   const airborne=actor.bossAppearance?.flatAirborne??movement?.lift;
   const move=motion?.step.selfMove;
   const inFlight=airborne&&!this.reducedMotion&&move?.mode==='charge'&&enemy.phase==='active';
   const flightProgress=inFlight?motion.strike/(actor.bossAppearance?.flatLandingAt??1):0;
   const liftScale=inFlight&&move.stopShortOfTarget!==undefined&&move.distance>0&&enemy.combat?
    enemyChargeDistance(move,enemy.combat,enemy.targetAngle)/move.distance:1;
   position(actor.model,0,inFlight&&flightProgress<1?airborne*liftScale*Math.sin(clamp(flightProgress)*Math.PI):0,0);
   const lean=this.reducedMotion||profile?.movement.stationary||profile?.solidBody?0:falconLean(impact,age,enemy);
   const pulse=steadyFrames||lean?0:
    impact&&age<.22?Math.sin(Math.min(1,age/.22)*Math.PI):0;
   const kind=impact?.style.kind,heavyContact=kind==='heavy'||kind==='critical'||kind==='kill';
   const strength=(this.reducedMotion?0:reaction?.resisted?(heavyContact?.65:.4):1)*(impact?.style.recoil??0)/.2;
   // The model origin is at the feet. Rolling the cropped sprite instead
   // would slide its feet, particularly on frames with an extended arm.
   let dip=0;
   if(lean){
    const right=this.camera.node.right;
    const facing=Math.sin(actor.angle)*right.x+Math.cos(actor.angle)*right.z;
    const tilt=lean*facing*Math.PI/180;
    dip=lean*.006*(1-facing*facing);
    actor.model.setWorldRotation(Quat.rotateZ(this.hitRotation,this.camera.node.worldRotation,tilt));
   }
   scale(actor.model,size*(1+pulse*.09*strength),size*(1-pulse*.12*strength-dip),1);
   let roll=0;
   if(pulse&&strength){
    const angle=impact?.angle??reaction?.angle??0,right=this.camera.node.right;
    const side=Math.sign(Math.sin(angle)*right.x+Math.cos(angle)*right.z)||1;
    roll=-side*pulse*(kind==='armor'?3:10)*strength;
   }
   if(Math.abs(actor.sprite.eulerAngles.z-roll)>.000001)actor.sprite.setRotationFromEuler(0,0,roll);
   const [r,g,b]=boss?.tone??NEUTRAL_TONE;
   if(enemy.bossId&&!this.reducedMotion&&hurtAge<.052&&kind!=='burn'){
    const flash=(heavyContact?1.25:.58)*(1-hurtAge/.052);
    setActorTint(actor,r+flash,g+flash,b+flash,1);
   }else if(!steadyFrames&&!this.reducedMotion&&kind!=='burn'&&age>=0&&age<(heavyContact?.08:.055)){
    const tint=F.color(impact?.style.role??'damage.physical');
    setActorTint(actor,tint.r/255*1.9,tint.g/255*1.9,tint.b/255*1.9,1);
   }else setActorTint(actor,r,g,b,1);
  }
  this.updateNpcs(game,dt,false);
  for(const actor of this.active.values())if(actor.phase==='dead'&&!this.frameEnemies.has(actor.id)){actor.root.active=false;this.corpses.hide(actor.root);}
  if(game.state.area==='H03')for(let i=0;i<3;i++){const actor=this.active.get('campaign-worker-'+i);if(!actor)continue;const key=i<2?`campaign:wave-time:workshop-defense:${i}`:'campaign:battle-time:workshop-defense',start=game.state.receipts[key],progress=typeof start==='number'?Math.min(1,Math.max(0,(game.state.time-start)/7)):game.state.flags['campaign:battle:workshop-defense:complete']?1:0;const x=(i-1)*(5+progress*3),z=-16-progress*11;position(actor.root,x,this.world.height({x,z}),z);actor.angle=Math.PI;this.presentNpc(actor,dt,progress>0&&progress<1?'walk':'idle');}
  // Every point on a camera-facing image has the holder's ground depth plus
  // the same small bias. Keep the shared transparent priority at zero so the
  // native back-to-front queue also sorts correctly against other flat props
  // and effects, rather than forcing all characters above those renderers.
 }
 private updateNpcs(game:GameSession,dt:number,paused:boolean,conversation?:NpcConversation){
  const player=game.state.player;
  for(const [actor,station] of this.sceneNpcs){
   if(!actor.root.active||this.cinematicOriginals.has(actor))continue;
   const engaged=conversation?.actorId===actor.id;
   if(paused&&!engaged)continue;
   if(!paused&&actor.id.startsWith('field-npc-')){
    const target=station.locations.find(o=>game.interactionVisible(o))??station.locations[0];
    if(target)position(actor.root,target.x,this.world.height(target),target.z);
   }
   const at=actor.root.position,dx=player.x-at.x,dz=player.z-at.z,distance=Math.hypot(dx,dz);
   if(!paused){
    if(distance>(station.near?3.25:2.75)){station.near=false;station.nextSight=0;}
    else if(game.state.time>=station.nextSight){
     station.nextSight=game.state.time+.18;
     const point={x:at.x,z:at.z,actor:actor.id};
     station.near=Math.abs(at.y-this.world.height(player))<1.2&&this.world.visible(player,point);
    }
   }
   const facing=(station.near||engaged)&&distance>.12?Math.atan2(dx,dz):station.home;
   actor.angle=npcTurn(actor.angle,facing,dt,this.reducedMotion);
   this.presentNpc(actor,dt,engaged&&conversation?.talking?'talk':'idle');
  }
 }
 private presentNpc(actor:FlatActor,dt:number,state:'idle'|'walk'|'talk'='idle'){
  const contact=this.npcContacts.get(actor);
  const placed=this.corpses.stand(actor.root,contact);
  if(!contact)this.npcContacts.set(actor,placed);
  // Painted NPCs keep their authored proportions and foot anchors during dialogue.
  const previous=actor.quadFrame;
  this.show(actor,state==='talk'&&!actor.asset.manifest.actions.talk?'idle':state,dt);
  if(actor.quadFrame!==previous&&this.closeups.size)this.syncCloseup(actor);
 }
 private presentCorpse(actor:FlatActor,enemy:GameSession['state']['enemies'][number],game:GameSession,dt:number,size:number,tone:readonly [number,number,number],victory=false){
  const alpha=victory?1:game.corpseOpacity(enemy);
  actor.root.active=alpha>0;
  if(actor.phase!=='dead'){
   if(actor.ground){actor.ground.plane.y=0;actor.material.setProperty('groundPlane',NO_SURFACE);}
   actor.phase='dead';actor.bossMotion=undefined;this.bossTransitions.delete(actor);
   this.impacts.delete(enemy.id);this.hurtUntil.delete(enemy.id);this.electricHurt.delete(enemy.id);this.defeatedUntil.delete(enemy.id);
  }
  if(alpha<=0){this.corpses.hide(actor.root);return;}
  const manifest=actor.asset.manifest,actions=manifest.actions,death=actions.death;
  const age=Math.max(0,game.state.time-(enemy.diedAt??game.state.time));
  if(manifest.fallen){
   const style=manifest.fallen,texture=actor.asset.textures.get(imageName(style.image))!;
   if(victory)this.settledInVictory.add(actor);
   const progress=this.settledInVictory.has(actor)||this.reducedMotion?1:clamp(age/style.duration);
   const opacity=this.corpses.showPainted(actor.root,actor.model,this.quad,texture,style,size,enemy.angle,progress,alpha,tone);
   setActorTint(actor,tone[0],tone[1],tone[2],opacity);
   return;
  }
  const duration=death?(death.frameIndices?.length??death.frames??1)/(death.fps??8):.50;
  const progress=this.reducedMotion?1:clamp(age/duration);
  const requested=death?'death':actions.idle_outbound?'idle_outbound':'idle';
  actor.angle=enemy.angle;
  this.show(actor,'death',dt,death?progress:0,false,requested);
  this.poseBlends.get(actor)?.step(undefined,0,0,0,this.reducedMotion?0:dt);
  if(actor.renderer.mesh!==this.quad)actor.renderer.mesh=this.quad;
  if(actor.sprite.eulerAngles.z!==0)actor.sprite.setRotationFromEuler(0,0,0);
  const lowBody=actor.bossAppearance?!!actor.bossAppearance.flatLowBody:MONSTER_CONCEPTS.has(actor.modelId)||actor.modelId==='mine-crawler'||actor.modelId==='u1-2';
  // On the two-pose wildlife sheets the second drawing takes the weight.
  const contact=death&&lowBody?clamp((progress-.50)/.50):0;
  const recoil=Math.sin(Math.PI*contact)*(1-contact);
  const collapse=!death&&lowBody?1-.32*progress*progress:1-.12*recoil;
  scale(actor.model,size*(1+.045*recoil),size*collapse,1);
  const [,action]=this.action(actor,requested);
  const layout=directionalAtlas(manifest,action,actor.direction)??action;
  const sample=this.frame(actor.asset,action,actor.direction,actor.ordinal,false);
  let bounds=this.corpseBounds.get(sample);
  if(!bounds){
   const {width,height}=sample.frame.originalSize,[x,y]=sample.origin;
   const unit=(layout.worldUnitsPerPixel??manifest.camera?.worldUnitsPerPixel??.008)*sample.scaleFactor;
   const [left,top,right,bottom]=(layout.alphaBounds??manifest.alphaBounds)?.[sample.index]??[width*.19,height*.18,width*.81,Math.min(height,y+4)];
   bounds={left:(left-x)*unit,right:(right-x)*unit,bottom:(y-bottom)*unit,top:(y-top)*unit};
   this.corpseBounds.set(sample,bounds);
  }
  this.corpses.show(actor.root,actor.model,bounds,actor.sprite.position.z,enemy.angle,progress,alpha,!!death,lowBody);
  setActorTint(actor,tone[0],tone[1],tone[2],alpha);
 }
 /** Existing CharacterPreview assumes a skinned 3D model. Use playerPortrait. */
 playerModel():Node|null{return null;}
 async prepareCampaignCast(scene:CampaignScene){
  const models=campaignCastModels(scene);
  const effect=models.length&&!this.castEffect?new Promise<void>(resolve=>{
   this.world.loadAsset('materials/campaign-cast',EffectAsset,(error,asset)=>{
    if(error)console.warn('[Cinematic] Using standard character material',error);
    else if(!this.disposed)this.castEffect=asset;
    resolve();
   });
  }):undefined;
  const [requests]=await Promise.all([Promise.allSettled(models.map(model=>this.load(model))),effect]);
  if(this.disposed)return;
  for(const [index,request] of requests.entries()){
   if(request.status==='rejected')console.warn('[Cinematic] Missing cast asset',scene.id,models[index],request.reason);
  }
 }
 private syncCloseup(actor:FlatActor){
  const material=this.closeups.get(actor),frame=actor.quadFrame;
  if(!material||!frame||!actor.quadTiling)return;
  const texture=frame.texture;
  material.setProperty('tilingOffset',actor.quadTiling);
  material.setProperty('mainTexture',texture);
  material.setProperty('detail',new Vec4(1/texture.width,1/texture.height,actor.asset.manifest.alphaThreshold??.01,.92));
 }
 private rememberCampaignActor(actor:FlatActor){
  const {root,angle,state,requestedAction,clock,progress}=actor;
  const tint=actor.material.getProperty('mainColor') as Color|Vec4|undefined;
  this.cinematicOriginals.set(actor,{position:root.position.clone(),active:root.active,angle,state,requestedAction,clock,progress,tint:tint?.clone()});
 }
 private stageCampaignCast(scene:CampaignScene,game:GameSession){
  this.clearCampaignCast();
  this.cinematicScene=scene;
  for(const [id,enemy] of this.frameEnemies){
   if(enemy.hp>0||enemy.bossId)continue;
   const root=this.active.get(id)?.root;
   if(root?.active){root.active=false;this.hiddenFallen.push(root);}
  }
  const player=game.state.player;
  const occupied:Point[]=[player];
  for(const model of campaignCastModels(scene)){
   const asset=this.assets.get(model);
   if(!asset)continue;
   const mark=cinematicMark(this.world,player,occupied);
   if(!mark)continue;
   const originals=Array.from(this.active.values()).filter(actor=>actor.modelId===model);
   const original=originals.find(actor=>actor.root.active)??originals[0];
   const actor=original??this.instantiate('campaign-cast:'+model,asset,mark.x,mark.z);
   for(const other of originals){
    this.rememberCampaignActor(other);
    other.root.active=other===actor;
   }
   actor.root.setPosition(mark.x,this.world.height(mark),mark.z);
   actor.angle=Math.atan2(player.x-mark.x,player.z-mark.z);
   this.presentNpc(actor,0);
   if(this.castEffect&&actor.quadFrame&&!asset.relief&&!asset.poseEffect){
    const material=new Material();material.initialize({effectAsset:this.castEffect});
    this.closeups.set(actor,material);this.syncCloseup(actor);
    actor.renderer.setSharedMaterial(material,0);
   }
   this.cinematicCast.set(model,actor);
   occupied.push(mark);
  }
  if(scene.boss&&scene.beats.some(beat=>CAMPAIGN_SPEAKERS[beat.speaker]==='boss')){
   const enemy=game.state.enemies.find(enemy=>enemy.bossId===scene.boss);
   const actor=enemy&&this.active.get(enemy.id);
   if(actor){
    this.rememberCampaignActor(actor);
    this.cinematicCast.set('boss',actor);
   }
  }
 }
 frameCampaignCast(scene:CampaignScene,beat:CampaignBeat,game:GameSession):CinematicFraming{
  if(this.cinematicScene!==scene)this.stageCampaignCast(scene,game);
  const player=game.state.player;
  const part=CAMPAIGN_SPEAKERS[beat.speaker];
  const boss=this.cinematicCast.get('boss');
  const positionOf=(actor:FlatActor)=>({x:actor.root.position.x,z:actor.root.position.z});
  const speaker=part==='player'?player:part&&this.cinematicCast.has(part)?positionOf(this.cinematicCast.get(part)!):undefined;
  const members:Point[]=[player];
  for(const [model,actor] of this.cinematicCast){
   if(model!=='boss')members.push(positionOf(actor));
  }
  if(boss){
   const enemy=this.frameEnemies.get(boss.id);
   if(scene.trigger==='victory'&&(part==='boss'||(enemy&&enemy.hp<=0&&this.cinematicOriginals.get(boss)?.active))){
    // The captain speaks from his defeat pose while the battle clock is frozen.
    boss.root.active=true;
    setActorTint(boss,1,1,1,1);
    if(enemy&&boss.asset.manifest.fallen){
     const look=enemyProfile(enemy)?.bossEncounter;
     this.presentCorpse(boss,enemy,game,0,look?.scale??1,look?.tone??NEUTRAL_TONE,true);
    }else this.show(boss,'death',0,1);
   }else boss.root.active=this.cinematicOriginals.get(boss)!.active;
   const point=positionOf(boss);
   if(boss.root.active&&Math.hypot(point.x-player.x,point.z-player.z)<=7)members.push(point);
   else if(boss.root.active&&part==='boss')return {members:[point],speaker:point};
  }
  return {members,speaker};
 }
 clearCampaignCast(){
  if(!this.cinematicScene)return;
  for(const [actor,material] of this.closeups){
   actor.renderer.setSharedMaterial(actor.material,0);material.destroy();
  }
  this.closeups.clear();
  for(const root of this.hiddenFallen)if(root.isValid)root.active=true;
  this.hiddenFallen.length=0;
  for(const [actor,snapshot] of this.cinematicOriginals){
   actor.root.setPosition(snapshot.position);
   actor.root.active=snapshot.active;
   const contact=this.npcContacts.get(actor);
   if(contact)this.corpses.stand(actor.root,contact);
   actor.angle=snapshot.angle;
   actor.state=snapshot.state;actor.requestedAction=snapshot.requestedAction;actor.clock=snapshot.clock;
   this.show(actor,snapshot.state,0,snapshot.progress,false,snapshot.requestedAction);
   if(snapshot.tint)actor.material.setProperty('mainColor',snapshot.tint);
  }
  for(const actor of this.cinematicCast.values()){
   if(this.cinematicOriginals.has(actor))continue;
   this.active.delete(actor.id);
   actor.root.active=false;
   actor.root.destroy();
   actor.material.destroy();
  }
  this.cinematicCast.clear();
  this.cinematicOriginals.clear();
  this.cinematicScene=undefined;
 }
 animateCampaignCast(beat:CampaignBeat,dt:number,game:GameSession,lookAt?:Point){
  const part=CAMPAIGN_SPEAKERS[beat.speaker],speaker=part&&this.cinematicCast.get(part);
  for(const [name,actor] of this.cinematicCast){
   if(name==='boss'||!actor.root.active)continue;
   const target=lookAt??(speaker&&speaker!==actor?speaker.root.position:game.state.player);
   const at=actor.root.position,dx=target.x-at.x,dz=target.z-at.z;
   if(Math.hypot(dx,dz)>.12)actor.angle=npcTurn(actor.angle,Math.atan2(dx,dz),dt,this.reducedMotion);
   this.presentNpc(actor,dt,actor===speaker?'talk':'idle');
  }
 }
 presentCampaign(beat:CampaignBeat|undefined,time:number,game:GameSession){
  for(let i=0;i<3;i++){const a=this.active.get('campaign-sentry-'+i);if(!a)continue;if(beat?.turnArmy&&!this.cinematicOriginals.has(a))this.rememberCampaignActor(a);a.root.active=!!beat?.turnArmy;if(!a.root.active)continue;const p=game.state.player,u=this.camera.node.up,r=this.camera.node.right,n=Math.max(.01,Math.hypot(u.x,u.z)),x=p.x+u.x/n*4+(i-1)*r.x*2.3,z=p.z+u.z/n*4+(i-1)*r.z*2.3;a.root.setPosition(x,this.world.height({x,z}),z);a.angle=Math.PI*.5*Math.min(1,time/1.4);this.show(a,time<1.4?'walk':'attack_sword',.02,time<1.4?undefined:.35);}
 }
 /** Stable visible head height from this character's own idle alpha bounds.
  * Raised weapons and transparent atlas margins must not lift a health bar. */
 enemyHeadPoint(id:string,out?:Vec3):Vec3|undefined {
  if(this.nativeEnemies?.hasNativeBoss(id))return this.nativeEnemies.enemyHeadPoint(id,out);
  const actor=this.active.get(id);if(!actor||!actor.root.activeInHierarchy)return;
  const {asset,direction}=actor,{manifest}=asset;
  let top=asset.headHeights[direction];
  if(top===undefined){
   const action=manifest.actions.idle_bow??manifest.actions.idle,sample=this.frame(asset,action,direction,0,false);
   const layout=directionalAtlas(manifest,action,direction)??action,bounds=(layout.alphaBounds??manifest.alphaBounds)?.[sample.index];
   const upp=(layout.worldUnitsPerPixel??manifest.camera?.worldUnitsPerPixel??.008)*sample.scaleFactor;
   top=asset.headHeights[direction]=Math.max(.30,(sample.origin[1]-(bounds?.[1]??sample.frame.originalSize.height*.1))*upp);
  }
  const enemy=this.frameEnemies.get(id),size=enemy?(enemyProfile(enemy)?.bossEncounter?.scale??1):1;
  const camera=this.camera.node,up=camera.up,height=top*size+.10;
  const point=(out??new Vec3()).set(actor.root.worldPosition).add3f(up.x*height,up.y*height,up.z*height);
  const forward=camera.forward;
  return point.add3f(forward.x*-.07,forward.y*-.07,forward.z*-.07);
 }
 /** A contact or grip painted into the currently sampled full-body direction. */
 enemyPaintedPoint(id:string,name:string){
  const actor=this.active.get(id);
  if(!actor?.root.activeInHierarchy)return;
  const manifest=actor.asset.manifest,view=manifest.directionalAtlases?.[manifest.directions[actor.direction]];
  // Directional sheets have their own frame numbers and hand positions.
  const packed=view?undefined:manifest.frameSockets?.[name]?.[actor.frame],rect=actor.quadFrame?.originalSize;
  const rig=!this.reducedMotion?this.bossMeshes.get(id):undefined;
  if(packed&&rect){
   const [x,y]=xy(packed,[0,0]);
   const local=new Vec3(x/rect.width-.5,.5-y/rect.height,0),offset=rig?.paintedOffset(local.x,local.y);
   if(offset)local.add3f(offset.x,offset.y,0);
   return Vec3.transformMat4(new Vec3(),local,actor.sprite.worldMatrix);
  }
  const point=view?.frameSockets?.[name]?.[actor.frame]??view?.sockets?.[name];
  if(!view||!point)return;
  const [x,y]=xy(point,[0,0]),[ox,oy]=xy(view.origin,[0,0]),{right,up}=this.camera.node;
  const scale=view.worldUnitsPerPixel*actor.model.scale.x;
  const offset=rig?.paintedOffset(x/view.frameWidth-.5,.5-y/view.frameHeight);
  return actor.root.worldPosition.clone().add3f(0,actor.model.position.y,0)
   .add(Vec3.multiplyScalar(new Vec3(),right,(x-ox+(offset?.x??0)*view.frameWidth)*scale))
   .add(Vec3.multiplyScalar(new Vec3(),up,(oy-y+(offset?.y??0)*view.frameHeight)*scale));
 }
 /** A calibrated camera-plane hand/staff point on the currently sampled pose.
  * Effects consume it after update(); it never changes projectile collision. */
 playerPresentation():PlayerPresentation|undefined {
  const actor=this.active.get('player');if(!actor)return;
  const offset=playerHandOffset(actor.sampledAction,actor.ordinal,actor.asset.manifest.directions[actor.direction]??'down');
  const hand=new Vec3(actor.root.position.x,actor.root.position.y,actor.root.position.z);
  hand.add(Vec3.multiplyScalar(new Vec3(),this.camera.node.right,offset.x));hand.add(Vec3.multiplyScalar(new Vec3(),this.camera.node.up,offset.y));
  hand.add(Vec3.multiplyScalar(new Vec3(),this.camera.node.forward,-.065));
  return {actionId:actor.actionId,phase:actor.motion?.phase,beat:actor.motion?.beat??0,facing:actor.angle,hand,pose:actor.sampledAction,ordinal:actor.ordinal};
 }
 /** Share the equipped atlas with the original inventory's directional views. */
 playerPortraitViews(weapon:string):SpriteFrame[]{
  const actor=this.active.get('player');if(!actor)return[];
  weapon=EQUIPMENT[weapon]?.artSource??weapon;
  const family=weaponFamily(weapon),requested=actor.asset.manifest.actions['idle_'+weapon]?'idle_'+weapon:family==='sword'?'idle':'idle_'+family;
  const[name,action]=this.action(actor,requested),m=actor.asset.manifest;
  return ['down','right','up','left'].map(direction=>{
   const row=Math.max(0,m.directions.findIndex(d=>normalDirection(d)===direction)),sample=this.frame(actor.asset,action,row,0,false),bounds=(action.alphaBounds??m.alphaBounds)?.[sample.index];
   if(!bounds)return sample.frame;
   const key='portrait:'+name+':'+sample.index;let frame=actor.asset.frames.get(key);
   if(!frame){const r=sample.frame.rect,rect=new Rect(r.x+bounds[0],r.y+bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]);frame=new SpriteFrame();frame.reset({texture:sample.texture,rect,originalSize:new Size(rect.width,rect.height)});frame.packable=false;actor.asset.frames.set(key,frame);}
   return frame;
  });
 }
 playerPortrait():FlatPortrait|null{
  const actor=this.active.get('player');if(!actor)return null;
  const[name,action]=this.action(actor,'idle'),direction=Math.max(0,actor.asset.manifest.directions.findIndex(d=>normalDirection(d)==='down'));
  const sample=this.frame(actor.asset,action,direction,0,false);
  return{frame:sample.frame,texture:sample.texture,rect:sample.frame.rect.clone(),origin:sample.origin,worldUnitsPerPixel:(action.worldUnitsPerPixel??actor.asset.manifest.camera?.worldUnitsPerPixel??.008)*sample.scaleFactor,conceptAsset:actor.asset.id,bounds:(action.alphaBounds??actor.asset.manifest.alphaBounds)?.[sample.index]};
 }
 inspect(){const flat=Array.from(this.active.values()).map(actor=>({id:actor.id,profile:'flat-concept-v1',renderer:'native-unlit-quad',materialPasses:actor.material.passes.length,modelId:actor.modelId,conceptAsset:actor.asset.id,reusedConcept:actor.reusedConcept,source:NPC_ART.has(actor.asset.id)?'npc-sprite-atlas':'design-image-atlas',sharedBody:actor.asset.manifest.actions[actor.sampledAction]?.sharedBody,weaponLayerVisible:!!actor.equipment?.root.activeInHierarchy,gripOcclusionVisible:!!actor.equipment?.handSprite.activeInHierarchy,quiverVisible:!!actor.equipment?.backRoot.activeInHierarchy,clips:Object.keys(actor.asset.manifest.actions),state:actor.state,bossAction:actor.bossMotion&&{moveId:actor.bossMotion.moveId,castId:actor.bossMotion.castId,stepIndex:actor.bossMotion.stepIndex,beat:actor.bossMotion.beat,effort:actor.bossMotion.effort},actionPhase:actor.motion?.phase,actionBeat:actor.motion?.beat,actionBeats:actor.motion?.beats,releaseAt:actor.motion?.releaseAt,requestedAction:actor.requestedAction,sampledAction:actor.sampledAction,weaponCarry:actor.id==='player'?(actor.sampledAction.startsWith('explore_')?'stowed':'ready'):undefined,combatReady:actor.id==='player'?this.combatReady:undefined,primaryPoseReused:actor.requestedAction!==actor.sampledAction&&poseAlias(actor,actor.requestedAction)===actor.sampledAction,staticFallback:actor.requestedAction!==actor.sampledAction&&actor.sampledAction.startsWith('idle'),frame:actor.frame,ordinal:actor.ordinal,progress:actor.progress,direction:actor.asset.manifest.directions[actor.direction],speed:actor.speed,visible:actor.root.active,position:{x:actor.root.position.x,y:actor.root.position.y,z:actor.root.position.z},skeletons:[],loaded3DModel:false}));
  const native=this.nativeEnemies?.inspect().map(actor=>({...actor,loaded3DModel:true}))??[];
  return [...flat,...native];
 }
 inspectTextureOwnership(){const textures=Array.from(this.enemyTextures).map(texture=>({uuid:texture.uuid,width:texture.width,height:texture.height,refCount:texture.refCount,rgbaBytes:texture.width*texture.height*4}));return{disposed:this.disposed,enemyTextureCount:textures.length,estimatedEnemyRgbaBytes:textures.reduce((sum,texture)=>sum+texture.rgbaBytes,0),textures,heroAndNpcRefsOwned:false};}
 destroy(){
  if(this.disposed)return;this.disposed=true;
  this.nativeEnemies?.destroy();this.nativeEnemies=undefined;
  this.clearCampaignCast();
  this.afterimages.destroy();
  this.corpses.destroy();
  this.sceneNpcs.clear();
  this.impacts.clear();this.hurtUntil.clear();this.electricHurt.clear();this.defeatedUntil.clear();this.frameEnemies.clear();
  for(const actor of this.active.values()){if(actor.root.isValid)actor.root.destroy();actor.edgeMaterial?.destroy();actor.equipment?.material.destroy();actor.material.destroy();}this.active.clear();
  for(const motion of this.bossMeshes.values())motion.destroy();this.bossMeshes.clear();
  for(const asset of this.assets.values()){for(const frame of asset.frames.values())frame.destroy();for(const mesh of asset.meshes.values())mesh.destroy();}this.assets.clear();this.pending.clear();
  this.quad.destroy();
  // decRef schedules the engine's reference-aware release check; force release
  // would invalidate a texture already held by the next scene instance.
  for(const texture of this.enemyTextures)texture.decRef();this.enemyTextures.clear();
 }
}

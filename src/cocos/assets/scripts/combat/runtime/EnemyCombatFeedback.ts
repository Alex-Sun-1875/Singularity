import {viewportMetrics} from '../../platform/ViewportMetrics';
import {Camera,Color,Label,Node,Sprite,SpriteFrame,Texture2D,UITransform,UIOpacity,Vec3,gfx,builtinResMgr,sys,isValid,director,Director,view} from 'cc';
import type {GameEvent,Point} from '../../core/Contracts';
import type {EnemyState,GameSession} from '../../core/GameSession';
import type {Hud} from '../../app/Hud';
import type {SceneBuilder} from '../../world/runtime/SceneBuilder';
import {damageFeedbackRole,type FeedbackRole} from '../../shared/ui/FeedbackPalette';
import {enemyDisplayName,bossKind} from '../common/BossAwareness';
import {bossCombatPhase,enemyProfile} from '../common/EnemyCombat';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {combatText} from '../locales';
import {tacticsText} from '../locales/TacticsText';
import {EnemyHeadBatches,type EnemyHeadBatchItem} from './EnemyHeadBatch';
import {EnemyHeadLabel} from './EnemyHeadLabel';
import {EnemyHeadSkin} from './EnemyHeadSkin';

type HealthBar={id:string;node:Node;fill:Node;lag:Node;skin:EnemyHeadSkin;drawnFraction:number;drawnLag:number;drawnOpaque:boolean;name:EnemyHeadLabel;nameRole?:FeedbackRole;nameWithReadout?:boolean;nameScale?:number;nameHalfWidth:number;readout:EnemyHeadLabel;readoutHalfWidth:number;opacity:UIOpacity;until:number;deathUntil:number;fraction:number;lagFraction:number;width:number;lastHp:number;readoutHp?:number;readoutMaxHp?:number;readoutPhase?:number;readoutPhaseName?:string;point:Vec3;batchItem?:EnemyHeadBatchItem};
type TextKind='miss'|'echo'|'damage'|'taken'|'heal'|'absorbed'|'status';
type CombatText={id:string;kind:TextKind;fallback?:FeedbackTarget;role:FeedbackRole;value:number;critical:boolean;criticalWidth:number;lane:number;node:Node;label:Label;opacity:UIOpacity;start:number;until:number;point:Vec3};
type FeedbackTarget=Pick<EnemyState,'id'|'x'|'z'>&Partial<Pick<EnemyState,'kind'|'bossId'>>;
const PLAYER_ID='$player';
// Match the existing encounter limit; allocate only for enemies in the viewport.
const BAR_LIMIT=200,TEXT_LIMIT=24,MISS_SECONDS=.72;
const HEALTH_BAR_OFFSET=26,HEALTH_CAPTION_WIDTH=230,HEAD_SIDE_SLACK=16;
const HEALTH_NAME_OFFSET=sys.isMobile?19:16;
const HEALTH_NAME_FONT=sys.isMobile?22:16;
const HEALTH_NAME_TOP=HEALTH_BAR_OFFSET+HEALTH_NAME_OFFSET+HEALTH_NAME_FONT*.57+4;
const TEXT_OFFSETS=[[0,0],[28,6],[-28,6],[0,24],[34,24],[-34,24]] as const;
const feedbackFont=(critical:boolean)=>critical?32:22;
const CRITICAL_TILT=4,CRITICAL_POP=.14,CRITICAL_SETTLE=.14;
const CRITICAL_RISE=Math.sin(CRITICAL_TILT*Math.PI/180);
type FeedbackBounds={x:number;y:number;w:number;h:number};
const intersects=(a:FeedbackBounds,b:FeedbackBounds)=>Math.abs(a.x-b.x)<a.w+b.w&&Math.abs(a.y-b.y)<a.h+b.h;
function captionHalfWidth(label:Label){
 let em=0;for(const ch of label.string)em+=ch.charCodeAt(0)>255?1:.62;
 return Math.min(130,Math.max(18,em*label.fontSize*.5+4));
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const scaleX=(node:Node,x:number)=>{const s=node.scale;if(s.x!==x||s.y!==1||s.z!==1)node.setScale(x,1,1);};
const DARK=F.color('text.outline',238),BORDER=F.color('health.enemy');
const BOSS_PHASE_TAGS=['I','II','III'] as const;
const NAME_GLYPH_LIMIT=64;
const NAME_CHARACTERS=/^[ A-Za-z0-9·'’\-\u3400-\u9fff]+$/;

/** Head-level feedback observes authoritative HP loss, elements and hit outcomes.
 * It never rolls hit chance, infers misses from zero damage, or changes combat.
 * All nodes are bounded pools; positions, opacity and health geometry vary. */
export class EnemyCombatFeedback {
 private static readonly glyphScenes=new WeakSet<Node>();
 // Cocos shares the CHAR atlas with the rest of the HUD. Bound the title
 // alphabet independently so varied names cannot fill it opportunistically.
 private static readonly nameGlyphs=new Set<string>();
 async prepareTextGlyphs():Promise<void>{
  if(this.disposed)return;
  const batchReady=this.headBatches.prepare();
  this.ensureRoot();while(this.texts.length<TEXT_LIMIT)this.createText();
  const scene=this.hud.root.scene;if(!scene||EnemyCombatFeedback.glyphScenes.has(scene)||!this.hud.characterCacheAvailable)return batchReady;
  const node=this.hud.node('CombatGlyphWarmup',this.hud.root,0,0,900,80),label=this.hud.text(node,'0123456789',0,0,900,25,F.color('damage.physical'),80);
  label.overflow=Label.Overflow.CLAMP;label.cacheMode=Label.CacheMode.CHAR;
  try{
   for(const critical of [false,true]){
    if(this.disposed||!isValid(node,true)||!this.hud.characterCacheAvailable)return;
    label.fontSize=feedbackFont(critical);label.lineHeight=label.fontSize*1.2;
    // Warm only common bow/received-hit text, leaving the shared 1024px atlas
    // available for other styles and the HUD on larger phone viewports.
    for(const role of (critical?['hitText.critical']:['damage.physical','damage.taken','damage.miss','state.success']) as readonly FeedbackRole[]){
     label.string=role==='damage.miss'?'MISS':role==='state.success'?'闪避':critical?'0123456789':'-0123456789';
     F.combatText(label,role);label.updateRenderData(true);
    }
    node.active=false;await new Promise<void>(resolve=>director.once(Director.EVENT_AFTER_DRAW,resolve));
   }
   if(!this.disposed)EnemyCombatFeedback.glyphScenes.add(scene);
  }finally{if(isValid(node,true)){node.active=false;node.destroy();}}
  await batchReady;
 }
 private root:Node|undefined;
 private readonly bars:HealthBar[]=[];
 private readonly barsById=new Map<string,HealthBar>();
 private readonly barsByNode=new WeakMap<Node,HealthBar>();
 private readonly headBatches=new EnemyHeadBatches();
 private readonly texts:CombatText[]=[];
 private readonly criticalTops=new Map<string,number>();
 // A null entry keeps detailed training feedback for this attack, even if the setting changes mid-cast.
 private readonly echoGroups=new Map<string,Map<string,{value:number;anchor:FeedbackTarget}>|null>();
 private playerHp:number|undefined;private playerMaxHp=0;
 private readonly lastHp=new Map<string,number>();
 private readonly enemiesById=new Map<string,EnemyState>();
 private readonly playerTarget:FeedbackTarget={id:PLAYER_ID,x:0,z:0};
 private readonly seen=new Set<string>();
 private readonly outcomeSeen=new Map<string,number>();
 private area='';private lastTime=-1;private disposed=false;
 private readonly projected=new Vec3();
 private readonly anchor=new Vec3();
 private readonly foot=new Vec3();
 private readonly worldFoot=new Vec3();
 private projectionEpoch=0;
 private readonly projections=new Map<string,{epoch:number;x:number;y:number;valid:boolean;footY?:number}>();
 private fillFrame:SpriteFrame|undefined;

 constructor(private readonly hud:Hud,private readonly camera:Camera,private readonly world:SceneBuilder,private readonly headPoint?:(id:string,out:Vec3)=>Vec3|undefined,
  private readonly headOutsideView?:(id:string,edgeMargin:number)=>boolean){}

 private ensureRoot(){
  if(isValid(this.root,true))return;
  this.bars.length=0;this.barsById.clear();this.texts.length=0;
  this.root=this.hud.node('EnemyCombatFeedback',this.hud.root,0,0,1,1);
  // World labels remain below the portrait, controls and modals.
  this.root.setSiblingIndex(0);
 }

 private head(enemy:FeedbackTarget,out:Vec3):Vec3 {
  const authored=this.headPoint?.(enemy.id,out);
  if(authored)return authored===out?out:out.set(authored);
  out.set(enemy.x,this.world.height(enemy),enemy.z);
  // Flat character height is authored in the same camera plane as its sprite.
  const height=enemy.bossId||enemy.kind==='captain'?2.35:1.85;
  out.add(Vec3.multiplyScalar(this.projected,this.camera.node.up,height));return out;
 }

 private viewportWidth=1;private viewportHeight=1;
 private refreshViewport(){const pixels=viewportMetrics.windowSize;this.viewportWidth=Math.max(1,pixels.width);this.viewportHeight=Math.max(1,pixels.height);}
 private passiveHeadMargin():number|undefined {
  const view=this.camera.camera,rect=this.camera.rect;
  if(!this.headOutsideView||this.camera.projection!==Camera.ProjectionType.ORTHO||!view||
   view.surfaceTransform!==gfx.SurfaceTransform.IDENTITY||rect.x!==0||rect.y!==0||rect.width!==1||rect.height!==1||
   view.width!==this.viewportWidth||view.height!==this.viewportHeight||!(this.hud.width>0))return;
  return 2*this.camera.orthoHeight*view.aspect*HEAD_SIDE_SLACK/this.hud.width;
 }
 private project(enemy:FeedbackTarget,extraY:number,point:Vec3):boolean {
  let projected=this.projections.get(enemy.id);
  const halfW=this.hud.width/2,halfH=this.hud.height/2;
  if(projected?.epoch!==this.projectionEpoch){
   this.head(enemy,this.anchor);this.camera.worldToScreen(this.anchor,this.projected);
   const x=this.projected.x/this.viewportWidth*this.hud.width-this.hud.width/2;
   const y=this.projected.y/this.viewportHeight*this.hud.height-this.hud.height/2;
   const valid=Number.isFinite(x+y)&&!(this.projected.z<0||this.projected.z>1||Math.abs(x)>halfW+HEAD_SIDE_SLACK);
   if(projected){projected.epoch=this.projectionEpoch;projected.x=x;projected.y=y;projected.valid=valid;projected.footY=undefined;}
   else {projected={epoch:this.projectionEpoch,x,y,valid};this.projections.set(enemy.id,projected);}
  }
  if(!projected.valid)return false;
  const x=projected.x,y=projected.y+extraY,headY=y-extraY;
  // A visible head already intersects the viewport. Project feet only for
  // a character crossing its top or bottom boundary.
  if(Math.abs(headY)>halfH){
   if(projected.footY===undefined){
    this.worldFoot.set(enemy.x,this.world.height(enemy),enemy.z);this.camera.worldToScreen(this.worldFoot,this.foot);
    projected.footY=this.foot.y/this.viewportHeight*this.hud.height-this.hud.height/2;
   }
   if(Math.min(headY,projected.footY)>halfH||Math.max(headY,projected.footY)<-halfH)return false;
  }
  point.set(Math.max(-halfW+40,Math.min(halfW-40,x)),Math.max(-halfH+20,Math.min(halfH-42,y)),0);return true;
 }

 private createBar():HealthBar {
  const node=this.hud.node('EnemyHealth',this.root!,0,0,68,10),skin=node.addComponent(EnemyHeadSkin),opacity=node.addComponent(UIOpacity);
  // Retain the original left-anchored sprites for the lethal opacity fade.
  // At full opacity their two rectangles share the existing background geometry.
  if(!this.fillFrame){this.fillFrame=new SpriteFrame();this.fillFrame.packable=false;this.fillFrame.texture=builtinResMgr.get<Texture2D>('white-texture');}
  const layer=(name:string,color:Color)=>{const n=this.hud.node(name,node,-31,0,62,5);n.getComponent(UITransform)!.setAnchorPoint(0,.5);const sprite=n.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.spriteFrame=this.fillFrame!;sprite.color=color;return n;};
  const lag=layer('RecentHealthLoss',F.color('health.loss')),fill=layer('CurrentHealth',F.color('health.enemy'));
  const name=this.hud.text(node,'',0,HEALTH_NAME_OFFSET,HEALTH_CAPTION_WIDTH,HEALTH_NAME_FONT,F.color('text.normal'),30,EnemyHeadLabel) as EnemyHeadLabel;
  const readout=this.hud.text(node,'',0,sys.isMobile?-16:-13,HEALTH_CAPTION_WIDTH,sys.isMobile?20:15,F.color('text.normal'),28,EnemyHeadLabel) as EnemyHeadLabel;
  readout.enableWrapText=false;
  for(const label of [name,readout]){label.horizontalAlign=Label.HorizontalAlign.CENTER;label.enableOutline=true;label.outlineWidth=2;label.outlineColor=DARK;}
  node.active=false;const bar={id:'',node,fill,lag,skin,drawnFraction:-1,drawnLag:-1,drawnOpaque:true,name,nameHalfWidth:captionHalfWidth(name),readout,readoutHalfWidth:captionHalfWidth(readout),opacity,until:0,deathUntil:0,fraction:1,lagFraction:1,width:68,lastHp:0,point:new Vec3()};this.bars.push(bar);this.barsByNode.set(node,bar);return bar;
 }

 /** Preserve each bar's background/fills/name order, including overlapping bars.
  * Only damaged bars retessellate while the delayed loss strip animates. */
 private drawBar(bar:HealthBar):void {
  const fraction=bar.fraction,lag=Math.max(fraction,bar.lagFraction),opaque=bar.opacity.opacity===255,half=bar.width/2,track=bar.width-6;
  // Native Graphics and Sprite apply inherited opacity differently. During the
  // original short lethal fade, retain the original two sprite fills exactly.
  if(bar.fill.active===opaque)bar.fill.active=bar.lag.active=!opaque;
  if(!opaque){scaleX(bar.fill,fraction);scaleX(bar.lag,lag);}
  if(bar.drawnOpaque===opaque&&(!opaque||bar.drawnFraction===fraction&&bar.drawnLag===lag))return;
  bar.drawnFraction=fraction;bar.drawnLag=lag;bar.drawnOpaque=opaque;const g=bar.skin;g.clear();
  g.fillColor=DARK;g.strokeColor=bar.width>68?F.color('identity.boss'):BORDER;g.lineWidth=1;
  g.roundRect(-half,-5,bar.width,10,2);g.fill();g.stroke();
  if(bar.width===68)this.headBatches.captureShape(g);
  if(opaque){
   if(lag>0){F.ink(g,'health.loss');g.rect(-track/2,-2.5,track*lag,5);g.fill();}
   if(fraction>0){F.ink(g,'health.enemy');g.rect(-track/2,-2.5,track*fraction,5);g.fill();}
  }
 }

 private updateHeadBatches():void {
  const batches=this.headBatches,scale=view.getScaleX();
  batches.begin();
  for(const node of this.root!.children){
   const bar=this.barsByNode.get(node);
   if(!bar){batches.flush();continue;}
   if(!bar.id)continue;
   let retained=false;
   if(bar.nameWithReadout&&bar.opacity.opacity===255){
    if(batches.needsShape){bar.drawnFraction=-1;this.drawBar(bar);}
    const name=bar.name.localGlyphs(scale),readout=bar.readout.localGlyphs(scale);
    if(name&&readout&&name.texture===readout.texture){
     const item=bar.batchItem??(bar.batchItem={node,point:bar.point,name,readout,fraction:0,lag:0});
     item.name=name;item.readout=readout;item.fraction=bar.fraction;item.lag=bar.lagFraction;
     retained=batches.add(item);
    }
   }
   bar.skin.retained=bar.name.retained=bar.readout.retained=retained;
   if(retained){if(bar.fill.active)bar.lag.active=bar.fill.active=false;}
   else{batches.flush();this.drawBar(bar);}
  }
  batches.end();
 }

 private updateName(bar:HealthBar,title:string,role:FeedbackRole,shareReadout:boolean){
  const name=bar.name,scale=shareReadout?Math.max(1,Math.min(view.getScaleX(),100/name.fontSize)):1;
  if(name.string===title&&bar.nameRole===role&&bar.nameWithReadout===shareReadout&&bar.nameScale===scale)return;
  bar.nameRole=role;bar.nameWithReadout=shareReadout;bar.nameScale=scale;
  F.tint(name,role);
  const titleSize=name.node.getComponent(UITransform)!;
  if(shareReadout&&NAME_CHARACTERS.test(title)&&title.length*name.fontSize+name.outlineWidth*2<=titleSize.width){
   const glyphs=EnemyCombatFeedback.nameGlyphs;
   const distinct=new Set(Array.from(title,char=>`${name.fontSize}:${scale}:${char}`));
   const pending=Array.from(distinct).filter(key=>!glyphs.has(key));
   if(glyphs.size+pending.length<=NAME_GLYPH_LIMIT){
    // CHAR includes outline padding in every advance. Compensate for it so
    // the short title stays within the original whole-label footprint.
    const padding=name.outlineWidth/scale;
    name.enableWrapText=false;name.overflow=Label.Overflow.CLAMP;name.spacingX=-2*padding;name.string=title;
    name.cacheMode=Label.CacheMode.CHAR;name.updateRenderData(true);
    for(const key of pending)glyphs.add(key);
    if(name.renderData?.vertexCount===title.length*4){
     name.node.setPosition(0,HEALTH_NAME_OFFSET+padding,0);
     bar.nameHalfWidth=captionHalfWidth(name);
     return;
    }
   }
  }
  // Long, shaped or unallocated text keeps the original native name layout.
  name.cacheMode=Label.CacheMode.NONE;name.enableWrapText=true;name.overflow=Label.Overflow.SHRINK;name.spacingX=0;
  name.node.setPosition(0,HEALTH_NAME_OFFSET,0);name.string=title;
  bar.nameHalfWidth=captionHalfWidth(name);
 }

 private showHealth(enemy:EnemyState,now:number,damage=0,finishing=false,bar=this.barsById.get(enemy.id)){
  if(!bar)bar=this.bars.find(item=>!item.id)|| (this.bars.length<BAR_LIMIT?this.createBar():this.bars.reduce((a,b)=>a.until<b.until?a:b));
  const maxHpForFraction=Math.max(1,enemy.maxHp),fraction=clamp(enemy.hp/maxHpForFraction);
  if(bar.id!==enemy.id){
   const known=this.lastHp.get(enemy.id);
   if(bar.id)this.barsById.delete(bar.id);
   bar.id=enemy.id;this.barsById.set(enemy.id,bar);
   bar.readoutHp=undefined;
   bar.lagFraction=clamp((known??enemy.hp+damage)/maxHpForFraction);
  }
  else bar.lagFraction=Math.max(bar.lagFraction,bar.fraction);
  // A real lethal contact still needs a readable emptying health bar. This
  // short finish is never created by merely observing an already dead enemy.
  bar.fraction=fraction;bar.lastHp=enemy.hp;bar.until=finishing?now+.28:0;bar.deathUntil=bar.until;
  if(bar.opacity.opacity!==255)bar.opacity.opacity=255;
  if(!bar.node.active)bar.node.active=true;
  const profile=enemyProfile(enemy),stage=bossCombatPhase(enemy,profile),boss=stage!==undefined||!!profile?.bossEncounter;
  const width=boss?108:68;
  if(bar.width!==width){
   bar.width=width;bar.drawnFraction=-1;bar.drawnOpaque=false;
   bar.node.getComponent(UITransform)!.setContentSize(width,10);
   for(const layer of [bar.lag,bar.fill]){layer.setPosition(-(width-6)/2,0);layer.getComponent(UITransform)!.setContentSize(width-6,5);}
  }
  const exposed=boss&&(enemy.phase==='recovery'||enemy.phase==='stagger');
  const name=enemy.bossReturning?combatText('boss.returning'):exposed?combatText(enemy.phase==='stagger'?'boss.stagger':'boss.opening'):enemyDisplayName(enemy);
  const title=`Lv${enemy.level??1} · ${name}`;
  const hp=Math.ceil(Math.max(0,enemy.hp)),maxHp=Math.ceil(enemy.maxHp),phase=enemy.bossReturning?undefined:stage;
  const phaseName=phase===undefined?'':combatText('boss.currentPhase');
  if(bar.readoutHp!==hp||bar.readoutMaxHp!==maxHp||bar.readoutPhase!==phase||bar.readoutPhaseName!==phaseName){
   bar.readoutHp=hp;bar.readoutMaxHp=maxHp;bar.readoutPhase=phase;bar.readoutPhaseName=phaseName;
   const health=`${hp}/${maxHp}`;
   // Plain HP fits the shared glyphs. The boss phase must stay on the same
   // line as HP even when the full native readout needs to shrink.
   const cached=this.hud.characterCacheAvailable&&!boss&&hp>=0&&hp<100000&&maxHp>=0&&maxHp<100000;
   bar.readout.cacheMode=cached?Label.CacheMode.CHAR:Label.CacheMode.NONE;
   bar.readout.overflow=cached?Label.Overflow.CLAMP:Label.Overflow.SHRINK;
   bar.readout.string=phase===undefined?health:`${health} · ${phaseName} ${BOSS_PHASE_TAGS[phase]}`;
   bar.readoutHalfWidth=captionHalfWidth(bar.readout);
  }
  const role=enemy.bossReturning?'state.success':exposed?'state.ready':bossKind(enemy)==='elite'?'identity.elite':enemy.bossId||enemy.kind==='captain'?'identity.boss':'identity.neutral';
  this.updateName(bar,title,role,!boss&&!finishing&&role==='identity.neutral'&&bar.readout.cacheMode===Label.CacheMode.CHAR);
  return bar;
 }

 private showText(id:string,kind:TextKind,now:number,value=0,role:FeedbackRole='damage.miss',critical=false,caption?:string,fallback?:FeedbackTarget){
  this.ensureRoot();
  let item=kind==='echo'?undefined:this.texts.find(text=>text.id===id&&text.kind===kind&&text.role===role&&text.critical===critical&&text.until>now&&(kind==='miss'||now-text.start<.12));
  const accumulated=!!item;item??=this.texts.find(text=>!text.id);
  if(!item&&this.texts.length<TEXT_LIMIT)item=this.createText();
  item??=this.texts.reduce((a,b)=>a.until<b.until?a:b);
  if(!accumulated){
   item.start=now;item.value=0;
   if(kind==='echo'){
    // The newest follow-up sits nearest the health bar. Give simultaneous slots separate rows.
    for(const t of this.texts)if(t!==item&&t.kind==='echo'&&t.id===id&&t.until>now&&++t.lane>=3){t.id='';t.node.active=false;}
    item.lane=0;
   }else{
    let lanes=0;
    for(const text of this.texts)if(text!==item&&text.kind!=='echo'&&text.id===id&&text.until>now)lanes++;
    item.lane=lanes%3;
   }
  }
  item.fallback=fallback;
  if(kind==='miss')item.start=now;
  if(item.critical&&!critical){
   item.node.angle=0;item.node.setScale(1,1,1);
   item.label.spacingX=0;item.label.enableWrapText=true;
  }
  item.id=id;item.kind=kind;item.role=role;item.critical=critical;item.value+=Math.max(0,value);item.until=now+MISS_SECONDS;
  item.label.fontSize=feedbackFont(critical);item.label.lineHeight=item.label.fontSize*1.2;
  item.node.getComponent(UITransform)!.setContentSize(kind==='status'?260:170,46);item.label.node.getComponent(UITransform)!.setContentSize(kind==='status'?260:170,46);
  item.label.string=kind==='echo'&&caption?`${caption} ${Math.round(item.value)}`:kind==='miss'||kind==='status'?(caption??'MISS'):`${kind==='heal'?'+':kind==='taken'?'-':kind==='absorbed'?combatText('feedback.absorbed')+' ':''}${Math.round(item.value)}`;
  F.combatText(item.label,critical?'hitText.critical':role);
  // A bounded numeric alphabet reuses native glyphs across simultaneous hits.
  // Long values/captions keep SHRINK, which CHAR does not support in 3.8.8.
  const shortReadout=kind==='echo'?item.label.string.length<=11:kind==='status'?false:kind==='miss'?item.label.string==='MISS'||item.label.string==='闪避':Math.round(item.value)<100000;
  const cached=this.hud.characterCacheAvailable&&shortReadout;
  item.label.overflow=critical?Label.Overflow.NONE:cached?Label.Overflow.CLAMP:Label.Overflow.SHRINK;
  item.label.cacheMode=cached?Label.CacheMode.CHAR:Label.CacheMode.NONE;
  item.opacity.opacity=255;item.node.active=true;
  if(critical)this.layoutCritical(item,cached);
 }
 private layoutCritical(item:CombatText,cached:boolean){
  // Measure once per hit, removing the per-glyph outline padding in CHAR mode.
  const {node,label}=item;
  label.enableWrapText=false;
  label.spacingX=cached?-2*label.outlineWidth/Math.max(1,view.getScaleX()):0;
  label.updateRenderData(true);
  const size=label.node.getComponent(UITransform)!,width=Math.min(size.width,170);
  if(size.width>width){
   label.cacheMode=Label.CacheMode.NONE;label.spacingX=0;label.overflow=Label.Overflow.SHRINK;size.setContentSize(width,46);
  }
  node.angle=CRITICAL_TILT;item.criticalWidth=width;
 }
 private createText():CombatText {
  const node=this.hud.node('CombatText',this.root!,0,0,170,46),label=this.hud.text(node,'',0,0,170,25,F.color('damage.physical'),46);
  label.horizontalAlign=Label.HorizontalAlign.CENTER;node.active=false;
  const item:CombatText={id:'',kind:'damage',role:'damage.physical',value:0,critical:false,criticalWidth:0,lane:0,node,label,opacity:node.addComponent(UIOpacity),start:0,until:0,point:new Vec3()};this.texts.push(item);return item;
 }

 onEvents(events:readonly GameEvent[],game:GameSession):void {
  if(this.disposed||!events.length)return;const state=game.state;
  if(this.area&&this.area!==state.area)this.clear();this.area=state.area;
  const damage=new Map<string,number>();
  const outcomes=new Map<string,{key:Parameters<typeof tacticsText>[0];role:FeedbackRole;priority:number;caption?:string}>();
  for(const event of events){
   const status=event.type==='stagger'?{key:'stagger' as const,role:'status.control' as const,priority:6}:event.type==='guard_break'?{key:'guardBreak' as const,role:'state.ready' as const,priority:5}:event.type==='interrupt'?{key:'interrupt' as const,role:'status.control' as const,priority:4}:event.type==='counter_hit'?{key:'counter' as const,role:'state.ready' as const,priority:3}:event.type==='evade'&&event.timing===true?{key:'evade' as const,role:'state.success' as const,priority:2}:event.type==='counter_ready'&&event.tactical===true?{key:'counterReady' as const,role:'state.ready' as const,priority:1}:event.type==='block'?{key:'guard' as const,role:'impact.metal' as const,priority:0,caption:typeof event.caption==='string'?event.caption:event.text}:undefined;
   if(status&&event.id){
    const id=event.id==='player'?PLAYER_ID:event.id,key=`${event.type}:${id}:${event.action??event.castId??event.skillId??''}`,last=this.outcomeSeen.get(key);
    if(last===undefined||event.type!=='counter_hit'&&state.time-last>.5){this.outcomeSeen.set(key,state.time);const previous=outcomes.get(id);if(!previous||previous.priority<status.priority)outcomes.set(id,status);}
   }
   if(event.type==='hit'&&event.id&&Number(event.hpLost)>0){
    const value=Number(event.hpLost);damage.set(event.id,(damage.get(event.id)??0)+value);
    if(event.source==='echo'){
     const action=String(event.action);
     let group=this.echoGroups.get(action);
     if(group===undefined){group=this.hud.trainingRange?.individualEchoDamage?null:new Map();this.echoGroups.set(action,group);}
     if(!group)this.showText(event.id,'echo',state.time,value,'damage.echo',false,combatText('feedback.echo')+(Number(event.echoSlot)+1));
     else{
      const row=group.get(event.id);
      if(row)row.value+=value;
      else if(event.at)group.set(event.id,{value,anchor:{id:event.id,...event.at}});
     }
    }else this.showText(event.id,'damage',state.time,value,damageFeedbackRole(String(event.element)),event.critical===true);
   }
   if(event.type==='hurt'){
    if(Number(event.hpLost)>0)this.showText(PLAYER_ID,'taken',state.time,Number(event.hpLost),'damage.taken');
    if(Number(event.absorbed)>0)this.showText(PLAYER_ID,'absorbed',state.time,Number(event.absorbed),'damage.absorbed');
   }
   if(event.type==='enemy_status'&&(event.status==='halfHealth'||event.status==='finalPhase')&&event.id){
    const boss=state.enemies.find(e=>e.id===event.id);
    const profile=boss&&enemyProfile(boss);
    if(boss&&(profile?.bossEncounter||profile?.bossTactics?.startIntervals))outcomes.set(boss.id,{key:'counter',role:'identity.boss',priority:7,caption:combatText(event.status==='finalPhase'?'boss.phaseThree':'boss.phaseTwo')});
   }
   if(event.type==='enemy_status'&&event.status==='bossHealed'&&event.id&&Number(event.value)>0)this.showText(event.id,'heal',state.time,Number(event.value),'damage.heal');
   if(event.type==='area'||event.type==='travel'||event.type==='retry'){this.clear();continue;}
   if(event.type==='defeat'&&event.id){this.hideTarget(event.id);continue;}
   if(event.type!=='miss'||!event.id)continue;
   const missId=event.id==='player'?PLAYER_ID:event.id;
   const enemy=state.enemies.find(e=>e.id===missId&&e.hp>0);if(!enemy&&missId!==PLAYER_ID)continue;
   const identity=String(event.action??event.castId??event.projectileId??state.time.toFixed(4));
   const key=`${event.id}:${identity}:${event.projectileId??''}:${event.segment??''}`;
   if(this.seen.has(key))continue;this.seen.add(key);if(this.seen.size>256)this.seen.delete(this.seen.values().next().value!);
   this.showText(missId,'miss',state.time,0,missId===PLAYER_ID?'state.success':'damage.miss',false,missId===PLAYER_ID?combatText('feedback.evasion'):undefined);
  }
  if(outcomes.get(PLAYER_ID)?.key==='evade'&&events.some(e=>e.type==='counter_ready'&&e.tactical===true))outcomes.get(PLAYER_ID)!.key='evadeReady';
  // At most four short outcome captions; numbers retain the existing pool.
  // One caption per target avoids stacking "interrupted / broken / staggered".
  for(const [id,status]of Array.from(outcomes).sort((a,b)=>b[1].priority-a[1].priority).slice(0,4)){
   const previous=this.texts.find(t=>t.id===id&&t.kind==='status'&&t.until>state.time);
   if(previous){previous.id='';previous.node.active=false;}
   else if(this.texts.filter(t=>t.kind==='status'&&t.id&&t.until>state.time).length>=4)continue;
   this.showText(id,'status',state.time,0,status.role,false,status.caption??tacticsText(status.key));
  }
  if(this.outcomeSeen.size>128)for(const [key,time]of this.outcomeSeen)if(state.time-time>3)this.outcomeSeen.delete(key);
  if(damage.size){
   this.ensureRoot();
   for(const [id,value]of damage){const enemy=state.enemies.find(e=>e.id===id);if(enemy)this.showHealth(enemy,state.time,value,enemy.hp<=0);}
  }
 }

 update(game:GameSession,paused=false):void {
  if(this.disposed)return;this.refreshViewport();const state=game.state,now=state.time;
  const reset=state.status==='dead'||!!this.area&&this.area!==state.area||now<this.lastTime;
  if(paused||reset){this.clear(reset);this.area=state.area;this.lastTime=now;return;}
  this.ensureRoot();this.area=state.area;const dt=this.lastTime<0?0:Math.max(0,Math.min(.1,now-this.lastTime));this.lastTime=now;
  if(this.playerHp!==undefined&&state.player.maxHp===this.playerMaxHp&&state.player.hp>this.playerHp)this.showText(PLAYER_ID,'heal',now,state.player.hp-this.playerHp,'damage.heal');
  this.playerHp=state.player.hp;this.playerMaxHp=state.player.maxHp;
  this.projectionEpoch++;
  const enemies=this.enemiesById;
  enemies.clear();
  for(const enemy of state.enemies)enemies.set(enemy.id,enemy);
  this.playerTarget.x=state.player.x;this.playerTarget.z=state.player.z;
  // Write a label once, using only confirmed HP loss. Unbound waves, misses and cancelled hits add nothing.
  for(const [action,group] of this.echoGroups){
   const active=game.hasActiveEchoAction(action);
   if(group)for(const [id,row] of group){
    const enemy=enemies.get(id);
    if(active&&enemy&&enemy.hp>0)continue;
    if(this.project(enemy??row.anchor,78,this.foot))this.showText(id,'echo',now,row.value,'damage.echo',false,undefined,row.anchor);
    group.delete(id);
   }
   if(!active)this.echoGroups.delete(action);
  }
  const passiveMargin=this.passiveHeadMargin();
  // Free offscreen/dead slots before assigning bars to newly visible enemies.
  for(const bar of this.bars){
   if(!bar.id)continue;
   const enemy=enemies.get(bar.id);
   if(!enemy||enemy.hp<=0&&bar.deathUntil<=now||!this.project(enemy,HEALTH_BAR_OFFSET,bar.point))this.releaseBar(bar);
  }
  for(const enemy of state.enemies){
   // Covers authoritative HP changes even if a future damage source omits its
   // optional presentation event. It still cannot manufacture a MISS.
   if(enemy.hp>0){
    const bar=this.barsById.get(enemy.id);
    if(bar)this.showHealth(enemy,now,0,false,bar);
    else if((passiveMargin===undefined||!this.headOutsideView?.(enemy.id,passiveMargin))&&this.project(enemy,HEALTH_BAR_OFFSET,this.anchor))this.showHealth(enemy,now).point.set(this.anchor);
   }
   this.lastHp.set(enemy.id,enemy.hp);
  }
  for(const id of this.lastHp.keys())if(!enemies.has(id))this.lastHp.delete(id);
  for(const [id,projection]of this.projections)if(projection.epoch!==this.projectionEpoch&&!enemies.has(id))this.projections.delete(id);
  for(const bar of this.bars){
   if(!bar.id)continue;const enemy=enemies.get(bar.id),finishing=bar.deathUntil>now&&enemy?.hp===0;
   if(!enemy||enemy.hp<=0&&!finishing){this.releaseBar(bar);continue;}
   const p=bar.node.position,point=bar.point;
   if(enemy.bossId){
    // Reserve space above the idle head without bouncing the bar on every flap.
    const room=enemyProfile(enemy)?.bossAppearance?.flatHeadroom;
    if(room&&this.camera.projection===Camera.ProjectionType.ORTHO){
     const halfHeight=this.hud.height/2;
     point.y=Math.min(halfHeight-42,point.y+room.captionLiftMetres*halfHeight/this.camera.orthoHeight);
    }
    this.hud.placeBossCaption(point,HEALTH_CAPTION_WIDTH/2,HEALTH_NAME_TOP-HEALTH_BAR_OFFSET,p.x);
   }
   if(p.x!==point.x||p.y!==point.y||p.z!==point.z)bar.node.setPosition(point);
   bar.fraction=clamp(enemy.hp/Math.max(1,enemy.maxHp));
   bar.lagFraction=Math.max(bar.fraction,bar.lagFraction-dt*(finishing?1/.22:.65));
   const opacity=finishing?Math.round(255*clamp((bar.deathUntil-now)/.15)):255;
   if(bar.opacity.opacity!==opacity)bar.opacity.opacity=opacity;
   if(!this.headBatches.available)this.drawBar(bar);
  }
  if(this.headBatches.available)this.updateHeadBatches();
  const pending=this.texts.filter(item=>item.id);
  if(!pending.length)return;
  const occupied:FeedbackBounds[]=[];
  for(const bar of this.bars){
   if(!bar.id||!bar.node.active)continue;
   const {x,y}=bar.point;
   occupied.push({x,y,w:bar.width*.5+2,h:8},
    {x,y:y+HEALTH_NAME_OFFSET,w:bar.nameHalfWidth,h:bar.name.fontSize*.57+2},
    {x,y:y+bar.readout.node.position.y,w:bar.readoutHalfWidth,h:bar.readout.fontSize*.57+2});
  }
  // Keep the target's own health band anchored. Player safety feedback and
  // outcomes take precedence when several events need the same screen space.
  const priority=(item:CombatText)=>item.id===PLAYER_ID?3:item.kind==='status'?2:item.critical?1:0;
  pending.sort((a,b)=>priority(b)-priority(a)||a.start-b.start);
  this.criticalTops.clear();
  for(const item of pending){const enemy=enemies.get(item.id),target:FeedbackTarget|undefined=item.id===PLAYER_ID?this.playerTarget:enemy??item.fallback,progress=clamp((now-item.start)/MISS_SECONDS);
   // Transient attack text stays above the single permanent name/health band.
   // Reserve the peak footprint throughout the pop to keep rows from jumping.
   const pop=item.critical&&!this.hud.reducedMotion?CRITICAL_POP:0;
   const halfW=item.critical?item.criticalWidth*.5*(1+pop)+3:captionHalfWidth(item.label);
   const halfH=item.label.fontSize*.57*(1+pop)+2+(item.critical?halfW*CRITICAL_RISE:0);
   const isEcho=item.kind==='echo',baseY=item.id===PLAYER_ID?40:item.critical?HEALTH_NAME_TOP+halfH:69;
   if(!target||item.kind==='miss'&&enemy?.hp===0||now>=item.until||!this.project(target,isEcho?baseY:baseY+item.lane*18+(this.hud.reducedMotion?0:progress*20),item.point)){item.id='';item.node.active=false;continue;}
   let x=item.point.x,y=item.point.y;
   if(isEcho){
    const edge=this.hud.width/2-85;
    x=Math.max(-edge,Math.min(edge,x+(x+98<=edge?98:-98)));
    y=Math.min(y,this.hud.height/2-110)+item.lane*32+(this.hud.reducedMotion?0:progress*14);
   }else x+=item.lane===1?-14:item.lane===2?14:0;
   // The standard lane spacing is smaller than a tilted critical. Keep later
   // hits on the same target clear of its actual top edge.
   const top=item.kind==='damage'?this.criticalTops.get(item.id):undefined;
   if(top!==undefined)y=Math.max(y,top+halfH+2);
   const edgeX=Math.max(0,this.hud.width/2-halfW-6),edgeY=this.hud.height/2-halfH-9;
   let position:FeedbackBounds|undefined;
   for(const [dx,dy] of TEXT_OFFSETS){
    const box={x:Math.max(-edgeX,Math.min(edgeX,x+dx)),y:Math.min(edgeY,y+dy),w:halfW,h:halfH};
    if(occupied.every(other=>!intersects(box,other))){position=box;break;}
   }
   if(!position){item.node.active=false;continue;}
   occupied.push(position);
   if(item.critical||top!==undefined)this.criticalTops.set(item.id,position.y+halfH);
   if(item.critical){
    const remaining=1-clamp((now-item.start)/CRITICAL_SETTLE);
    const scale=1+pop*remaining*remaining;
    if(item.node.scale.x!==scale)item.node.setScale(scale,scale,1);
   }
   const p=item.node.position;
   if(p.x!==position.x||p.y!==position.y||p.z!==0)item.node.setPosition(position.x,position.y,0);
   item.opacity.opacity=Math.round(255*clamp((1-progress)/.55));item.node.active=true;
  }
 }

 private releaseBar(bar:HealthBar){this.barsById.delete(bar.id);bar.id='';if(isValid(bar.node,true))bar.node.active=false;}
 private hideTarget(id:string){const bar=this.barsById.get(id);if(bar)this.releaseBar(bar);for(const text of this.texts)if(text.id===id&&text.kind==='miss'){text.id='';if(isValid(text.node,true))text.node.active=false;}}
 clear(discardEchoGroups=true){if(discardEchoGroups)this.echoGroups.clear();for(const bar of this.bars)if(bar.id)this.releaseBar(bar);this.headBatches.clear();for(const item of this.texts){item.id='';if(isValid(item.node,true))item.node.active=false;}this.lastHp.clear();this.enemiesById.clear();this.projections.clear();this.seen.clear();this.outcomeSeen.clear();this.lastTime=-1;this.playerHp=undefined;}
 inspect(){return{alwaysVisible:true,barLimit:BAR_LIMIT,textLimit:TEXT_LIMIT,allocatedBars:this.bars.length,allocatedTexts:this.texts.length,bars:this.bars.filter(bar=>bar.id&&bar.node.activeInHierarchy).map(bar=>({id:bar.id,hp:bar.lastHp,fraction:bar.fraction,finishing:bar.deathUntil>this.lastTime,persistent:bar.lastHp>0,color:F.color('health.enemy').toHEX(),remaining:bar.deathUntil>this.lastTime?bar.deathUntil-this.lastTime:null,position:{x:bar.point.x,y:bar.point.y}})),texts:this.texts.filter(text=>text.id&&text.node.activeInHierarchy).map(text=>({id:text.id,kind:text.kind,role:text.role,value:text.value,critical:text.critical,text:text.label.string,color:text.label.color.toHEX()})),misses:this.texts.filter(text=>text.kind==='miss'&&text.id&&text.node.activeInHierarchy).map(text=>({id:text.id,text:text.label.string,remaining:text.until-this.lastTime,opacity:text.opacity.opacity,position:{x:text.point.x,y:text.point.y}}))};}
 destroy(){if(this.disposed)return;this.clear();this.disposed=true;this.headBatches.destroy();if(isValid(this.root,true))this.root.destroy();this.fillFrame?.destroy();this.fillFrame=undefined;this.root=undefined;this.bars.length=0;this.texts.length=0;}
}

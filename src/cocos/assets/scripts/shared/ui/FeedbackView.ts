import {CompactGraphics} from './CompactGraphics';
import {builtinResMgr,Color,Graphics,Label,Node,Sprite,SpriteFrame,Texture2D,UIOpacity,UIRenderer,UITransform,view} from 'cc';
import {ENEMY_HIT_TEXT,FEEDBACK_PALETTE,type FeedbackRole} from './FeedbackPalette';

/** Common presentation adapter. Callers pass meaning; only the palette owns RGB.
 * @example FeedbackView.tint(label,'state.paused');
 * @example FeedbackView.bar(sprite,hp,maxHp,'health.enemy');
 * Returned colors are shared and must not be mutated; alpha variants are copies. */
export class FeedbackView {
 private static semanticFrame:SpriteFrame|undefined;
 private static colors=new Map<FeedbackRole,Color>();
 private static readonly tintedBarSources=new WeakMap<Sprite,number>();
 static useTintedBarSource(sprite:Sprite){
  const node=sprite.node,transform=node.getComponent(UITransform)!,scale=node.scale.x;
  transform.setAnchorPoint(0,.5);node.setPosition(node.position.x-transform.width*scale*.5,node.position.y);
  sprite.type=Sprite.Type.SIMPLE;this.tintedBarSources.set(sprite,scale);
 }
 static color(role:FeedbackRole,alpha?:number):Color {
  let color=this.colors.get(role);if(!color){const hex=FEEDBACK_PALETTE[role];color=new Color(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16));this.colors.set(role,color);}
  return alpha===undefined?color:new Color(color.r,color.g,color.b,alpha);
 }
 static tint(target:Label|Sprite,role:FeedbackRole){target.color=this.color(role);}
 /** Use before drawing a Graphics path; existing geometry keeps its own color. */
 static ink(target:Graphics,role:FeedbackRole,kind:'fill'|'stroke'='fill',alpha?:number){if(kind==='stroke')target.strokeColor=this.color(role,alpha);else target.fillColor=this.color(role,alpha);}
 private static readonly combatOutline=FeedbackView.color('text.outline',238);
 static combatText(label:Label,role:FeedbackRole){
  const number=ENEMY_HIT_TEXT[role];
  this.tint(label,number??role);
  label.enableOutline=true;label.isBold=true;
  if(role==='hitText.critical'){
   label.outlineColor=this.color('hitText.criticalOutline');
   label.outlineWidth=2.4;
   return;
  }
  label.outlineColor=number?this.color('hitText.outline'):this.combatOutline;
  label.outlineWidth=number?3:2;
 }
 /** Player health keeps the original skin; other fills use semantic colors. */
 static bar(parent:Sprite,value:number,max:number,role:FeedbackRole){
  const fraction=Math.max(0,Math.min(1,max>0?value/max:0));
  const scale=this.tintedBarSources.get(parent);
  if(scale!==undefined&&role!=='health.player'){
   const node=parent.node,steps=Math.max(1,Math.round(node.getComponent(UITransform)!.width*scale*view.getScaleX()));
   const pixels=fraction>0?Math.max(1,Math.round(fraction*steps)):0;
   const width=scale*pixels/steps;
   if(node.scale.x!==width)node.setScale(width,node.scale.y,node.scale.z);
   parent.color=this.color(role);return;
  }
  let fill=parent.node.getChildByName('SemanticBarFill')?.getComponent(Graphics);
  let rectangle=parent.node.getChildByName('SemanticSpriteFill')?.getComponent(Sprite);
  if(role==='health.player'){
   if(!parent.spriteFrame?.texture){parent.enabled=false;return;}
   if(fill)fill.node.active=false;if(rectangle)rectangle.node.active=false;
   parent.color=Color.WHITE;
   if(parent.type!==Sprite.Type.FILLED){parent.fillType=Sprite.FillType.HORIZONTAL;parent.fillStart=0;parent.type=Sprite.Type.FILLED;}
   if(parent.fillRange!==fraction)parent.fillRange=fraction;
   parent.enabled=true;return;
  }
  // Graphics and Sprite inherit opacity differently in Creator 3.8.8. Keep
  // the original renderer for any hierarchy that can animate its opacity.
  let opaque=true;
  for(let ancestor:Node|null=parent.node;ancestor;ancestor=ancestor.parent)if(ancestor.getComponent(UIOpacity)||((ancestor.getComponent(UIRenderer)?.color.a??255)!==255)){opaque=false;break;}
  parent.enabled=false;
  if(opaque){
   if(fill)fill.node.active=false;
   if(!rectangle){
    const node=new Node('SemanticSpriteFill');node.layer=parent.node.layer;parent.node.addChild(node);if(fill)node.setSiblingIndex(fill.node.getSiblingIndex());node.addComponent(UITransform);
    rectangle=node.addComponent(Sprite);rectangle.sizeMode=Sprite.SizeMode.CUSTOM;
    if(!this.semanticFrame){this.semanticFrame=new SpriteFrame();this.semanticFrame.packable=false;this.semanticFrame.texture=builtinResMgr.get<Texture2D>('white-texture');}
    rectangle.spriteFrame=this.semanticFrame;rectangle.fillType=Sprite.FillType.HORIZONTAL;rectangle.fillStart=0;rectangle.type=Sprite.Type.FILLED;
   }
   rectangle.node.active=true;
   const size=parent.node.getComponent(UITransform)!,target=rectangle.node.getComponent(UITransform)!;
   if(target.width!==size.width||target.height!==size.height)target.setContentSize(size.width,size.height);
   rectangle.color=this.color(role);
   if(rectangle.fillRange!==fraction)rectangle.fillRange=fraction;
   return;
  }
  if(rectangle)rectangle.node.active=false;
  if(!fill){const node=new Node('SemanticBarFill');node.layer=parent.node.layer;parent.node.addChild(node);if(rectangle)node.setSiblingIndex(rectangle.node.getSiblingIndex());const size=parent.node.getComponent(UITransform)!;node.addComponent(UITransform).setContentSize(size.width,size.height);fill=node.addComponent(CompactGraphics);}
  fill.node.active=true;
  const stamp=`${role}:${fraction}`,data=fill as Graphics&{feedbackStamp?:string};
  if(data.feedbackStamp!==stamp){data.feedbackStamp=stamp;const size=parent.node.getComponent(UITransform)!;fill.clear();this.ink(fill,role);fill.rect(-size.width/2,-size.height/2,size.width*fraction,size.height);fill.fill();}
 }
}

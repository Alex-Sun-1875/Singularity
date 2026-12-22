import {builtinResMgr,Color,EffectAsset,Label,Material,Node,Sprite,SpriteFrame,Texture2D,UIOpacity,Vec4} from 'cc';
import type {Hud} from '../../app/Hud';
import {rewardText} from '../../shared/i18n/RewardText';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import type {TreasureDie} from '../../treasure/runtime/TreasureDie';
import {D20Reveal} from './D20Motion';

export type PerfectFace={holder:Node;die:TreasureDie};
export type PerfectCaption={parent:Node;x:number;y:number;size:number};

/** One clock, caption and material per throw, even if several chests retain 20. */
export class D20Perfect {
 private readonly opacity:UIOpacity;
 private material?:Material;
 private frame?:SpriteFrame;
 private readonly lights:Node[]=[];
 private readonly params=new Vec4();
 private readonly mini:boolean;
 private readonly lucky:boolean;
 private done=false;

 constructor(private readonly hud:Hud,private readonly faces:PerfectFace[],caption:PerfectCaption,
             mini:boolean,lucky:boolean,readonly start:number){
  this.mini=mini;this.lucky=lucky;
  const {parent,x,y,size}=caption;
  const label=hud.text(parent,rewardText.perfect,x,y,5*size,size,new Color(255,226,161),1.45*size);
  label.node.name='D20Perfect';label.horizontalAlign=Label.HorizontalAlign.CENTER;
  label.enableWrapText=false;label.spacingX=size*.11;applyRpgFont(label);
  this.opacity=label.node.addComponent(UIOpacity);this.opacity.opacity=0;
 }
 attach(effect:EffectAsset){
  if(this.material)return;
  const {mini,lucky,faces,hud}=this;
  const w=mini?122:158,h=mini?95:lucky?90:99;
  this.material=new Material();this.material.initialize({effectAsset:effect});
  this.material.setProperty('light',this.params);
  this.material.setProperty('extent',new Vec4(w,h,mini?92:99,mini&&lucky?103:lucky||mini?92:88));
  this.frame=new SpriteFrame();this.frame.packable=false;
  this.frame.texture=builtinResMgr.get<Texture2D>('white-texture');
  for(const {holder,die} of faces){
   const scale=die.radius/75.555;
   const node=hud.node('D20PerfectLight',holder,0,die.settledBottom+die.radius*.983,2*w*scale,2*h*scale);
   node.active=this.params.x>0;node.setSiblingIndex(0);
   const sprite=node.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;
   sprite.spriteFrame=this.frame;sprite.customMaterial=this.material;
   this.lights.push(node);
  }
 }
 get complete(){return this.done;}
 draw(age:number){
  if(age<0||this.done)return;
  const f=D20Reveal.frame(age);
  this.opacity.opacity=Math.round(255*f.caption);
  for(const light of this.lights)light.active=true;
  this.params.set(f.glow*(this.lucky?.89:1)*(this.mini?1.06:1),-5*Math.PI/6+2*Math.PI*f.phase,
   f.spark*(this.mini?.68:.93),f.caption*(this.lucky?.39:.61));
  this.material?.setProperty('light',this.params);
  this.done=age>=D20Reveal.end;
 }
 destroy(){
  for(const light of this.lights)light.destroy();
  this.opacity.node.destroy();this.material?.destroy();this.frame?.destroy();
 }
}

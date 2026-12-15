import {BlockInputEvents,Color,Label,Node,sys} from 'cc';
import type {Hud} from '../../app/Hud';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldMenuButton} from '../../shared/ui/GoldMenuButton';
import {GoldPanelShell} from '../../shared/ui/GoldPanelShell';
import {applyRpgFont} from '../../shared/ui/RpgFont';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {EQUIPMENT} from '../../equipment/data/Equipment';
import {STAR_BRACERS} from '../../equipment/data/FieldQuestEquipment';
import {equipmentTypeName} from '../../equipment/runtime/EquipmentPresentation';
import {mountHomewardRing} from '../../equipment/runtime/HomewardRingDisplay';
import {HIGHLAND_PATROL_RECIPE_ROUNDS,type HighlandPatrol} from '../../chapters/chapter-02/common/HighlandPatrol';
import {HIGHLAND_BLUEPRINT_PIECES} from '../../chapters/chapter-02/data/HighlandBlueprints';
import {highlandErrandText as T} from '../../chapters/chapter-02/locales/HighlandErrandText';

const FILLED=F.color('state.selected'),TRACK=new Color(72,60,45);
const MATERIALS=[
 {label:'forgeBlueprint',icon:'prep-stat-plan-v5',source:'forgeTreasure'},
 {label:'forgeIron',icon:'rpg-forge-iron-v7',source:'forgeHunt'},
 {label:'forgeFittings',icon:'fittings',source:'forgeHunt'},
 {label:'forgeCore',icon:'core',source:'forgeHunt'},
] as const;

function drawMaterialIcon(hud:Hud,row:Node,icon:typeof MATERIALS[number]['icon'],x:number,u:number):void {
 if(icon!=='fittings'&&icon!=='core'){
  UiSkin.asset(row,icon,25*u,25*u,false).node.setPosition(x,0);return;
 }
 const g=hud.node('MaterialIcon:'+icon,row,x,0,23*u,23*u).addComponent(CompactGraphics);
 g.strokeColor=C.gold;g.lineWidth=1.05*u;
 if(icon==='fittings'){
  g.roundRect(-8*u,-6*u,16*u,12*u,2*u);
  g.moveTo(-5*u,-2*u);g.lineTo(-u,2*u);g.lineTo(u,-2*u);g.lineTo(5*u,2*u);
  g.circle(-5*u,3*u,.55*u);g.circle(5*u,-3*u,.55*u);
 }else{
  g.moveTo(0,9*u);g.lineTo(7*u,4*u);g.lineTo(6*u,-5*u);
  g.lineTo(0,-8*u);g.lineTo(-6*u,-5*u);g.lineTo(-7*u,4*u);g.close();
  g.moveTo(1*u,5*u);g.lineTo(-3*u,-u);g.lineTo(0,-4*u);g.lineTo(3*u,-u);g.close();
 }
 g.stroke();
}

export function showHomewardRingForge(hud:Hud,view:NonNullable<ReturnType<HighlandPatrol['forgeView']>>,options:readonly {id:string;label:string}[]){
 hud.clearModal();
 const u=hud.uiUnit,safe=sys.getSafeAreaRect(false),left=Math.max(0,safe.x),right=Math.min(hud.width,safe.x+safe.width);
 const bottom=Math.max(0,safe.y),top=Math.min(hud.height,safe.y+safe.height);
 const width=Math.min(686*u,right-left-24*u),height=Math.min(338*u,top-bottom-20*u);
 const overlay=hud.node('HomewardRingForgeOverlay',hud.modal,0,0,hud.width,hud.height);
 overlay.addComponent(BlockInputEvents);
 const shade=overlay.addComponent(CompactGraphics);
 shade.fillColor=new Color(12,10,8,181);
 shade.rect(-hud.width/2,-hud.height/2,hud.width,hud.height);shade.fill();
 const panel=hud.node('HomewardRingForge',overlay,(left+right-hud.width)/2,(top+bottom-hud.height)/2,width,height);
 const shell=panel.addComponent(GoldPanelShell);
 shell.configure({title:T('forgeTitle'),width,height,hit:48*u,unit:u,mobile:hud.touchTargetSize>=48,titleRuleY:56*u,
  viewport:hud,fill:C.panel,dismissAction:'choice:leave'},action=>hud.actions.click(action));

 const label=(parent:Node,name:string,value:string,x:number,y:number,w:number,size:number,color=C.ink,align=Label.HorizontalAlign.LEFT)=>{
  const text=hud.text(parent,value,x,y,w,size*u,color,size*1.45*u);
  text.node.name=name;text.enableWrapText=false;text.horizontalAlign=align;applyRpgFont(text);return text;
 };
 const item=EQUIPMENT[STAR_BRACERS],bodyTop=height/2-68*u,bodyBottom=-height/2+13*u;
 const bodyHeight=bodyTop-bodyBottom,heroWidth=(width-58*u)*.41,heroX=-width/2+19*u+heroWidth/2;
 const artHeight=bodyHeight-68*u;
 if(!view.done){
  const mark=UiSkin.asset(panel,'prep-stat-plan-v5',Math.min(heroWidth,artHeight)*.72,Math.min(heroWidth,artHeight)*.72,false);
  mark.node.setPosition(heroX,bodyTop-artHeight/2);
 }else mountHomewardRing(panel,item,heroX,bodyTop-artHeight/2,heroWidth,artHeight,u);
 label(panel,'HomewardRingKind',view.done?`${item.quality} · ${equipmentTypeName(item)} · Lv${item.requiredLevel}`:T('forgeBlueprint'),heroX,bodyBottom+52*u,heroWidth,12,C.gold,Label.HorizontalAlign.CENTER);
 label(panel,'HomewardRingName',view.done?item.name:T('patrolArtifact'),heroX,bodyBottom+29*u,heroWidth,23,C.goldLight,Label.HorizontalAlign.CENTER);
 label(panel,'HomewardRingStats',view.done?`生命 +${item.maxHp}      护甲 +${item.armor}`:`${view.blueprints} / ${HIGHLAND_BLUEPRINT_PIECES.length}`,heroX,bodyBottom+6*u,heroWidth,12,C.ink,Label.HorizontalAlign.CENTER);

 const inset=heroX+heroWidth/2+20*u,contentWidth=width/2-19*u-inset,contentX=inset+contentWidth/2;
 const content=hud.node('HomewardRingRecipe',panel,contentX,(bodyTop+bodyBottom)/2,contentWidth,bodyHeight);
 const leftX=-contentWidth/2,contentTop=bodyHeight/2,contentBottom=-contentTop,hit=48*u;
 const rowHeight=(bodyHeight-79*u)/MATERIALS.length,counts=[view.blueprints,...view.counts];
 if(view.done){
  label(content,'HomewardRingForgeComplete',T('forgeDone'),0,0,contentWidth,22,FILLED,Label.HorizontalAlign.CENTER);
  return;
 }
 label(content,'HomewardRingRecipeTitle',T('forgeRecipe'),0,contentTop-9*u,contentWidth,16,C.goldLight);
 MATERIALS.forEach((material,i)=>{
  const need=i===0?HIGHLAND_BLUEPRINT_PIECES.length:HIGHLAND_PATROL_RECIPE_ROUNDS,have=counts[i],full=have>=need;
  const row=hud.node('HomewardRingMaterial:'+material.label,content,0,contentTop-24*u-(i+.5)*rowHeight,contentWidth,rowHeight-4*u);
  const g=row.addComponent(CompactGraphics),halfH=(rowHeight-4*u)/2;
  g.fillColor=i===0?new Color(38,43,35):new Color(39,31,23);
  g.roundRect(leftX,-halfH,contentWidth,2*halfH,4*u);g.fill();
  drawMaterialIcon(hud,row,material.icon,leftX+21*u,u);
  const nameWidth=contentWidth*.41;
  label(row,'MaterialName',T(material.label),leftX+42*u+nameWidth/2,0,nameWidth,14);
  const sourceWidth=contentWidth*.20;
  label(row,'MaterialSource',T(material.source),leftX+contentWidth*.53,0,sourceWidth,11.5,C.muted);
  const countWidth=contentWidth*.24,countX=contentWidth/2-12*u-countWidth/2;
  label(row,'MaterialCount',`${have} / ${need}`,countX,4*u,countWidth,13.5,full?FILLED:C.goldLight,Label.HorizontalAlign.RIGHT);
  const trackW=Math.min(countWidth,72*u),trackX=contentWidth/2-12*u-trackW;
  g.fillColor=TRACK;g.rect(trackX,-9*u,trackW,2*u);g.fill();
  if(have>0){g.fillColor=full?FILLED:C.gold;g.rect(trackX,-9*u,trackW*Math.min(1,have/need),2*u);g.fill();}
 });

 const lead=options.find(option=>option.id==='blueprint'),action=options.some(option=>option.id==='craft')?'choice:craft':'forge:unavailable';
 const button=(name:string,value:string,x:number,w:number,enabled:boolean,primary:boolean)=>{
  const node=hud.node(name,content,x,contentBottom+hit/2,w,hit);
  node.addComponent(GoldMenuButton).configure({label:value,width:w,height:hit,unit:u,visualHeight:37*u,fontSize:14*u,
   skin:primary?'rpg-button-gold-v3':'rpg-button-dark-v3',ink:primary?C.dark:C.ink,disabled:!enabled},()=>hud.actions.click(name));
 };
 const leadWidth=lead?(contentWidth-9*u)*.47:0,craftWidth=contentWidth-leadWidth-(lead?9*u:0);
 if(lead)button('choice:blueprint',lead.label,leftX+leadWidth/2,leadWidth,true,false);
 button(action,T(view.ready?'forgeAction':'forgeMissing'),(contentWidth-craftWidth)/2,craftWidth,view.ready,view.ready);
}

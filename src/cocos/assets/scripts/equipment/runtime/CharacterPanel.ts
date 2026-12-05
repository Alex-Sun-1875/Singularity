import {Label} from 'cc';
import type {Hud} from '../../app/Hud';
import {HAIRSTYLE_ICONS,headgearHidden} from '../../actors/runtime/Hairstyles';
import {preparationText as pt} from '../../progression/locales';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldPanelToggle} from '../../shared/ui/GoldPanelToggle';
import {PreparationSkin} from '../../shared/ui/PreparationSkin';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import type {GameSession} from '../../core/GameSession';

export function renderAppearancePanel(hud:Hud,game:GameSession){
 const ui=new RpgPanel(hud,game,'appearance','AppearancePanel',true,undefined,false);
 const u=ui.scale,gap=ui.gap,height=ui.bodyHeight-gap,width=ui.width-4*gap;
 const stageW=width*.54,stageX=(stageW-width)/2;
 const optionsW=width-stageW-gap,optionsX=(stageW+gap)/2;
 const stageH=height-ui.hit-gap;
 const stageY=ui.bodyY+(height-stageH)/2;
 PreparationSkin.characterStage(ui,ui.panel,stageX,stageY,stageW/u,stageH/u);

 const options=hud.node('AppearanceOptions',ui.panel,optionsX,stageY,optionsW,stageH);
 const styles=hud.hairstyles;
 if(!styles.length){
  const empty=ui.text(options,pt('appearance.noStyles'),0,0,optionsW,ui.hit,C.muted);
  empty.horizontalAlign=Label.HorizontalAlign.CENTER;
 }else{
  const square=Math.min(112*u,(optionsW-gap)/2,(stageH-gap)/2),pitch=square+gap;
  const iconSize=square-gap,pixel=ui.logicalPixel;
  styles.forEach((style,index)=>{
   const x=(index%2-.5)*pitch,y=(.5-Math.floor(index/2))*pitch;
   const button=ui.button(options,'',x,y,square,'hairstyle:'+style.id,true,false,square,undefined,'catalog');
   const image=HAIRSTYLE_ICONS[style.id];
   if(image)UiSkin.sprite(button,image,iconSize,iconSize);
   const outline=button.addComponent(CompactGraphics);
   outline.strokeColor=style.selected?F.color('selection.highlight'):C.line;
   outline.lineWidth=(style.selected?2:1)*pixel;
   const edge=square/2-outline.lineWidth/2;
   outline.roundRect(-edge,-edge,2*edge,2*edge,4*pixel);
   outline.stroke();
   if(style.selected){
    outline.moveTo(edge-16*pixel,edge-12*pixel);
    outline.lineTo(edge-12*pixel,edge-16*pixel);
    outline.lineTo(edge-5*pixel,edge-8*pixel);
    outline.stroke();
   }
  });
 }

 const toggleW=54*u,toggleH=24*u,captionW=7*ui.font;
 const headgearW=captionW+gap+toggleW;
 const headgear=ui.button(ui.panel,'',stageX,ui.bodyY-height/2+ui.hit/2,headgearW,'appearance:headgear-toggle',true,false,ui.hit,undefined,'catalog');
 ui.text(headgear,pt('appearance.headgear'),(captionW-headgearW)/2,0,captionW,ui.hit,C.ink).enableWrapText=false;
 const track=hud.node('AppearanceHeadgearSwitch',headgear,(headgearW-toggleW)/2,0,toggleW,toggleH);
 track.addComponent(GoldPanelToggle).configure({width:toggleW,height:toggleH,on:!headgearHidden(),unit:u});
}

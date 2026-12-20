import {Label} from 'cc';
import type {Hud} from '../../app/Hud';
import {HAIRSTYLE_ICONS,headgearHidden} from '../../actors/runtime/Hairstyles';
import {preparationText as pt} from '../../progression/locales';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {GoldPanelToggle} from '../../shared/ui/GoldPanelToggle';
import {PreparationControls} from '../../shared/ui/PreparationControls';
import {hairstyleCardArt,PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {UI_SETTINGS_REFERENCE as R} from '../../shared/ui/UiChrome';
import {PreparationSkin} from '../../shared/ui/PreparationSkin';
import {RpgPanel} from '../../shared/ui/RpgPanel';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import type {GameSession} from '../../core/GameSession';

export function renderAppearancePanel(hud:Hud,game:GameSession){
 const ui=new RpgPanel(hud,game,'appearance','AppearancePanel',true);
 const u=ui.scale,unit=Math.max(ui.logicalPixel,u),gap=ui.gap,height=ui.bodyHeight-gap,width=ui.width-4*gap;
 const stageW=width*.49,stageX=(stageW-width)/2;
 const optionsW=width-stageW-2*gap,optionsX=(stageW+2*gap)/2;
 const styles=hud.hairstyles,selected=styles.find(style=>style.selected);
 PreparationSkin.characterStage(ui,ui.panel,stageX,ui.bodyY,stageW/u,height/u);

 const nameWidth=Math.min(stageW,230*unit);
 ui.button(ui.panel,game.heroName+'  ·  '+pt('name.edit'),stageX,ui.bodyY-(height-ui.hit)/2,nameWidth,'name:edit',true,false,ui.hit);
 const options=hud.node('AppearanceOptions',ui.panel,optionsX,ui.bodyY,optionsW,height);
 const headerH=36*unit,titleY=(height-headerH)/2;
 const title=ui.text(options,pt('appearance.hair'),0,titleY,100*unit,headerH,C.ink,20*unit);
 title.horizontalAlign=Label.HorizontalAlign.CENTER;
 const lineW=optionsW/2-44*unit;
 for(const side of [-1,1])PreparationSkin.rule(ui,options,side*(optionsW-lineW)/2,titleY,lineW/u);
 if(!styles.length){
  const empty=ui.text(options,pt('appearance.noStyles'),0,0,optionsW,ui.hit,C.muted);
  empty.horizontalAlign=Label.HorizontalAlign.CENTER;
 }else{
  const columns=optionsW>=272*unit?2:1,rows=Math.ceil(styles.length/columns);
  const viewH=height-headerH-gap,cardH=Math.max(68*unit,(viewH-gap)/2),cardW=(optionsW-gap*(columns-1))/columns;
  const list=ui.scroll(options,0,(viewH-height)/2,optionsW,viewH,rows*(cardH+gap)-gap);
  const iconSize=Math.min(cardH-6*unit,cardW*.53);
  styles.forEach((style,index)=>{
   const x=(index%columns-(columns-1)/2)*(cardW+gap),y=-cardH/2-Math.floor(index/columns)*(cardH+gap);
   const button=ui.button(list,'',x,y,cardW,'hairstyle:'+style.id,true,false,cardH,undefined,'catalog');
   PreparationControls.skillRowBackground(ui,button,cardW/u,cardH/u,style.selected);
   if(HAIRSTYLE_ICONS[style.id]){
    const k=iconSize/70,left=-cardW/2+4*unit,top=cardH/2-3*unit;
    UiSkin.asset(button,hairstyleCardArt(style.id),70*k,68*k,false).node.setPosition(left+35*k,-top+34*k);
   }
   const name=ui.text(button,style.label.replace(/^银白/,''),iconSize/2,0,cardW-iconSize-12*unit,28*unit,style.selected?F.color('state.selected'):C.ink,D.typography.rowTitle*unit);
   name.horizontalAlign=Label.HorizontalAlign.CENTER;name.enableWrapText=false;name.overflow=Label.Overflow.SHRINK;
   if(style.selected){
    const tick=hud.node('SelectedHairstyle',button,0,0,cardW,cardH).addComponent(CompactGraphics),right=cardW/2-9*unit,top=cardH/2-9*unit;
    tick.strokeColor=F.color('selection.highlight');tick.lineWidth=2*unit;
    tick.moveTo(right-11*unit,top-4*unit);tick.lineTo(right-7*unit,top-8*unit);tick.lineTo(right,top);tick.stroke();
   }
  });
 }

 const scale=R.mobileWidth/R.width*unit,toggleW=R.toggleWidth*scale,toggleH=R.toggleHeight*scale;
 const headgearW=6*D.typography.footer*unit+2*gap+toggleW,right=ui.width/2-D.footer.rightInset*u;
 const status=selected?[selected.label,selected.description].filter(Boolean).join(' · '):pt('hero',{name:game.heroName,level:game.state.progression.level});
 ui.footer(status,[],undefined,{center:{left:right-headgearW-gap,right}});
 const headgear=ui.button(ui.panel,'',right-headgearW/2,ui.footerY,headgearW,'appearance:headgear-toggle',true,false,ui.hit,undefined,'catalog');
 const label=ui.text(headgear,pt('appearance.headgear'),-(gap+toggleW)/2,0,headgearW-toggleW-gap,ui.hit,C.ink,D.typography.footer*unit);
 label.enableWrapText=false;label.horizontalAlign=Label.HorizontalAlign.CENTER;
 const track=hud.node('AppearanceHeadgearSwitch',headgear,(headgearW-toggleW)/2,0,toggleW,toggleH);
 track.addComponent(GoldPanelToggle).configure({width:toggleW,height:toggleH,on:!headgearHidden(),variant:'settings'});
}

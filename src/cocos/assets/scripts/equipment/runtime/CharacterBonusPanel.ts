import {BlockInputEvents,Label,UITransform} from 'cc';
import type {RpgPanel} from '../../shared/ui/RpgPanel';
import {GoldPanelHeader} from '../../shared/ui/GoldPanelHeader';
import {UiSkin} from '../../shared/ui/UiSkin';
import {UI_COLORS as C} from '../../shared/ui/UiTheme';
import {FeedbackView as F} from '../../shared/ui/FeedbackView';
import {PreparationSkin as P} from '../../shared/ui/PreparationSkin';
import {PREPARATION_DESIGN as D} from '../../shared/ui/PreparationTheme';
import {preparationText as t} from '../../progression/locales';
import {percent,type BonusDetail} from '../common/CharacterStats';
import {equipmentOverlay} from './EquipmentPropertyCard';

export function showCharacterBonuses(ui:RpgPanel,details:BonusDetail[]){
 const {hud,hit,gap}=ui,unit=hit/D.interaction.hitLogical;
 const {layer,close}=equipmentOverlay(ui,'CharacterBonus');
 const center=layer.getComponent(UITransform)!.convertToNodeSpaceAR(ui.panel.worldPosition);
 const width=Math.min(ui.width-2*gap,350*unit),inner=width-36*unit;
 const pitch=47*unit,header=hit+2*unit,foot=33*unit,content=details.length*pitch;
 const height=Math.min(ui.height-2*gap,header+content+foot),body=height-header-foot;
 const card=hud.node('CharacterBonusCard',layer,center.x,center.y,width,height);
 card.addComponent(BlockInputEvents);
 UiSkin.panel(card,width,height,C.background,'panel',false,D.frame.pixelScaleLogical*unit*.78);
 const top=height/2-header;
 const text=(value:string,y:number,size:number,color=C.ink)=>{
  const l=ui.text(card,value,0,y,inner,22*unit,color,size*unit);
  l.enableWrapText=false;l.overflow=Label.Overflow.SHRINK;l.horizontalAlign=Label.HorizontalAlign.CENTER;
 };
 text(t('sheet.breakdown'),top+header/2,18,C.goldLight);
 GoldPanelHeader.attach(card,{width,unit,hit,centerY:top+header/2,viewport:hud,action:'character:close-bonuses'},close);
 P.rule(ui,card,0,top,inner/ui.scale);
 const rows=ui.scroll(card,0,top-body/2,inner,body,content);
 rows.name='CharacterBonusRows';
 const cell=(value:string,x:number,y:number,w:number,sz:number,align:Label['horizontalAlign'],color=C.ink)=>{
  const label=ui.text(rows,value,x,y,w,19*unit,color,sz*unit);
  label.enableWrapText=false;label.overflow=Label.Overflow.SHRINK;label.horizontalAlign=align;
 };
 const {LEFT,CENTER,RIGHT}=Label.HorizontalAlign;
 const source=(key:'sheet.self'|'sheet.gear'|'sheet.spirit',value:number)=>t(key)+' '+(value?percent(value):'—');
 details.forEach(({name,innate,gear,spirit,total},i)=>{
  const y=-i*pitch;
  if(i)P.rule(ui,rows,0,y,inner/ui.scale);
  cell(name,-inner/4,y-13*unit,inner/2,15,LEFT);
  cell(percent(total),inner/4,y-13*unit,inner/2,15,RIGHT,C.goldLight);
  const line=y-32*unit,third=inner/3;
  if(innate!==undefined)cell(source('sheet.self',innate),-third,line,third,12.5,LEFT,C.muted);
  cell(source('sheet.gear',gear),innate===undefined?-third:0,line,third,12.5,innate===undefined?LEFT:CENTER,C.muted);
  cell(source('sheet.spirit',spirit),third,line,third,12.5,RIGHT,C.muted);
 });
 P.rule(ui,card,0,top-body,inner/ui.scale);
 text(t('sheet.note'),top-body-foot/2+2*unit,12.5,F.color(D.colorRoles.selected));
}

import {EditBox,Label,Node,UITransform} from 'cc';
import type {Hud} from '../../app/Hud';
import {CompactGraphics} from './CompactGraphics';
import {UI_GOLD_PANEL_CONTENT as CONTENT} from './UiChrome';
import {UI_COLORS as C} from './UiTheme';
import {applyRpgFont} from './RpgFont';

export function goldTextField(hud:Hud,panel:Node,id:string,inputY:number,fieldWidth:number,hit:number,u:number,font:number,value:string,placeholder:string){
 const line=font*1.5;
 const field=hud.node(id+'Field',panel,0,inputY,fieldWidth,hit),inputWidth=fieldWidth-2*CONTENT.iconGap*u,input=hud.node(id+'Input',field,0,0,inputWidth,hit);
 // EditBox owns a background Sprite on its host; keep the field face on a child
 // so two UI renderers never compete for that host's render component.
 const bg=hud.node(id+'FieldFace',field,0,0,fieldWidth,hit).addComponent(CompactGraphics);
 bg.node.setSiblingIndex(0);
 bg.fillColor=C.button;bg.roundRect(-fieldWidth/2,-hit/2,fieldWidth,hit,6*u);bg.fill();bg.strokeColor=C.gold;bg.lineWidth=u;bg.roundRect(-fieldWidth/2,-hit/2,fieldWidth,hit,6*u);bg.stroke();
 // Configure the mode before onLoad creates the platform keyboard.
 input.active=false;
 const edit=input.addComponent(EditBox);edit.inputMode=EditBox.InputMode.SINGLE_LINE;edit.inputFlag=EditBox.InputFlag.DEFAULT;edit.returnType=EditBox.KeyboardReturnType.DONE;edit.maxLength=64;
 input.active=true;
 field.on(Node.EventType.TOUCH_END,()=>edit.focus());
 edit.textLabel??=hud.text(input,'',0,0,inputWidth-4,font,C.ink,hit);
 edit.placeholderLabel??=hud.text(input,'',0,0,inputWidth-4,font,C.muted,hit);
 for(const label of [edit.textLabel,edit.placeholderLabel]){
  // The engine places EditBox labels at the upper-left corner. Its editor prefab
  // supplies this anchor, whereas dynamically-created Label nodes default to .5/.5.
  const transform=label.node.getComponent(UITransform)!;transform.setAnchorPoint(0,1);transform.setContentSize(inputWidth-4,hit);label.node.setPosition(-inputWidth/2+2,hit/2);
  label.fontSize=font;label.lineHeight=line;label.color=label===edit.textLabel?C.ink:C.muted;label.horizontalAlign=Label.HorizontalAlign.LEFT;label.verticalAlign=Label.VerticalAlign.CENTER;label.enableWrapText=false;label.overflow=Label.Overflow.CLAMP;applyRpgFont(label);
 }
 edit.string=value;edit.placeholder=placeholder;
 return edit;
}

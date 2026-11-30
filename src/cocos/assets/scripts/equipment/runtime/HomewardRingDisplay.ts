import {Color,Node,UITransform} from 'cc';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import type {ItemDef} from '../data/Equipment';
import {EquipmentArt} from './EquipmentArt';

/** The engraved compass and the item sprite share the same inset in both views. */
export function mountHomewardRing(parent:Node,item:ItemDef,x:number,y:number,width:number,height:number,unit:number):Node {
 const well=new Node('HomewardRingDisplay');well.layer=parent.layer;parent.addChild(well);
 well.setPosition(x,y);well.addComponent(UITransform).setContentSize(width,height);
 const g=well.addComponent(CompactGraphics),w=width/2,h=height/2;
 g.fillColor=new Color(23,20,16);g.rect(-w,-h,width,height);g.fill();
 const radius=Math.min(h*.83,w*.71);
 for(let i=16;i>=1;i--){
  g.fillColor=new Color(32,104,97,8);
  g.circle(0,0,radius*(.23+i*.059));g.fill();
 }
 g.strokeColor=new Color(134,115,74,123);g.lineWidth=.7*unit;
 g.circle(0,0,radius);g.circle(0,0,radius*.84);
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,s=Math.sin(angle),c=Math.cos(angle),inner=radius*(i%4===0?.88:.94);
  g.moveTo(inner*c,inner*s);g.lineTo(radius*c,radius*s);
 }
 g.stroke();
 g.strokeColor=new Color(112,87,54,180);
 g.rect(-w+.5*unit,-h+.5*unit,width-unit,height-unit);g.stroke();
 const size=Math.min(width*.94,height*1.06);
 EquipmentArt.rawIcon(well,item,size,size,true);
 return well;
}

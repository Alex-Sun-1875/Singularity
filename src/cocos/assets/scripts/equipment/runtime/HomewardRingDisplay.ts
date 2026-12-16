import {Color,Node,UITransform} from 'cc';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';
import type {ItemDef} from '../../data/equipment/Equipment';
import {EquipmentArt} from './EquipmentArt';

/** The engraved compass and the item sprite share the same inset in both views. */
export function mountHomewardRing(parent:Node,item:ItemDef,x:number,y:number,width:number,height:number,unit:number):Node {
 const well=new Node('HomewardRingDisplay');well.layer=parent.layer;parent.addChild(well);
 well.setPosition(x,y);well.addComponent(UITransform).setContentSize(width,height);
 const g=well.addComponent(CompactGraphics),w=width/2,h=height/2;
 g.fillColor=new Color(23,20,16);g.rect(-w,-h,width,height);g.fill();
 g.strokeColor=new Color(112,87,54,180);
 g.rect(-w+.5*unit,-h+.5*unit,width-unit,height-unit);g.stroke();
 const size=Math.min(width*.94,height*1.06);
 EquipmentArt.rawIcon(well,item,size,size);
 return well;
}

import {_decorator,UIRenderer} from 'cc';
import {CompactGraphics} from '../../shared/ui/CompactGraphics';

const {ccclass}=_decorator;
type Batcher=Parameters<UIRenderer['fillBuffers']>[0];

@ccclass('RetainedEnemyHeadSkin')
export class EnemyHeadSkin extends CompactGraphics {
 retained=false;
 protected _render(render:Batcher):void {if(!this.retained)super._render(render);}
}

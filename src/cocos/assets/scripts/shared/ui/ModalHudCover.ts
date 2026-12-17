import {_decorator,Component,Node} from 'cc';
import type {Hud} from '../../app/Hud';

/** Restore exactly the gameplay layers that were visible when this modal opened. */
@_decorator.ccclass('ModalHudCover')
export class ModalHudCover extends Component {
 protected hud:Hud;
 private hidden=new Map<Node,boolean>();
 protected released=false;
 concealHud(hud:Hud){
  this.hud=hud;hud.modalDisposers.add(this.release);this.conceal();
 }
 private conceal(){
  for(const child of this.hud.root.children){
   if(!this.hud.isGameplayLayer(child))continue;
   if(!this.hidden.has(child))this.hidden.set(child,child.active);
   child.active=false;
  }
 }
 lateUpdate(){if(!this.released)this.conceal();}
 private release=()=>{if(this.released)return;this.released=true;this.enabled=false;for(const [node,active]of this.hidden)if(node.isValid)node.active=active;this.hidden.clear();this.hud?.modalDisposers.delete(this.release);};
 onDestroy(){this.release();}
}

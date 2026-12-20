import type {Node,Texture2D} from 'cc';
import {TexturedVfxMesh} from './TexturedVfxMesh';

export const MAX_VERTICES=1536;

/** One retained texture and one dynamic draw batch for overlapping marks from that atlas. */
export class BossGroundMesh extends TexturedVfxMesh {
 constructor(parent:Node,texture:Texture2D,owner:string,priority=-1){
  super(parent,texture,'BossGroundEffects:'+owner,priority,MAX_VERTICES);
 }
}

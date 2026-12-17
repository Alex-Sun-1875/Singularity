import type {Point} from '../../core/Contracts';

// VS15 requests a text glyph for the four diagonals that phones can render as emoji.
const ARROWS=['↑','↗\uFE0E','→','↘\uFE0E','↓','↙\uFE0E','←','↖\uFE0E'] as const;

export function directionArrow(from:Point,target:Point,view:{right:Point;up:Point}):string {
 const dx=target.x-from.x,dz=target.z-from.z,{right,up}=view;
 const angle=Math.atan2(dx*right.x+dz*right.z,dx*up.x+dz*up.z);
 return ARROWS[(Math.round(angle/(Math.PI/4))+8)%8];
}

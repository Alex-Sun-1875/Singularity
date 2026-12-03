import type {ExitDef,Point} from '../../core/Contracts';

/** At walking speed, touching a door from the side or backing away must keep
 * the walker in the same room. The reciprocal gate faces the opposite way. */
export function crossedDoor(exits:readonly ExitDef[],fromX:number,fromZ:number,after:Point):ExitDef|undefined{
 const dx=after.x-fromX,dz=after.z-fromZ;
 if(!dx&&!dz)return;
 for(const exit of exits){
  const door=exit.doorway;if(!door)continue;
  const {threshold:t,direction:n}=door,advance=dx*n.x+dz*n.z;
  const beyond=(after.x-t.x)*n.x+(after.z-t.z)*n.z;
  if(advance<=0||beyond<0||beyond>advance+.045)continue;
  if(Math.abs((after.x-t.x)*n.z-(after.z-t.z)*n.x)<.93)return exit;
 }
}

import type {AreaDef} from '../../core/Contracts';

export type PassageKind='cavern'|'mine'|'residence'|'workshop'|'prison'|'daylight';
interface PassageWall {kind:PassageKind; x:number; z:number; yaw:0|90|180|270; scale:number}

// Place one full-height bay near the local start and one beside the entrance
// from the preceding part of the story. The model's front faces local +Z.
export const UNDERCITY_PASSAGES:Partial<Record<string,PassageWall[]>>={
 'U1-01':[{kind:'mine',x:5.5,z:-16.5,yaw:0,scale:1},{kind:'mine',x:-5,z:-47,yaw:90,scale:0.7}],
 'U1-02':[{kind:'cavern',x:4,z:-16.5,yaw:0,scale:1},{kind:'cavern',x:53.56,z:2.83,yaw:90,scale:0.8}],
 'U1-03':[{kind:'mine',x:-6,z:-10,yaw:90,scale:1},{kind:'mine',x:-60.9,z:-5.59,yaw:0,scale:0.7}],
 'U1-04':[{kind:'residence',x:4,z:-17,yaw:0,scale:1},{kind:'residence',x:-62.55,z:-5.09,yaw:0,scale:0.72}],
 'U1-05':[{kind:'prison',x:3.5,z:-17,yaw:0,scale:1},{kind:'prison',x:-71.3,z:4.42,yaw:0,scale:0.55}],
 'U1-06':[{kind:'prison',x:-6.5,z:-40,yaw:90,scale:1},{kind:'prison',x:1.15,z:51.9,yaw:0,scale:0.63}],
 'U1-07':[{kind:'workshop',x:-5.5,z:-37.5,yaw:90,scale:1},{kind:'mine',x:-62,z:-24.5,yaw:0,scale:0.7}],
 'U1-08':[{kind:'workshop',x:3.5,z:-45,yaw:0,scale:1},{kind:'workshop',x:3,z:53,yaw:90,scale:0.55}],
 'U1-09':[{kind:'mine',x:4,z:-45,yaw:0,scale:1},{kind:'mine',x:-16,z:53.5,yaw:0,scale:0.7}],
 'U1-10':[{kind:'daylight',x:4,z:-45,yaw:0,scale:1},{kind:'daylight',x:-62.8,z:-5.5,yaw:0,scale:0.72}],
};

export function installUndercityPassages(areas:Record<string,AreaDef>){
 for(const [id,walls] of Object.entries(UNDERCITY_PASSAGES)){
  for(const wall of walls??[]){
   const alongZ=wall.yaw===90||wall.yaw===270;
   areas[id].obstacles.push({kind:'building',x:wall.x,z:wall.z,width:(alongZ?3:8)*wall.scale,depth:(alongZ?8:3)*wall.scale,height:5.2*wall.scale});
  }
 }
}

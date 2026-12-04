import {building,obstacle} from './AreaDefinitions';

// Homes share a lane with the public buildings. Granaries face the fields,
// and market awnings occupy the edges of the square and the bridge approach.
const homes=[
 [-42,-11,7,6,180],[-32,-9,6,5,0],[-17,-29,7,6,180],[-51,-38,7,6,180],
 [-47,14,7,6,0],[-19,30,6,6,0],[-26,49,7,6,0],[-11,60,6,5,0],
 [30,11,7,5,0],[46,14,6,6,0],[54,30,8,6,0],[53,-13,7,5,180],
 [33,-48,7,6,180],[-17,-50,7,6,180],
 [-38,66,8,6,0],[-26,68,7,5,0],[-15,68,7,5,0],
 [43,65,7,6,0],[57,53,8,6,180],[64,36,7,6,0],[63,-21,6,5,180],
];
const sheds=[[-55,30],[-41,-47],[54,-32],[25,-55],[-29,60],[53,47]];
const stalls=[[-9,-16],[-7,-7],[3,-4],[24,4]];
export const stonebridgeOutbuildings=[
 ...homes.map(([x,z,w,d,yaw])=>building('沿街民居','house',x,z,w,d,4.1,undefined,yaw)),
 ...sheds.map(([x,z])=>building('街坊谷仓','barn',x,z,5.6,4.9,3.8)),
 ...stalls.map(([x,z])=>building('市集摊棚','tent',x,z,3.3,2.4,2.6)),
];

// Group trees along orchard rows, the banks and the woodland margins. The
// trunk, rather than its overhanging crown, is the solid part of a tree.
const groves=[
 [-64,59,5,3,5.8,5.1],[-65,-59,5,3,5.2,5.4],[-67,11,3,4,4.7,5.3],
 [52,60,6,2,5.3,5.7],[64,-61,4,3,4.9,5.2],[64,26,3,3,4.7,5],
 [-58,-22,3,3,4.6,4.9],[-23,5,2,2,4.8,4.6],[36,55,3,2,4.9,5.6],
 [23,42,2,2,4.2,5.2],[-21,-57,2,2,4.7,5.4],
 [-47,2,3,2,4.4,4.6],[-12,36,2,2,3.5,4.3],[42,-6,2,2,4.5,4.1],
 [-16,-37,2,2,4.4,4.2],[54,2,3,2,4.1,4.2],
];
export const stonebridgeTrees=groves.flatMap(([cx,cz,cols,rows,dx,dz],g)=>
 Array.from({length:cols*rows},(_,i)=>{
  const col=i%cols,row=Math.floor(i/cols),n=g*41+i;
  return obstacle('orchard',cx+(col-(cols-1)/2)*dx+Math.sin(n*4.8)*1.3,
   cz+(row-(rows-1)/2)*dz+col*.44+Math.cos(n*2.6)*1.1,.85,.85,4.5+1.1*(1+Math.sin(n*5.3)));
 }));

export type TownGround='garden'|'barley'|'court'|'market'|'shore'|'lane'|'leaf';
export const townGround:Record<TownGround,{resource:string;metres:number}>={
 garden:{resource:'flat2d/terrain-v1/stonebridge-garden',metres:5.4},
 barley:{resource:'flat2d/terrain-v1/stonebridge-barley',metres:8},
 court:{resource:'flat2d/terrain-v1/stonebridge-court',metres:4.8},
 market:{resource:'flat2d/terrain-v1/stonebridge-limestone',metres:3.6},
 shore:{resource:'flat2d/terrain-v1/stonebridge-shore',metres:5.6},
 lane:{resource:'flat2d/terrain-v1/stonebridge-lane-edge',metres:6.3},
 leaf:{resource:'flat2d/terrain-v1/stonebridge-orchard-floor',metres:6.8},
};
// World metres, clockwise angle from north. Gaps between neighbouring beds
// remain grassy headlands. Courtyards are added from the real house positions.
export const townPlots:readonly [TownGround,number,number,number,number,number][]=[
 ['barley',-54,56,22,10,-12],['garden',-43,53,8,12,-12],['barley',-62,40,19,10,-12],
 ['garden',-54,19,10,11,-8],['garden',-38,7,12,7,-9],
 ['barley',-27,-56,18,8,12],['garden',-34,-49,9,7,12],['garden',-56,-38,8,6,12],
 ['garden',37,47,15,7,-6],['barley',61,46,23,11,-6],
 ['barley',52,-50,22,9,9],['barley',46,-62,27,10,9],['garden',23,-45,7,9,9],
];

// Limestone joins the inn frontage, market and both abutments of the main bridge.
// The surrounding plots and towpaths retain their earth and grass shoulders.
export const marketPaving:readonly [number,number,number,number,number][]=[
 [-23,-17,29,7,-17],[-4,-8,25,16,0],[4.75,-2.1,11.2,6.6,0],[25,1.2,13,9.5,0],
];

import type {Building} from '../../core/Contracts';
import {building,obstacle} from './AreaDefinitions';

// The four lanes use the same plaster and joinery as the public buildings.
// Face the actual lane or the headland, with an aisle between house and barn.
export type StreetHouse='hip'|'gable'|'slate'|'stone'|'granary';
type Plot=[x:number,z:number,w:number,d:number,yaw:0|180,house:StreetHouse];
const plots:Plot[]=[
 [-42,-11,7,6,0,'gable'],[-32,-9,6,5,0,'hip'],[-17,-29,7,6,180,'stone'],[-51,-38,7,6,180,'hip'],
 [-57,6,7,6,0,'slate'],[-19,30,6,6,0,'gable'],[-26,49,7,6,0,'stone'],[-8,63,6,5,0,'hip'],
 [30,11,7,5,0,'stone'],[46,14,6,6,0,'gable'],[54,30,8,6,0,'slate'],[55,-12,7,5,180,'gable'],
 [33,-48,7,6,180,'hip'],[-25,-18,7,6,180,'slate'],
 [-38,65,8,6,0,'gable'],[-26,68,7,5,0,'hip'],[-17,67,7,5,0,'slate'],
 [48,52,7,6,180,'stone'],[58,51,8,6,0,'hip'],[65,38,7,6,180,'gable'],[63,-21,6,5,180,'stone'],
 [-55,30,5.6,4.9,0,'granary'],[-37,-45,5.6,4.9,180,'granary'],[54,-32,5.6,4.9,180,'granary'],
 [27,-55,5.6,4.9,180,'granary'],[-29,58,5.6,4.9,0,'granary'],[47,44,5.6,4.9,0,'granary'],
];
const market=[
 [-10,-18,'bread'],[-10,-4,'greens'],[5,-16,'cloth'],[24,4,'fish'],
] as const;
export const streetHouses=new Map<Building,StreetHouse>();
export const marketStalls=new Map<Building,string>();
for(const [x,z,w,d,yaw,house] of plots){
 const shed=house==='granary';
 streetHouses.set(building(shed?'街坊谷仓':'沿街民居',shed?'barn':'house',x,z,w,d,shed?3.8:4.1,undefined,yaw),house);
}
for(const [x,z,goods] of market)marketStalls.set(building('市集摊棚','tent',x,z,3.3,2.4,2.6,undefined,180),'market-'+goods);
// Creator compiles spread with concat, which cannot flatten a Map iterator.
export const stonebridgeOutbuildings=Array.from(streetHouses.keys()).concat(Array.from(marketStalls.keys()));

// Group trees along orchard rows, the banks and the woodland margins. The
// trunk, rather than its overhanging crown, is the solid part of a tree.
const groves=[
 [-64,59,5,3,5.8,5.1],[-65,-59,5,3,5.2,5.4],[-67,11,3,4,4.7,5.3],
 [52,60,6,2,5.3,5.7],[64,-61,4,3,4.9,5.2],[64,26,3,3,4.7,5],
 [-58,-22,3,3,4.6,4.9],[-23,5,2,2,4.8,4.6],[36,55,3,2,4.9,5.6],
 [23,42,2,2,4.2,5.2],[-17,-63,2,2,4.9,4.1],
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
// Both views measure courtyard texture coordinates from the same front apron.
export const courtOffsetZ=(building:Building)=>(building.rotation===180?1:-1)*(building.enter?1.8:.8);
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
 ['barley',-32,-58,16,7,12],['garden',-34,-49,9,7,12],['garden',-56,-38,8,6,12],
 ['garden',37,47,15,7,-6],['barley',61,46,23,11,-6],
 ['barley',52,-50,22,9,9],['barley',46,-62,27,10,9],['garden',23,-45,7,9,9],
];

// Limestone joins the inn frontage, market and both abutments of the main bridge.
// The surrounding plots and towpaths retain their earth and grass shoulders.
export const marketPaving:readonly [number,number,number,number,number][]=[
 [-23,-17,29,7,-17],[-3,-10,26,21,0],[4.75,-2.1,11.2,6.6,0],[25,1.2,13,9.5,0],
];

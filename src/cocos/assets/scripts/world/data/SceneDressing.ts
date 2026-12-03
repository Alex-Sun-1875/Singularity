/** Composition only. Gameplay locations and immutable WorldData remain authoritative. */
export type ScenePlacement={
 key:string;x:number;z:number;width:number;depth:number;height:number;yaw?:number;
 dressing?:'supper'|'ledger'|'sideboard';
};

// Supper tables occupy the quieter north end of the inn, off the cross-aisle.
export const INN_OPENING:readonly ScenePlacement[]=[
 {key:'round-table',x:-4.65,z:4.45,width:1.85,depth:1.85,height:.78,dressing:'supper'},
 {key:'chair',x:-6.0,z:4.5,width:.65,depth:.7,height:1,yaw:75},
 {key:'stool',x:-4.65,z:5.75,width:.56,depth:.56,height:.46},
 {key:'round-table',x:.25,z:3.45,width:1.5,depth:1.5,height:.76,dressing:'supper'},
 {key:'chair',x:.7,z:4.6,width:.64,depth:.7,height:1,yaw:15},
 {key:'stool',x:-.8,z:3.2,width:.54,depth:.54,height:.46},
];

// Offsets from each case leave its approach open. Small props tell the story
// of the space around it and stay present before a hidden case is discovered.
type CacheProp=readonly [key:string,dx:number,dz:number,width:number,height:number,depth:number,yaw:number];
export const CACHE_DRESSING:Readonly<Record<string,readonly CacheProp[]>>={
 'town-supplies':[['barrel',-2.29,1.32,.72,.96,.72,17],['crate',-2.65,0,1,.52,.7,-12]],
 'ferry-iron':[['barrel',-1,2.6,.8,1.03,.8,0],['crate',-2.3,1.55,1.04,.64,.72,23]],
 'grave-cache':[['rocks-4',-2.3,1.25,1.44,.52,.79,31],['fern-2',-1.9,1.8,.62,.33,.54,-16]],
 'forest-cache':[['rocks-1',-1.3,2.15,1.48,.64,.88,47],['grass-2',-2.25,1.18,.54,.26,.51,-11]],
 'military-pay':[['barrel',-.3,2.75,.84,.94,.81,20],['fern-0',-2.1,1.9,.77,.38,.69,39]],
 'quarry-cache':[['rocks-2',.65,-2.65,1.36,.55,.84,27],['crate',2.08,-1.56,.91,.58,.65,-19]],
 'highland-supplies':[['crate',-.35,2.57,1.17,.62,.83,12],['jug',-1.58,1.85,.35,.42,.35,-24]],
 'worksite-cache':[['crate',.1,2.68,1.19,.62,.77,-14],['rocks-5',1.55,2.05,1.34,.48,.8,19]],
 'miners-legacy':[['barrel',.22,2.69,.86,.98,.82,28],['rocks-3',1.83,1.96,1.21,.52,.79,-13]],
 'pass-cache':[['rocks-1',-.8,-2.78,1.49,.69,.93,40],['rocks-5',-2.13,-1.46,.88,.36,.62,-24]],
 'gallery-cache':[['stump',-.44,2.71,.83,.45,.79,17],['rocks-4',-2.01,1.94,1.21,.4,.74,34]],
 'godforged-reliquary':[['rocks-0',.25,2.85,1.61,.67,1.01,14],['rocks-5',1.89,1.72,1.03,.42,.69,47]],
 'highland-balance-cache':[['barrel',.01,2.7,.75,.83,.72,12],['jug',1.39,2.45,.37,.39,.35,-23]],
 'highland-signal-cache':[['crate',-1.48,2.31,1.21,.52,.8,-14],['crate',-2.88,2.02,.78,.34,.6,33]],
 'highland-coldlight-cache':[['rocks-2',.71,2.67,1.31,.52,.87,15],['rocks-4',2.09,1.93,.82,.36,.7,38]],
 'highland-bridge-cache':[['crate',1.16,2.37,.99,.51,.7,9],['rocks-5',2.59,1.62,1.11,.42,.69,-23]],
 'highland-blueprint-setting-1':[['crate',.53,-2.75,.96,.56,.71,18],['rocks-4',1.98,-1.88,1.06,.43,.7,37]],
 'highland-blueprint-engraving-1':[['rocks-3',-.92,-2.52,1.27,.53,.86,-8],['rocks-5',-2.34,-1.46,.93,.35,.65,25]],
 'highland-blueprint-casting-1':[['barrel',-.08,2.7,.81,.96,.79,9],['crate',-1.88,1.98,.84,.44,.63,-15]],
};

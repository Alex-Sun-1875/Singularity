import type {Building} from '../../core/Contracts';

// Match LANDMARKS order. Dimensions are already in walking metres, after
// compression. Preserve the road junctions, workstations and combat courts.
type Site=[x:number,z:number,width:number,depth:number,height:number,style:Building['style'],sprite:string];
export const highlandSites:Readonly<Record<string,readonly Site[]>>={
 H01:[[-37,27,11,7,6,'inn','highland-inn'],[31,14,6,5,4,'tent','tent'],[49,-29,3,2,4,'ruin','pillar']],
 H02:[[-37,31,10,7,6,'house','highland-inn'],[37,10,10,7,7.2,'workshop','highland-observatory'],[26,-29,7,5,5,'house','highland-registry']],
 H03:[[-32,31,8,6,6,'workshop','stonebridge-smith'],[25,26,8,7,6,'workshop','highland-observatory'],[38,-17,5,4,4,'workshop','forge']],
 H04:[[-42,29,8,5,4,'tent','tent'],[34,11,5,4,3,'barn','highland-ore-cart'],[-28,-18,6,5,6,'workshop','highland-headframe']],
 H05:[[-41,22,9,6,6,'workshop','highland-engine'],[29,-24,7,6,8,'workshop','highland-headframe'],[-25,36,6,4,4,'house','cottage-small']],
 H06:[[-38,28,7,5,4,'tent','tent'],[-32,-18,7,5,5,'house','highland-registry'],[-23,28,6,4,4,'tent','market-bread']],
 H07:[[-23,27,6,5,6,'tower','tower-small'],[27,-7,6,4,4,'tent','tent'],[-37,-27,4,3,3,'ruin','broken-wall']],
 H08:[[-34,22,8,7,8,'tower','stonebridge-watch'],[54,-30,6,5,5,'workshop','highland-engine'],[47,-7,5,5,6,'tower','highland-bastion']],
 H09:[[-35,16,7,5,5,'workshop','forge'],[24,-25,9,6,6,'barn','highland-depot'],[-57,6,6,4,4,'tent','tent']],
 H10:[[-40,27,12,7,10,'gate','highland-mine-gate'],[-46,-14,8,5,5,'house','highland-registry'],[34,16,6,5,7,'workshop','highland-headframe']],
 H11:[[-37,30,10,7,7,'house','highland-registry'],[-53,26,9,6,6,'house','stonebridge-watch'],[-22,-29,5,4,5,'gate','gate']],
 H12:[[-21,24,7,6,4,'tent','tent'],[-35,18,7,5,5,'barn','highland-depot'],[33,-22,6,5,6,'tower','highland-bastion']],
 H13:[[-37,20,10,5,6,'ruin','gothic-arcade'],[38,27,8,6,6,'workshop','highland-observatory'],[23,-30,5,3,3,'ruin','broken-wall']],
 H14:[[-26,27,8,6,5,'house','river-lodge'],[-36,-17,6,5,6,'tower','tower-small'],[25,26,5,4,4,'tent','tent']],
 H15:[[31,-26,7,6,8,'workshop','highland-crane'],[34,18,7,5,4,'barn','highland-depot'],[32,32,8,6,6,'workshop','highland-engine']],
 H16:[[-40,23,9,6,6,'inn','highland-inn'],[36,12,6,5,4,'tent','tent'],[-15,-24,3,2,4,'ruin','pillar']],
 H17:[[34,-19,8,6,7,'workshop','highland-kiln'],[-32,24,7,5,4,'tent','tent'],[49,-32,8,6,5,'workshop','stonebridge-smith']],
 H18:[[39,-28,7,5,5,'barn','highland-depot'],[-34,22,9,6,6,'barn','stonebridge-warehouse'],[30,-9,6,5,4,'tent','tent']],
 H19:[[44,13,7,6,6,'workshop','highland-engine'],[34,-24,5,4,5,'workshop','highland-winch'],[-30,-22,7,5,5,'house','cottage-small']],
};

// State-dependent machinery and speaking NPCs have their own presenters.
// Only dress the remaining physical props at their actual interaction point.
export function highlandProp(event:string):[string,number,number,number]|undefined{
 if(/kiln-intake|m3-heat-test/.test(event))return ['forge',1.72,1.51,1.37];
 if(/field-arms-tracks|quarry-survey/.test(event))return ['highland-ore-cart',1.68,1.48,1.27];
 return undefined;
}

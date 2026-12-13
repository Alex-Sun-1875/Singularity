import type {Building} from '../../core/Contracts';

// Match LANDMARKS order. Dimensions are already in walking metres, after
// compression. Preserve the road junctions, workstations and combat courts.
type Site=[x:number,z:number,width:number,depth:number,height:number,style:Building['style'],sprite:string];
export const highlandSites:Readonly<Record<string,readonly Site[]>>={
 H01:[[-37,27,11,7,6,'inn','stonebridge-inn'],[32,18,6,5,4,'tent','tent'],[49,-29,3,2,4,'ruin','pillar']],
 H02:[[-37,31,10,7,6,'house','town-cottage'],[40,27,10,7,6,'workshop','house'],[23,-28,7,5,4,'barn','town-booth']],
 H03:[[-29,29,8,6,6,'workshop','stonebridge-smith'],[25,26,8,7,5,'workshop','house'],[38,-17,5,4,4,'workshop','forge']],
 H04:[[-42,29,8,5,4,'tent','tent'],[34,11,5,4,3,'barn','highland-ore-cart'],[-28,-18,6,5,6,'workshop','highland-headframe']],
 H05:[[-41,22,9,6,6,'workshop','stonebridge-smith'],[29,-24,7,6,8,'workshop','highland-headframe'],[-25,36,6,4,4,'house','cottage-small']],
 H06:[[-38,28,7,5,4,'tent','tent'],[-24,-24,7,5,5,'house','cottage-small'],[24,18,8,5,4,'barn','town-booth']],
 H07:[[-23,27,6,5,6,'tower','tower-small'],[27,-7,6,4,4,'tent','tent'],[-37,-27,4,3,3,'ruin','broken-wall']],
 H08:[[-34,22,8,7,8,'tower','stonebridge-watch'],[54,-30,6,5,5,'workshop','cottage-small'],[58,-13,5,5,6,'tower','highland-bastion']],
 H09:[[-35,16,7,5,5,'workshop','forge'],[24,-25,9,6,6,'barn','highland-depot'],[-57,6,6,4,4,'tent','tent']],
 H10:[[-40,27,12,7,10,'gate','highland-mine-gate'],[-46,-14,8,5,5,'house','house'],[34,16,6,5,7,'workshop','highland-headframe']],
 H11:[[-37,30,10,7,7,'house','stonebridge-watch'],[31,34,9,6,6,'house','house'],[-22,-29,5,4,5,'gate','gate']],
 H12:[[-21,24,7,6,4,'tent','tent'],[-35,18,7,5,5,'barn','highland-depot'],[35,-25,6,5,6,'tower','highland-bastion']],
 H13:[[-37,20,10,5,6,'ruin','gothic-arcade'],[38,27,8,6,5,'workshop','cottage-small'],[23,-30,5,3,3,'ruin','broken-wall']],
 H14:[[-26,27,8,6,5,'house','house'],[-36,-17,6,5,6,'tower','tower-small'],[25,26,5,4,4,'tent','tent']],
 H15:[[38,-24,7,6,8,'workshop','highland-crane'],[34,18,7,5,4,'barn','highland-depot'],[-36,28,8,6,6,'workshop','house']],
 H16:[[-35,26,9,6,6,'inn','stonebridge-inn'],[36,12,6,5,4,'tent','tent'],[-15,-24,3,2,4,'ruin','pillar']],
 H17:[[34,-19,8,6,7,'workshop','highland-kiln'],[-32,24,7,5,4,'tent','tent'],[49,-32,8,6,5,'workshop','stonebridge-smith']],
 H18:[[39,-28,7,5,5,'barn','highland-depot'],[-34,22,9,6,6,'barn','stonebridge-warehouse'],[30,-9,6,5,4,'tent','tent']],
 H19:[[44,10,7,6,6,'workshop','house'],[44,-10,5,4,5,'workshop','highland-winch'],[-30,-22,7,5,5,'house','cottage-small']],
};

// State-dependent machinery and speaking NPCs have their own presenters.
// Only dress the remaining physical props at their actual interaction point.
export function highlandProp(event:string):[string,number,number,number]|undefined{
 if(/hoist-latch-operate|stop-hoist|brake-return-operate|counterweight|bridge-load-operate|alarm-splice-operate/.test(event))return ['highland-winch',1.55,1.35,1.24];
 if(/kiln-intake|m3-heat-test/.test(event))return ['forge',1.72,1.51,1.37];
 if(/beacon$|lamp-steady|alarm$/.test(event))return ['lantern',.59,.96,.58];
 if(/supply|field-cargo|bridge-reward|armory-seal-operate|spare/.test(event))return ['cargo',1.47,1.1,1.05];
 if(/field-arms-tracks|quarry-survey/.test(event))return ['highland-ore-cart',1.68,1.48,1.27];
 if(/roadpost|route-survey|bridge-brief|field-outpost|order-road|inn-return/.test(event))return ['signpost',.95,1.6,.42];
 if(/carving|inscription|skill-archive/.test(event))return ['pillar',.83,1.47,.79];
 if(/survey|mark$|inspect|kiln$/.test(event))return ['rocks-b',1.21,.7,.94];
 if(/ledger|copy|brief|record|witness|order|seal|settle|date/.test(event))return ['counter-ledger',1.03,.68,.78];
 return undefined;
}

import type {AreaDef,Point} from '../../core/Contracts';

// Coordinates in the original paintings at 768 × 512, measured east and down.
// Each entry locates the local world origin and specifies illustration pixels
// per metre. A single scale on both axes preserves river bends and room shapes.
type Site=readonly [number,number,number];
const border:Record<string,Site>={
 S01:[118.91,294.58,245/312],S02:[214,430,.59],S03:[271,271,.48],S04:[357,202,.50],
 S05:[424,327,.65],S06:[531,442,.57],S07:[466,218,.65],S08:[345,117,.52],
 S09:[152,92,.46],S10:[174,28,.51],S11:[414,32,.40],S12:[596,75,.78],
 S13:[596,192,.82],S14:[668,309,.53],S15:[702,419,.55],S16:[719,119,.54],
 S17:[496,117,.53],S18:[91,425,.56],S19:[446,410,.51],S20:[53,143,.42],
};
const highlands:Record<string,Site>={
 H01:[71,293,.55],H02:[208,300,.58],H03:[309,306,.55],H04:[251,202,1.35],
 H05:[178,122,.62],H06:[180,382,.58],H07:[569,166,.87],H08:[490,171,.57],
 H09:[657,144,.44],H10:[727,58,.45],H11:[296,266,.41],H12:[382,54,.61],
 H13:[271,43,.43],H14:[79,102,.61],H15:[497,282,.62],H16:[715,402,.57],
 H17:[468,407,.77],H18:[236,366,.49],H19:[612,261,.54],
};
const undercity:Record<string,Site>={
 'U1-01':[103,226,1.18],'U1-02':[138,75,1.19],'U1-03':[226,356,1.22],
 'U1-04':[290,168,1.00],'U1-05':[446,151,.99],'U1-06':[416,291,1.04],
 'U1-07':[599,124,1.14],'U1-08':[632,281,1.13],'U1-09':[544,424,.77],
 'U1-10':[728,214,.54],'U1-11':[47,269,.52],
};
export function regionalSite(id:string){
 const sheet=border[id]?'stonebridge':highlands[id]?'highlands':undercity[id]?'undercity':undefined;
 if(!sheet)return undefined;
 const [x,y,scale]=({stonebridge:border,highlands,undercity})[sheet][id];
 return {sheet,x,y,scale};
}
export type RegionalSite=NonNullable<ReturnType<typeof regionalSite>>;
export function atlasPosition(site:RegionalSite,point:Point):Point{
 return {x:(site.x+point.x*site.scale)/768*100,z:(1-(site.y-point.z*site.scale)/512)*100};
}
export function regionalBearing(from:AreaDef,to:AreaDef):Point{
 const a=regionalSite(from.id),b=regionalSite(to.id);
 return a&&b&&a.sheet===b.sheet?{x:b.x-a.x,z:a.y-b.y}:{x:to.atlas.x-from.atlas.x,z:to.atlas.z-from.atlas.z};
}

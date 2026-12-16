import type {AreaDef} from '../../core/Contracts';
import {townGround} from './StonebridgeTown';

/** Painted surface selection only. Geometry, navigation and metre coordinates
 * remain owned by SceneBuilder/Terrain. These scales are art-production targets,
 * not measured dimensions claimed for a scanned source texture. */
export type MapArtFamily='town-stone'|'meadow-earth'|'birch-forest'|'reed-marsh'|'mountain-quarry'|'oath-ruin'|'warm-interior'|'inhabited-undercity'|'drowned-crypt';
export type MapArtTexture='cobble'|'earth'|'meadow'|'forest'|'wet-earth'|'bedrock'|'flagstone'|'wood'|'water';
export interface MapArtSurface {
 readonly key:MapArtTexture;
 readonly resource:string;
 /** Metres covered by one complete square texture. */
 readonly tileMetres:number;
 readonly tint:string;
}
type FloorLight=readonly [exposure:number,reflected:number,warmth:number];
export interface MapArtProfile {
 readonly family:MapArtFamily;
 readonly ground:MapArtSurface;
 readonly groundVariation?:MapArtSurface;
 readonly floorLight?:FloorLight;
 readonly facadeTint?:string;
 readonly fixtures?:'mine'|'hearth'|'crypt'|'fortress';
 readonly road:MapArtSurface;
 readonly grass:MapArtSurface;
 readonly paving:MapArtSurface;
 readonly courtyard?:MapArtSurface;
 readonly square?:MapArtSurface;
 readonly wood:MapArtSurface;
 readonly water:MapArtSurface;
 readonly propTints:{readonly stone:string;readonly foliage:string;readonly timber:string};
}

export const MAP_ART_TEXTURE_ROOT='flat2d/terrain-v1/';
const surface=(key:MapArtTexture,tileMetres:number,tint='#FFFFFF',name=key+'-v3'):MapArtSurface=>({key,resource:MAP_ART_TEXTURE_ROOT+name,tileMetres,tint});
export const MAP_ART_SURFACES:Readonly<Record<MapArtTexture,MapArtSurface>>={
 cobble:surface('cobble',5.7),
 earth:surface('earth',6.2),
 meadow:surface('meadow',6.8,'#FFFFFF','meadow-v4'),
 forest:surface('forest',6.7),
 'wet-earth':surface('wet-earth',6.8),
 bedrock:surface('bedrock',7.6,'#FFFFFF','bedrock-v4'),
 flagstone:surface('flagstone',6.8,'#FFFFFF','flagstone-v4'),
 wood:surface('wood',4.8),
 water:surface('water',5.8,'#FFFFFF','water-v2'),
};
const s=MAP_ART_SURFACES;
export const ironwood=surface('wood',4.8,'#FFFFFF','highland-ironwood');
const oatTurf=surface('meadow',4.6,'#F4F1E3','oat-turf');
const birchLitter=surface('forest',3.1,'#E4E9E5','birch-litter');
const tidalSilt=surface('wet-earth',4.8,'#E7EBEB','tidal-silt');
const schistScree=surface('bedrock',4.6,'#ECE8E4','schist-scree');
const streetSetts=surface('cobble',3.6,'#F2EBDB','street-setts');
const nightSetts=surface('cobble',3.7,'#FFFFFF','crown-setts');
const salvagedFlags=surface('flagstone',6.7,'#E1D9CA','crypt-salvaged-flags');
const mountainGrit=surface('earth',7.1,'#E3D5BF','mountain-grit-v3');
const caveBed=surface('bedrock',8.2,'#D2CDC1','crypt-fractured-bed');
// Base, exposed bedding and worn road in metres. Oxide is confined to the
// exposed seams of the mine and workshops; the travelled stone stays grey.
const cavernStone={
 limestone:{floor:'#DCE0E0',seam:'#C6C8C7',road:'#E6E0D3'},
 iron:{floor:'#C8CBCD',seam:'#C8BDB8',road:'#DED7C8'},
 inhabited:{floor:'#D8DADA',seam:'#B9BFC0',road:'#E7E1D2'},
 deep:{floor:'#C4C8C9',seam:'#ACB1B2',road:'#DFD9CA'},
};
interface CavernFloor {floor:string;seam:string;road:string;light:FloorLight}
const limestone:CavernFloor={floor:'#E3E6E5',seam:'#CDCFCD',road:'#E8E9E4',light:[1.59,.060,.24]};
const bastion:CavernFloor={floor:'#D4D8D7',seam:'#BEC2C2',road:'#E2E4DF',light:[1.57,.067,.23]};
const ironstone:CavernFloor={floor:'#D7DAD9',seam:'#CCC6BF',road:'#E6E6DF',light:[1.61,.066,.19]};
const earlyCavernFloors:Readonly<Partial<Record<string,CavernFloor>>>={
 S17:limestone,'U1-01':limestone,'U1-02':limestone,
 'U1-03':{floor:'#E1E3E0',seam:'#D0CFCA',road:'#E5E6DF',light:[1.66,.069,.12]},
 'U1-04':{floor:'#E4DFD5',seam:'#C8C7C2',road:'#ECE7D9',light:[1.45,.055,.59]},
 'U1-05':bastion,'U1-06':bastion,'U1-07':ironstone,
 'U1-08':{floor:'#E0E3E2',seam:'#CACBC7',road:'#EBEBE3',light:[1.55,.061,.16]},
 'U1-09':ironstone,
 'U1-10':{floor:'#DFE3E1',seam:'#C8CEC9',road:'#ECEDE6',light:[1.40,.048,.14]},
 'U1-11':{floor:'#DBDFD8',seam:'#BFCAC5',road:'#E3DFCD',light:[1.52,.055,.18]},
};
const periodOak=surface('wood',3.35,'#FFFFFF','period-oak');
const roomCourt:MapArtSurface={key:'cobble',resource:townGround.court.resource,tileMetres:townGround.court.metres,tint:'#7c8091'};
const workedFloor=surface('flagstone',7.4,'#D5C4AE','worked-floor-v4');
const profile=(family:MapArtFamily,ground:MapArtSurface,road:MapArtSurface,stone='#FCF7E7',foliage='#EDFFE0'):MapArtProfile=>({
 family,ground,road,grass:s.meadow,paving:s.flagstone,wood:s.wood,water:s.water,
 propTints:{stone,foliage,timber:'#FFF4DE'},
});

// Moonlit districts use the same layout as the daytime survey. Keep dressed
// stone cool enough for the window light to read. The second colour follows
// the actual wet edges, yard and street shoulders in groundVariation.
type Pigments=readonly [base:string,seam:string,road:string];
const crownNight:Readonly<Partial<Record<string,Pigments>>>={
 F01:['#566987','#687894','#B2BDCF'], // market square
 F02:['#515877','#6B6378','#C6ADB0'], // furnace light
 F03:['#3D5071','#586887','#A3B8DA'],
 F04:['#454C63','#645F6C','#AEA4A2'],
 F05:['#525263','#646078','#ADA4AE'],
 F06:['#424867','#585978','#AAAED0'],
 F07:['#303F5E','#465779','#90A5C8'], // unlit warehouse alley
 F08:['#4B6186','#627798','#B6CAE0'],
 F09:['#3E536E','#55697F','#9EAEBD'],
 F10:['#48536D','#635F79','#AEB3C5'],
 F11:['#394966','#566585','#B2BFDA'],
 F12:['#515A73','#696980','#C5B9B9'],
 F13:['#344360','#515A77','#A0ADC7'],
 F14:['#3C465B','#555D74','#99A6BD'],
 F15:['#403E60','#535271','#ACACCE'],
 F16:['#455766','#596870','#91A9B6'], // drained earth
 F17:['#39475A','#505970','#97A5BD'],
};

// Sun on occupied streets, birch shade, cold quarry faces and ruins at dusk.
// Select pigments independently of the ground type (e.g. meadow vs cemetery).
const daylight:Readonly<Partial<Record<string,Pigments>>>={
 S02:['#E5E6D8','#C3D3C8','#FFF0D3'],S05:['#CEDDBF','#D5E6C6','#F2DFC0'],
 S06:['#CCDCC7','#BBC8AE','#EFDCBB'],S07:['#EBEDCC','#EAE5C7','#FFE6B8'],
 S09:['#DEDCC5','#DAD5AC','#F1D8B5'],S14:['#DCE8CE','#CBCFAE','#FFF1D4'],
 H01:['#DBD5C9','#E8D7B8','#FCE8C8'],H02:['#E4D5C0','#DBCCB0','#FFF2D8'],
 H03:['#D3C7B8','#D7BEA2','#FBE8CC'],H06:['#DFCCA8','#DBCEAA','#FBE8C3'],
 H11:['#D2CCBF','#C9BDAC','#F7E9CD'],H16:['#DFD5BF','#EADDB6','#FCE8C3'],
 B02:['#DDDDBB','#DACFAF','#F9E9C5'],B05:['#E9DCBF','#EAD9B7','#FFEDC1'],
 B06:['#E1DECB','#C9D5CA','#FFF1CF'],B15:['#F0E3BB','#EDDFB3','#FFEDBE'],
};
const twilight:Readonly<Partial<Record<string,Pigments>>>={
 S03:['#899993','#9AA799','#CDC2AE'],S08:['#8C8A88','#9D978B','#CEBAA2'],
 S12:['#656F7D','#798582','#BDC0B8'],S15:['#839495','#738486','#C3CED0'],
 S19:['#829886','#96A386','#D1C6AC'],S20:['#939DA7','#8E9299','#D8CDBF'],
 H05:['#656B78','#776E6D','#B9B8B1'],H10:['#778189','#8E8885','#CABBA4'],
 H13:['#778698','#8B8D9B','#CDD2D3'],H17:['#846F69','#A27F6E','#D0B6A2'],
 H18:['#859299','#778C8F','#C7C2B6'],H19:['#677787','#788D99','#C4CFDA'],
 B07:['#899B9D','#9CACA0','#D6CAB8'],B08:['#676F88','#798195','#C9C7C0'],
 B09:['#8D898D','#A69890','#D8C6AA'],B14:['#72848D','#818E90','#BEBDB8'],
 B17:['#606A75','#707C80','#B4B9B3'],
};
const deepVault:Readonly<Partial<Record<string,Pigments>>>={
 'U2-01':['#AFBFCA','#8D9BA9','#CFD4D6'],'U2-02':['#96B5BE','#859AA6','#BDCBCD'],
 'U2-03':['#A2B5C5','#97A5AE','#C9D2D5'],'U2-04':['#E3D4B7','#BAA88C','#F1DCC1'],
 'U2-06':['#A5A8BF','#868C9F','#D0C8CA'],'U2-07':['#969CBC','#8487A4','#CED0D8'],
 'U2-08':['#8D9DAE','#7B8494','#B7C3CD'],'U2-09':['#9AA8B4','#89919D','#C7C8CC'],
};

/** Each family retains its material identity. A quarry is bedrock with a worn
 * earth route; masonry paving is reserved for built courts and working floors. */
export const MAP_ART_PROFILES:Readonly<Record<MapArtFamily,MapArtProfile>>={
 'town-stone':profile('town-stone',s.meadow,s.cobble),
 'meadow-earth':profile('meadow-earth',s.meadow,s.earth),
 'birch-forest':profile('birch-forest',s.forest,s.earth,'#F7F2E1','#E5FFD6'),
 'reed-marsh':profile('reed-marsh',s['wet-earth'],s.earth,'#E9F4E1','#DBF2BB'),
 'mountain-quarry':profile('mountain-quarry',s.bedrock,s.earth,'#FAF7EA','#E8F6CE'),
 'oath-ruin':profile('oath-ruin',s.flagstone,s.cobble,'#FCF8EE','#E4F4CE'),
 'warm-interior':profile('warm-interior',s.wood,s.wood,'#F8F1DE','#EFF9D3'),
 'inhabited-undercity':profile('inhabited-undercity',s.bedrock,s.flagstone,'#E8EFE3','#DCEBD0'),
 'drowned-crypt':profile('drowned-crypt',s.flagstone,s.flagstone,'#E0EBE4','#D7EACC'),
};

// Stable IDs follow the 97-location art catalog. A narrative family describes
// the location's character; the current AreaDef and overrides below determine
// its actual outdoor/indoor walking material. No geometry or exits change here.
const FAMILY_IDS:Readonly<Record<MapArtFamily,readonly string[]>>={
 'town-stone':['S01','S10','S01-T4','S01-T6','H02','H03','H08','H09','H11','H12','B03','B06','B09','B10','B11','B16','B18','F01','F02','F03','F05','F06','F07','F08','F09','F10','F12','F13'],
 'meadow-earth':['S03','S09','S18','B02','B07','B15','F16'],
 'birch-forest':['S05','S07','S19'],
 'reed-marsh':['S02','S06','S14','H18','B12','B13','B14'],
 'mountain-quarry':['S04','S08','S11','S13','S16','S17','S20','H01','H04','H05','H07','H14','H15','H16','H17','H19','B01','F17','U1-02'],
 'oath-ruin':['S12','S15','H10','H13','B08','B17','F11','U1-06'],
 'warm-interior':['S01-T1','S01-T2','S01-T3','S01-T5','H06','B04','B05','F04','F14','F15','U2-04'],
 'inhabited-undercity':['U1-01','U1-03','U1-04','U1-05','U1-07','U1-08','U1-09','U1-10'],
 'drowned-crypt':['U2-01','U2-02','U2-03','U2-05','U2-06','U2-07','U2-08','U2-09'],
};
const AREA_FAMILIES=new Map<string,MapArtFamily>();
for(const family of Object.keys(FAMILY_IDS)as MapArtFamily[])for(const id of FAMILY_IDS[family])AREA_FAMILIES.set(id,family);

const OVERRIDES:Readonly<Record<string,Partial<MapArtProfile>>>={
 S01:{
  ground:{...s.meadow,resource:MAP_ART_TEXTURE_ROOT+'stonebridge-green',tileMetres:6.4},
  road:{...s.cobble,resource:MAP_ART_TEXTURE_ROOT+'stonebridge-setts',tileMetres:3.8},
  paving:{...s.flagstone,resource:MAP_ART_TEXTURE_ROOT+'stonebridge-limestone',tint:'#FFF2D8'},
  propTints:{stone:'#FCF7E7',foliage:'#FFFBED',timber:'#FFF4DE'},
  square:{...s.cobble,resource:MAP_ART_TEXTURE_ROOT+'stonebridge-square',tileMetres:12},
 },
 // Fortifications, warehouses and small paved shelters need built floors,
 // unlike the grassy outer streets of S01 and the larger living settlements.
 S10:{ground:mountainGrit,groundVariation:s.flagstone,road:s.cobble},
 'S01-T1':{ground:{...periodOak,tint:'#F1E4D1'},road:periodOak,wood:periodOak,courtyard:{...roomCourt,tint:'#FFFFFF'}},
 'S01-T2':{ground:{...periodOak,tint:'#E4D6C3'},road:periodOak,wood:periodOak},
 'S01-T3':{ground:{...periodOak,tint:'#E1D4C1'},road:periodOak,paving:workedFloor,wood:periodOak},
 'S01-T4':{ground:s.cobble,road:s.cobble,wood:periodOak},
 'S01-T5':{ground:s.flagstone,road:s.flagstone,wood:periodOak},
 'S01-T6':{ground:s.flagstone,road:s.flagstone,wood:periodOak},
 S11:{road:s.flagstone},
 S14:{road:s.cobble},
 S15:{ground:s['wet-earth'],road:s.flagstone},
 // A real inhabited floor must not inherit the generic underground rock tint.
 // The existing ResidenceStoneFloor uses paving; tables/woodwork use wood.
 'U1-02':{road:s.flagstone},
 'U1-04':{ground:s.flagstone,road:s.flagstone},
 'U1-05':{ground:s.flagstone,road:s.flagstone},
 'U1-07':{ground:s.flagstone,road:s.flagstone},
 'U1-08':{ground:s.flagstone,road:s.flagstone},
 'U2-01':{ground:{...s.flagstone,tint:'#E1E6E4'}},
 // R2: stone streets and working courts are distinct from the natural rock
 // cuts. The injured workers' street and army camp remain compacted earth;
 // their grey timber benches/tents do not turn the entire outdoor area to wood.
 H01:{ground:s.bedrock,groundVariation:oatTurf,road:s.cobble},
 H02:{ground:s.cobble,road:s.cobble},
 H03:{ground:s.flagstone,road:s.flagstone},
 H05:{ground:s.bedrock,road:s.flagstone},
 H06:{ground:s.earth,groundVariation:oatTurf,road:s.cobble},
 H07:{ground:s.bedrock,road:s.flagstone},
 H08:{ground:s.flagstone,groundVariation:schistScree,road:s.cobble},
 H09:{ground:s.flagstone,groundVariation:{...s.cobble,tileMetres:4.7,tint:'#C7BAA5'},road:s.flagstone},
 H11:{ground:s.cobble,road:s.flagstone},
 H12:{ground:s.earth,road:s.earth},
 H13:{ground:s.flagstone,road:s.flagstone},
 H14:{ground:s.bedrock,groundVariation:birchLitter,road:s.earth},
 H15:{ground:s.bedrock,road:s.flagstone},
 H16:{ground:s.bedrock,groundVariation:oatTurf,road:s.earth},
 H17:{ground:s.earth,road:s.flagstone},
 H18:{ground:s['wet-earth'],road:s.earth},
 H19:{ground:s.bedrock,road:s.flagstone},
 // R3: only actual decks/platforms use the separate wood surface. The ground
 // around dockyards, river inns and lamp workshops is dry or damp earth/stone,
 // while Terrain's real bridge slabs retain their own wood/paving selection.
 B03:{ground:s.cobble,road:s.cobble},
 B04:{ground:s['wet-earth'],road:s.flagstone},
 B05:{ground:s.earth,road:s.cobble},
 B06:{ground:s.cobble,road:s.cobble},
 B08:{ground:s.flagstone,road:s.flagstone},
 B09:{ground:s['wet-earth'],road:s.cobble},
 B10:{ground:s['wet-earth'],road:s.cobble},
 B11:{ground:s.bedrock,road:s.flagstone},
 B12:{ground:s['wet-earth'],road:s.flagstone},
 B13:{ground:s['wet-earth'],road:s.bedrock},
 B16:{ground:s['wet-earth'],road:s.flagstone},
 B18:{ground:s.cobble,road:s.flagstone},
 // R4: built streets, gate courts, artillery platforms and the quiet large
 // battle floor use masonry. The old camp and drained moat retain worn earth.
 F01:{ground:s.cobble,road:s.cobble},
 F02:{ground:s.cobble,road:s.cobble},
 F03:{ground:s.flagstone,road:s.cobble},
 F04:{ground:s.flagstone,road:s.flagstone},
 F05:{ground:s.earth,road:s.cobble},
 F06:{ground:s.flagstone,road:s.flagstone},
 F07:{ground:s.cobble,road:s.cobble},
 F08:{ground:s.flagstone,road:s.flagstone},
 F09:{ground:s.flagstone,road:s.flagstone},
 F10:{ground:s.flagstone,road:s.flagstone},
 F11:{ground:s.flagstone,road:s.flagstone},
 F12:{ground:s.flagstone,road:s.cobble},
 F13:{ground:s.flagstone,road:s.flagstone},
 F14:{ground:s.flagstone,road:s.flagstone},
 F15:{ground:s.flagstone,road:s.cobble},
 F16:{ground:s.earth,road:s.earth},
 F17:{ground:s.bedrock,road:s.flagstone},
 // Underground circulation remains built grey stone in the former residence
 // and the daylight corridor; mining cuts still use the bedrock family above.
 'U1-06':{ground:s.flagstone,road:s.flagstone},
 'U1-10':{ground:s.flagstone,road:s.flagstone},
 'U2-04':{ground:s.flagstone,road:s.flagstone},
};

export function getMapArt(area:Pick<AreaDef,'id'|'kind'|'palette'>):MapArtProfile {
 const family=AREA_FAMILIES.get(area.id)??(area.kind==='interior'?'warm-interior':area.kind==='underground'||area.palette==='cave'?'inhabited-undercity':area.palette==='stone'?'mountain-quarry':area.palette==='marsh'?'reed-marsh':area.palette==='forest'?'birch-forest':area.kind==='town'?'town-stone':'meadow-earth');
 const base=MAP_ART_PROFILES[family],override=OVERRIDES[area.id];
 // "Warm interior" is also an art-catalog label for an inhabited workshop,
 // inn exterior or underground home. Actual interior floors are the only
 // places where that label can select wood across the whole area's ground.
 const context:Partial<MapArtProfile>=family==='warm-interior'&&area.kind!=='interior'
  ?{ground:area.kind==='underground'||area.palette==='stone'?s.flagstone:s.earth,road:area.kind==='underground'||area.palette==='stone'?s.flagstone:s.cobble}
  :family==='town-stone'&&area.kind!=='interior'&&area.palette==='stone'
   ?{ground:s.cobble,road:s.cobble}
   :family==='town-stone'&&area.kind!=='interior'&&area.palette==='marsh'
    ?{ground:s['wet-earth'],road:s.cobble}:{};
 const art={...base,...context,...override};
 if(area.kind!=='underground'&&area.kind!=='interior'&&(art.ground.key===art.road.key||
  ['bedrock','cobble','flagstone'].includes(art.ground.key)&&['cobble','flagstone'].includes(art.road.key))){
  art.ground={...art.ground,tint:'#DBE2E0'};
  art.road={...art.road,tint:'#FFF5DA'};
 }
 // Regional pigments on metre-scaled local stone, soil and water textures.
 if(/^S\d{2}$/.test(area.id)){
  art.ground={...art.ground,tint:area.palette==='forest'?'#D5DBC6':'#E6E5D1'};
  art.road={...art.road,tint:'#ECE0CB'};
  if(area.id!=='S01')art.propTints={stone:'#EAE5D9',foliage:'#D8DFBC',timber:'#EBD7B9'};
 }else if(/^H\d{2}$/.test(area.id)){
  art.ground={...art.ground,tint:'#C1BEB6'};
  art.road={...art.road,tint:'#E0D2BB'};
  art.propTints={stone:'#D5D1C6',foliage:'#C2C9A9',timber:'#D2BEA4'};
 }
 if(area.kind==='underground'||area.id==='S17'){
  const natural=area.id==='S17'||/^U1-0[1239]$/.test(area.id);
  const livedIn=area.id==='U1-04'||area.id==='U1-10'||area.id==='U2-04';
  const iron=/^U1-0[3789]$/.test(area.id);
  art.fixtures=livedIn||area.palette==='warm'?'hearth':area.id.startsWith('U2-')?'crypt':'mine';
  const early=earlyCavernFloors[area.id];
  const stone=early??(livedIn?cavernStone.inhabited:iron?cavernStone.iron:natural?cavernStone.limestone:cavernStone.deep);
  if(early)art.floorLight=early.light;
  const vaulted=area.id.endsWith('-D');
  art.ground={...(natural?caveBed:salvagedFlags),tint:vaulted?'#C9C4B8':stone.floor};
  art.groundVariation={...(natural?salvagedFlags:caveBed),tint:vaulted?'#BDB8AA':stone.seam};
  art.road={...salvagedFlags,tint:vaulted?'#DCD4C4':stone.road};
  art.paving=vaulted?salvagedFlags:art.road;
  art.propTints={stone:'#B8B3A6',foliage:'#918A70',timber:'#BDA98B'};
 }else if(area.kind!=='interior'){
  const ground=art.ground.key;
  if(ground==='wet-earth'){
   // Wet silt follows the waterline; old peaty soil remains on higher ground.
   art.ground=tidalSilt;
   art.groundVariation={...s['wet-earth'],tint:'#D7CFC9'};
   art.grass=oatTurf;
  }else if(ground==='forest'){
   art.ground={...s.forest,tint:'#D7DDD8'};
   art.groundVariation=birchLitter;
   art.grass={...s.forest,tint:'#D5D8CD'};
  }else if(ground==='meadow'){
   art.ground={...art.ground,tint:area.id==='S01'?'#F2E1DC':'#EBE5E0'};
   art.groundVariation=oatTurf;
   art.grass=oatTurf;
  }else if(!art.groundVariation){
   if(ground==='bedrock')art.groundVariation=schistScree;
   else if(ground==='earth')art.groundVariation=area.palette==='stone'?mountainGrit:oatTurf;
   else art.groundVariation=area.palette==='marsh'?tidalSilt:mountainGrit;
  }
  if(art.road.key==='cobble'&&area.id!=='S01')art.road=streetSetts;
  // The river towns use warm, silted setts.
  if(area.id.startsWith('B')){
   art.ground={...art.ground,tint:ground==='wet-earth'?'#E0D3BF':'#E5D6BF'};
   if(ground==='cobble'||ground==='flagstone')art.groundVariation={...tidalSilt,tint:'#DFCDB4'};
   art.road={...art.road,tint:'#F7E5CD'};
  }
 }
 const night=crownNight[area.id],shade=twilight[area.id],vault=deepVault[area.id];
 const pigments=night??shade??vault??daylight[area.id];
 if(pigments){
  const [ground,seam,road]=pigments;
  art.ground={...art.ground,tint:ground};
  if(art.groundVariation)art.groundVariation={...art.groundVariation,tint:seam};
  art.road={...art.road,tint:road};
  if(night){
   const flags=art.ground.key==='flagstone';
   if(flags||art.ground.key==='cobble'){
    art.ground={...art.ground,tileMetres:5.1};
    art.groundVariation={...(flags?streetSetts:s.flagstone),tint:seam};
   }
   // Keep the earth of the dry moat. Elsewhere, square moonlit setts
   // make individual paving courses readable at the walking camera.
   if(art.road.key!=='earth')art.road={...nightSetts,tint:road};
   art.fixtures='fortress';
   art.propTints={stone:'#788BAE',foliage:'#58768A',timber:'#897F90'};
  }else if(shade){
   if(area.id==='S12'||area.id==='B17')art.fixtures='fortress';
   art.propTints={stone:'#A4B0BF',foliage:'#94A698',timber:'#C4B4A6'};
  }else if(!vault)art.propTints={stone:'#F3ECD9',foliage:'#ECF5D4',timber:'#F7DEBB'};
  if(night||shade||vault){
   art.paving={...art.paving,tint:road};
   art.grass={...art.grass,tint:seam};
   art.water={...art.water,tint:night?'#6385AB':shade?'#AAC3D2':'#89A9B6'};
   art.facadeTint=night?'#ECF1FF':shade?'#BBCBE0':area.id==='U2-04'?'#FFEDD1':'#C4D5F4';
  }
 }
 return art;
}

/** The field and the offline chart use the same pigments, lighting and UV drift. */
export function riverGroundStyle(key:string){
 const town=key==='3',dock=key==='33',marsh=key==='32',vault=key==='34';
 // Cold reflected skylight on the ground, open-water colour and lighter silty shallows.
 const palette:Record<string,string[]>={
  '3':['#CBDAAD','#DCE0CF','#F4EDD9','#12576C','#56ABA5'],
  '31':['#E2E6ED','#EEF3FF','#EFE8D8','#193F61','#53A4AB'],
  '32':['#CCDBB7','#D9E4B3','#FFF0D7','#20565B','#68A997'],
  '33':['#CDD5D1','#B6CBB4','#DDD2C1','#145268','#57ABAB'],
  '34':['#DAE4EF','#829C9A','#C8D7E1','#090D12','#0E1B1D']
 };
 const [soil,variation,road,deep,shallow]=palette[key];
 return {
  soil,variation,road,deep,shallow,
  light:[town?1.06:dock?1.01:1.04,.018,town?1:0,marsh ? .3 : dock ? .50 : .78],
  drift:[dock ? .09 : 1.15,dock?0:1,dock||vault?0:.38,marsh||key==='31' ? .36 : 0]
 };
}

/** Names of the already constructed walk surfaces. Other surfaces such as
 * woven rugs retain their own material; a rug is not recolored paving. */
export function mapArtSurface(profile:MapArtProfile,name:string):MapArtSurface|undefined {
 if(name==='Ground')return profile.ground;
 if(name==='Road')return profile.road;
 if(name==='TownSquare')return profile.square;
 if(name==='GrassCover')return profile.grass;
 if(name==='RoomFoundationStone')return profile.courtyard??roomCourt;
 if(name==='ResidenceStoneFloor'||name==='HearthStone'||name==='Flagstone')return profile.paving;
 return undefined;
}

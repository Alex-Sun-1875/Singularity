import type {AreaDef} from '../../core/Contracts';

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
 readonly fixtures?:'mine'|'hearth'|'crypt'|'fortress';
 readonly road:MapArtSurface;
 readonly grass:MapArtSurface;
 readonly paving:MapArtSurface;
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
const workedFloor=surface('flagstone',7.4,'#D5C4AE','worked-floor-v4');
const profile=(family:MapArtFamily,ground:MapArtSurface,road:MapArtSurface,stone='#FCF7E7',foliage='#EDFFE0'):MapArtProfile=>({
 family,ground,road,grass:s.meadow,paving:s.flagstone,wood:s.wood,water:s.water,
 propTints:{stone,foliage,timber:'#FFF4DE'},
});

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
 'S01-T1':{ground:{...periodOak,tint:'#F1E4D1'},road:periodOak,wood:periodOak},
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
  // The river towns use warm, silted setts. The imperial streets alternate
  // frost-grey paving with smaller dressed stones at thresholds and walls.
  if(area.id.startsWith('B')){
   art.ground={...art.ground,tint:ground==='wet-earth'?'#E0D3BF':'#E5D6BF'};
   if(ground==='cobble'||ground==='flagstone')art.groundVariation={...tidalSilt,tint:'#DFCDB4'};
   art.road={...art.road,tint:'#F7E5CD'};
  }else if(/^F\d{2}$/.test(area.id)){
   if(ground==='flagstone'||ground==='cobble'){
    art.ground={...art.ground,tint:'#C2C6C9',tileMetres:5.6};
    art.groundVariation={...(ground==='flagstone'?streetSetts:s.flagstone),tint:'#B7B5B1'};
   }
   art.road={...art.road,tint:'#EADBC5'};
  }
 }
 // Reserve the coolest slate for the inner citadel. Keep the outside
 // streets in daylight and the weathered limestone of the old abbeys.
 if(['F06','F11','F13','F14','F15','F17'].includes(area.id)){
  art.fixtures='fortress';
  const inner=area.id==='F13'||area.id==='F15';
  art.ground={...art.ground,tint:inner?'#757C8B':'#90969E'};
  if(art.groundVariation)art.groundVariation={...art.groundVariation,tint:inner?'#87848B':'#999695'};
  art.road={...art.road,tint:inner?'#B9A995':'#CEBDA8'};
  art.paving={...art.paving,tint:'#ACA8A0'};
  art.propTints={stone:'#BDBCC3',foliage:'#AABD9B',timber:'#DDC9AA'};
 }else if(area.id==='S12'||area.id==='B17'){
  art.fixtures='fortress';
  art.ground={...art.ground,tint:'#969A93'};
  if(art.groundVariation)art.groundVariation={...art.groundVariation,tint:'#9A947E'};
  art.road={...art.road,tint:'#C7BCA4'};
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
 if(name==='ResidenceStoneFloor'||name==='RoomFoundationStone'||name==='HearthStone'||name==='Flagstone')return profile.paving;
 return undefined;
}

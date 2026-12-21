import type {InteractionDef} from '../../core/Contracts';

// The hooves stand inside the rail. Keep the quest marker above the antlers.
export const WHITE_STAG={site:'egg-road-bridge',dx:-.32,dz:-.28,markerHeight:3.1} as const;

// Metres at the walking camera. The cutout already includes its perspective.
// Small, upright pieces of the surroundings. The actual findings are read
// when inspecting the site, so no footprint or tyre mark is painted over it.
const trailSizes={
 wreck:[1.72,.92,.94], branch:[1.72,.69,.78], snag:[1.48,.97,.97], ledge:[1.58,.83,.91],
 haul:[1.62,.91,.93], rushes:[1.62,.91,.81], rail:[1.58,.96,.87],
} as const;
const sizes={
 ...trailSizes,
 'white-stag':[2.05,1.85,1.25],
 board:[2.26,2.17,1.04], direction:[1.46,1.56,.82], lectern:[1.56,1.5,1.09], chart:[2.02,1.58,1.49],
 stele:[1.81,1.84,1.14], cairn:[1.16,.95,.87], parcel:[1.94,1.53,1.35], mail:[1.17,1.24,.84],
 bell:[1.78,1.92,1.02], valve:[1.26,1.19,.85], drum:[1.76,1.55,1.28], scales:[1.68,1.5,1.17],
 mooring:[1.95,1.61,1.65], dial:[1.51,1.38,1.12], lamp:[1.29,1.49,.92], banner:[1.57,1.9,.88],
 key:[1.18,1.25,.87], tools:[1.8,1.58,1.12], cook:[1.77,1.51,1.36], bread:[1.43,1.32,1.08],
 seat:[1.35,1.36,1.07], bolt:[1.91,1.15,1.7], scope:[1.54,1.58,1.15], samples:[1.56,1.36,1.12],
 orders:[1.31,1.26,1.08], pennant:[1.4,1.52,.81], wheel:[1.62,1.38,1.23], gear:[1.42,1.21,1.03],
} as const;
type Prop=keyof typeof sizes;

// Keep discovery and sequence in TreasureSystem. Use the physical support of
// the evidence, including for notes tucked under a machine or a shipping seal.
const clues:Readonly<Record<string,Prop>>={
 'grain-lead':'orders','grain-seal':'scales','honey-lead':'mail','honey-seal':'parcel',
 'copper-lead':'parcel','copper-seal':'gear','coach-lead':'orders','coach-seal':'chart',
 'beacon-lead':'mail','beacon-seal':'lamp','tide-lead':'orders','tide-seal':'mail',
 'military-0':'parcel','military-1':'stele','military-2':'key',
 'forge-0':'lectern','forge-1':'tools','forge-2':'tools',
 'oath-0':'stele','oath-1':'stele','oath-2':'key',
 'highland-balance-0':'gear','highland-balance-1':'scales','highland-balance-2':'lamp',
 'highland-signal-0':'pennant','highland-signal-1':'bell','highland-signal-2':'stele',
 'highland-bridge-0':'drum','highland-bridge-1':'parcel','highland-bridge-2':'mail',
 'highland-coldlight-0':'direction','highland-coldlight-1':'valve','highland-coldlight-2':'key',
 'highland-blueprint-setting-1-0':'parcel','highland-blueprint-setting-1-1':'tools',
 'highland-blueprint-engraving-1-0':'stele','highland-blueprint-engraving-1-1':'lectern',
 'highland-blueprint-casting-1-0':'mooring','highland-blueprint-casting-1-1':'orders',
};
// The sunless districts have their own built-in stone fittings. A tattered
// standard and an engraved survey dial replace the open-air variants.
function sprite(prop:Prop,slate:boolean){
 if(!slate)return 'wayside-'+prop;
 const substitutes:Partial<Record<Prop,Prop>>={pennant:'banner',samples:'dial',scope:'dial',wheel:'gear',scales:'chart',wreck:'ledge',branch:'snag',haul:'ledge',rushes:'snag',rail:'ledge'};
 return 'slate-'+(substitutes[prop]??prop);
}
export function clueArt(id:string,slate=false){
 const prop=clues[id]??'mail';
 return {key:sprite(prop,slate),height:sizes[prop][1]*.94};
}

const actions:Readonly<Record<string,Prop>>={
 journey_board:'board',hunting_guide:'chart',highland_errand_board:'board',highland_patrol_post:'direction',
 growing_rematch:'banner',letter:'mail',independent_clue:'lectern',secret_pass:'direction',
 release_workers:'bolt',disable_trap:'dial',finish:'chart',skill_archive:'orders',
};

// Content IDs stay stable when the player switches languages. Match individual
// sites before event families, e.g. a bell's counterweight is part of its frame.
const sites:Readonly<Record<string,Prop>>={
 [WHITE_STAG.site]:'white-stag','egg-road-tracks':'branch','egg-road-rope':'drum','egg-road-gate':'orders',
 'egg-road-birch':'branch','egg-road-ledger':'orders','egg-road-sluice':'drum','egg-road-mine':'mooring',
 'egg-road-quarry':'drum','egg-road-oil':'lamp','egg-road-beacon':'lamp',
 's06-cook':'cook','u101-living':'cook','u104-bread':'bread','dg-clock-axis':'gear',
 'side-valley-tracks':'snag','field-hunt-tracks':'branch',
 'river-reeds':'rushes','investigate-B13':'rushes',
 's01-streets':'direction','s01-memorial':'stele','s01-riverwall':'stele',
 's02-manifest':'lectern','s02-rope':'mooring','s02-slope':'wreck','c1-warning':'direction',
 's03-witness':'board','s03-graves':'stele','s03-dated-grave':'stele','s03-hedge':'direction',
 's04-hammer':'wheel','s04-blind':'banner','s05-keeper':'direction',
 's06-reed':'rushes','s06-routes':'mail','s07-huntbook':'lectern','s07-latch':'bolt','s07-receipts':'orders',
 's08-fault':'ledge','s08-drag':'haul','s09-payroll':'board','s09-sideentry':'banner','s09-order':'orders',
 's10-pillar-marks':'stele','s10-detention':'orders','s11-horizon':'scope','s11-stair':'cairn',
 's12-command':'orders','s12-swordtrace':'stele','s12-coldlight':'samples',
 's13-witness':'board','s13-ladder':'drum','s13-workmarks':'gear','s13-sequence-runes':'stele','s13-sling':'drum',
 's14-contract':'lectern','s14-huntroute':'chart','s14-sidedoor':'bolt','s14-clock':'board',
 's15-steps':'direction','s15-canal':'stele','s15-pressure':'chart','s16-fork':'stele','s16-mail':'mail',
 's17-sealed':'stele','s17-track':'snag','s17-echo':'cairn','s18-transfer':'orders','s18-road':'direction',
 's18-ration':'board','s19-hammer':'wheel','s19-survivor':'mail','s19-arrowline':'rail','s19-wheeltrack':'wreck',
 's20-sign':'direction','s20-view':'scope','t1-sample':'samples','t2-notice':'board','t3-measure':'chart',
 't4-courier':'parcel','t4-warehouse':'parcel','t5-watch':'board','u101-watch':'mail','u102-wedge':'bolt',
 'u102-ramp':'cairn','u103-ladder':'mooring','u103-marks':'stele','u105-precision-disarm':'dial',
 'u105-tools':'tools','u201-dry':'direction','u201-gate-map':'chart','u201-pipe':'valve',
 'c1-mill-relight':'lamp','c1-mill-rescue':'valve','c1-exit-anchor':'mooring','s13-evacuate':'drum',
 'c1-nailos-key':'key','c1-nailos-trail':'bell','c1-detention-roll':'board','border-mill':'banner',
 'border-camp':'banner','border-watch':'banner','highland-workers':'dial','highland-hunt':'parcel',
 'highland-ridge':'banner','c2-gareth-banner':'banner','c2-ridge-alarm':'bell','c2-hrag-aftermath':'board',
 'm4-contact':'lamp','m6-verify-cargo':'scales','m8-final-choice':'dial','b04-mirror-test':'samples',
 'q3-identify':'mooring','q6-weigh':'scales','river-bells':'bell','river-seals':'parcel','river-roll':'board',
 'river-home':'board','b11-open-arm':'drum','f17-release':'drum','h03-evacuate':'drum',
 'side-bridge-inspect':'banner','side-bridge-return-check':'direction','side-forge-inspect':'haul',
 'c2-quarry-ledger':'parcel','c2-quarry-witness':'direction','c2-witness-safe':'direction',
 'c2-ledger-safe':'board','side-ledger-witness':'direction','f14-side-cosmetic':'parcel',
 'side-repairs-support':'drum','highland-errand-road-0':'direction','highland-errand-road-1':'lectern',
 'highland-errand-salvage-0':'tools','highland-errand-salvage-1':'tools',
};

// An observation point shows a local detail of its own district.
const survey:Readonly<Record<string,Prop>>={
 H01:'wheel',H02:'gear',H03:'tools',H04:'wreck',H05:'gear',H06:'mail',H07:'ledge',H08:'pennant',
 H09:'wheel',H10:'drum',H11:'orders',H12:'rail',H13:'stele',H14:'snag',H15:'mooring',H16:'haul',H17:'ledge',
 B01:'cairn',B02:'branch',B03:'mooring',B04:'lamp',B05:'bread',B06:'scales',B07:'gear',B08:'stele',
 B09:'parcel',B10:'mooring',B11:'drum',B12:'valve',B13:'rushes',B14:'wheel',B15:'wreck',B16:'mooring',B17:'stele',B18:'mail',
 F01:'parcel',F02:'wreck',F03:'bolt',F04:'tools',F05:'pennant',F06:'orders',F07:'rail',F08:'stele',
 F09:'scope',F10:'gear',F11:'ledge',F12:'bread',F13:'pennant',F14:'tools',F15:'lectern',F16:'haul',F17:'valve',
 'U1-06':'stele','U1-07':'tools','U1-08':'valve','U1-09':'gear','U1-10':'lamp',
 'U2-02':'stele','U2-03':'valve','U2-04':'seat','U2-05':'gear','U2-06':'orders','U2-07':'dial','U2-08':'ledge','U2-09':'tools',
};
function siteProp(o:InteractionDef):Prop{
 const id=o.eventId??o.id;
 if(sites[id]||actions[o.action])return sites[id]??actions[o.action];
 if(id.startsWith('campaign-clue-'))return survey[id.slice('campaign-clue-'.length)]??'cairn';
 if(id.startsWith('investigate-'))return 'chart';
 if(o.action==='pet_journey'){
  const part=/:switch:([0-2])$/.exec(o.id);
  return part?(['tools','gear','bolt']as const)[Number(part[1])]:'parcel';
 }
 if(id.startsWith('explore-table-bread-'))return 'bread';
 if(id.startsWith('explore-witness-seat-'))return 'seat';
 if(id.startsWith('explore-return-tools-'))return 'tools';
 if(id.endsWith('skill-archive'))return 'orders';
 if(/bell|clock|alarm-splice/.test(id))return 'bell';
 if(/rope|sling|anchor|ridge-trap|waterline|lantern-trail/.test(id))return 'mooring';
 if(/lamp|lantern|beacon|coldlight/.test(id))return 'lamp';
 if(/valve|pressure|sluice|water-channel|furnace|kiln/.test(id))return 'valve';
 if(/hoist|winch|latch|brake|open-vault|open-exit|open-service|bridge-load|disarm/.test(id))return 'drum';
 if(/reading/.test(id))return 'lectern';
 if(/oath-(north|east|west)|test|failsafe|contact|array|mirror|isolate|safety/.test(id))return 'dial';
 if(/inscription|carving|dawn-|oath|angle-|rubbing|runes/.test(id))return 'stele';
 if(/tracks|traces|wind|reeds|echo|mark$/.test(id))return 'cairn';
 if(/cargo|supply|armory|tag|salvage|field-arms|bridge-reward|seal|number|tools/.test(id))return 'parcel';
 if(/battle|boss|front|guard|rematch|hunt-start|warning|clear-/.test(id))return 'banner';
 if(/road|exit|post|watch|crossing|outpost|stairs/.test(id))return 'direction';
 if(/letter|courier|mail|return-contract/.test(id))return 'mail';
 if(/route|measure|hunt|valley|survey|brief|table|demonstrate/.test(id))return 'chart';
 if(/notice|public|nameplates|evacuate|register|roll/.test(id))return 'board';
 return 'lectern';
}

export function interactionArt(o:InteractionDef,slate=false){
 const prop=siteProp(o);
 return {key:sprite(prop,slate),size:sizes[prop],trail:prop in trailSizes};
}

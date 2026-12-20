import type {AreaDef} from '../assets/scripts/core/Contracts';

// Isolated combat fixtures. Only spawn geometry and combat profiles belong here.
// No story gates, locations, dialogue, resources or progression are loaded.
const fields:Pick<AreaDef,'id'|'width'|'depth'|'spawn'|'enemies'>[]=[
 {"id":"S10","width":144,"depth":136,"spawn":{"x":0,"z":-23},"enemies":[{"id":"s10-captain","kind":"captain","bossId":"BOSS_R1","templateId":"BOSS_R1","contentId":"BOSS_R1","level":10,"x":0,"z":5}]},
 {"id":"S13","width":148,"depth":136,"spawn":{"x":0,"z":-12},"enemies":[{"id":"campaign-S13-ELITE_01-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_01","contentId":"ELITE_01","level":8,"bossId":"ELITE_01","hp":475}]},
 {"id":"U1-11","width":96,"depth":112,"spawn":{"x":0,"z":-45},"enemies":[{"id":"u111-nailos","kind":"captain","bossId":"BOSS_NAILOS","templateId":"BOSS_NAILOS","contentId":"BOSS_NAILOS","level":6,"x":0,"z":15}]},
 {"id":"H05","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"side-boss-forge","bossId":"SIDE_C2_FORGE","templateId":"ELITE_05","contentId":"SIDE_C2_FORGE","kind":"shield","level":12,"x":8,"z":14}]},
 {"id":"H07","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"side-boss-bridge","bossId":"SIDE_C2_BRIDGE","templateId":"BOSS_R1","contentId":"SIDE_C2_BRIDGE","kind":"captain","level":17,"x":20,"z":10}]},
 {"id":"H08","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-H08-BOSS_R2-1","kind":"captain","x":0,"z":42,"templateId":"BOSS_R2","contentId":"BOSS_R2","level":18,"bossId":"BOSS_R2","hp":507}]},
 {"id":"H14","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-H14-ELITE_02-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_02","contentId":"ELITE_02","level":17,"bossId":"ELITE_02","hp":907}]},
 {"id":"H17","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"beast-h17-ridgebreaker","kind":"captain","templateId":"BEAST_RIDGEBREAKER","contentId":"BEAST_RIDGEBREAKER","x":0,"z":42,"level":18,"bossId":"BEAST_RIDGEBREAKER"}]},
 {"id":"H18","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-H18-BOSS_GARETH-1","kind":"captain","bossId":"BOSS_GARETH","templateId":"BOSS_GARETH","contentId":"BOSS_GARETH","level":17,"x":0,"z":15}]},
 {"id":"H19","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"h19-hrag","kind":"captain","bossId":"BEAST_HRAG","templateId":"BEAST_HRAG","contentId":"BEAST_HRAG","level":20,"x":0,"z":15}]},
 {"id":"B10","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-B10-BOSS_R3-1","kind":"captain","x":0,"z":15,"templateId":"BOSS_R3","contentId":"BOSS_R3","level":30,"bossId":"BOSS_R3","hp":631}]},
 {"id":"B14","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-B14-ELITE_03-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_03","contentId":"ELITE_03","level":27,"bossId":"ELITE_03","hp":1485}]},
 {"id":"F13","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-F13-BOSS_R4-1","kind":"captain","x":0,"z":15,"templateId":"BOSS_R4","contentId":"BOSS_R4","level":38,"bossId":"BOSS_R4","hp":3337}]},
 {"id":"F17","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-F17-ELITE_04-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_04","contentId":"ELITE_04","level":36,"bossId":"ELITE_04","hp":1770}]},
 {"id":"U1-06","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-U1-06-ELITE_06-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_06","contentId":"ELITE_06","level":16,"bossId":"ELITE_06","hp":1023}]},
 {"id":"U1-07","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-U1-07-ELITE_05-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_05","contentId":"ELITE_05","level":19,"bossId":"ELITE_05","hp":1408}]},
 {"id":"U1-09","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"side-boss-orders","bossId":"SIDE_C2_ORDERS","templateId":"ELITE_06","contentId":"SIDE_C2_ORDERS","kind":"shield","level":15,"x":0,"z":-2}]},
 {"id":"U2-03","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-U2-03-ELITE_07-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_07","contentId":"ELITE_07","level":24,"bossId":"ELITE_07","hp":1604}]},
 {"id":"U2-05","width":360,"depth":240,"spawn":{"x":-76.4062,"z":-53.3125},"enemies":[{"id":"u205-sails","kind":"captain","bossId":"BEAST_SAILS","templateId":"BEAST_SAILS","contentId":"BEAST_SAILS","level":26,"x":94,"z":-42}]},
 {"id":"U2-07","width":144,"depth":128,"spawn":{"x":0,"z":-40},"enemies":[{"id":"campaign-U2-07-ELITE_08-1","kind":"captain","x":0,"z":15,"templateId":"ELITE_08","contentId":"ELITE_08","level":26,"bossId":"ELITE_08","hp":1670}]},
];
export const combatFields:Record<string,AreaDef>=Object.fromEntries(fields.map(field=>[field.id,{
 ...field,name:field.id,subtitle:'',kind:'wild',palette:'meadow',atlas:{x:0,z:0},
 exits:[],objects:[],buildings:[],obstacles:[],checkpoint:false,
}]));

import {DOCK_POSTINGS,type DockStop} from '../chapters/chapter-01/DockBounties';

// Stable IDs are part of the saved order and its signed receipt. Keep board order explicit.
export const GUILD_BOARDS=[
 {id:'dock',level:6,cap:8,chapter:1,legend:false,jobs:['seal','fang','gear']},
 {id:'pass',level:9,cap:10,chapter:1,legend:false,jobs:['whistle','sentry','wages']},
 {id:'foothill',level:11,cap:14,chapter:2,legend:false,jobs:['hearth','lantern','stamp']},
 {id:'pit',level:15,cap:17,chapter:2,legend:false,jobs:['bridge','scale','mine']},
 {id:'heights',level:18,cap:20,chapter:2,legend:false,jobs:['ridge','sling','badge']},
 {id:'estuary',level:21,cap:24,chapter:3,legend:false,jobs:['rescue','sails','howl']},
 {id:'tide',level:25,cap:29,chapter:3,legend:false,jobs:['bell','keeper','pilot']},
 {id:'east',level:30,cap:30,chapter:3,legend:false,jobs:['ferry','reeds','ticket']},
 {id:'mountainLegend',level:20,cap:80,chapter:2,legend:true,jobs:['kiln','furnace','forgery']},
 {id:'riverLegend',level:25,cap:80,chapter:3,legend:true,jobs:['diver','courier','beacon']},
] as const;
export type GuildBoard=typeof GUILD_BOARDS[number];
export type GuildJob=GuildBoard['jobs'][number];
export const GUILD_JOBS:GuildJob[]=GUILD_BOARDS.flatMap(g=>Array.from<GuildJob>(g.jobs));
export const isGuildJob=(kind?:string):kind is GuildJob=>GUILD_JOBS.some(id=>id===kind);
export const boardFor=(kind:GuildJob)=>GUILD_BOARDS.find(g=>g.jobs.some(id=>id===kind))!;
export const legendary=(kind?:string)=>isGuildJob(kind)&&boardFor(kind).legend;
export const emptyCounts=()=>Object.fromEntries(GUILD_JOBS.map(id=>[id,0])) as Record<GuildJob,number>;
type Stop=DockStop;
type Route=[Stop,Stop,Stop];
const at=(x:number,z:number,enemy?:string,capture=false):Stop=>({x,z,enemy,capture});
export const GUILD_POSTINGS:Record<GuildJob,{area:string;art:string;chase:string;routes:[Route,Route,Route]}>={
 ...DOCK_POSTINGS,
 whistle:{area:'S17',art:'contract-trail-v1',chase:'BEAST_THORN_ALPHA',routes:[
  [at(34,0),at(3,29,'BEAST_THORN_ALPHA'),at(-23,4)],
  [at(-32,2),at(-14,-29,'BEAST_HOUND'),at(21,-19)],
  [at(15,-28),at(30,11,'BEAST_HOUND'),at(-7,23,'BEAST_THORN_ALPHA')],
 ]},
 sentry:{area:'S11',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(-6,33),at(-32,-2),at(-1,-23,'R1-1',true)],
  [at(15,-22),at(20,-10,'R1-1',true),at(17,23)],
  [at(28,19),at(-15,14),at(-24,-10,'R1-1',true)],
 ]},
 wages:{area:'S13',art:'contract-watch-v1',chase:'MACHINE_SCRAP_SCARAB',routes:[
  [at(-37,-11),at(8,-32,'MACHINE_SCRAP_SCARAB'),at(27,3)],
  [at(22,-5),at(8,22),at(-37,7)],
  [at(-23,7),at(-29,-22),at(16,-23)],
 ]},
 hearth:{area:'H03',art:'contract-watch-v1',chase:'MACHINE_CINDER_CRAWLER',routes:[
  [at(18,-30),at(32,11),at(-7,23)],
  [at(2,20),at(-25,4),at(-1,-32)],
  [at(-22,-27),at(27,-21,'MACHINE_CINDER_CRAWLER'),at(21,17)],
 ]},
 lantern:{area:'H03',art:'contract-trail-v1',chase:'BEAST_SCREE_HOUND',routes:[
  [at(31,20),at(-18,26,'BEAST_SCREE_HOUND'),at(-24,-10)],
  [at(-31,-17),at(0,-22,'BEAST_SCREE_HOUND'),at(32,-3)],
  [at(23,0),at(7,19,'BEAST_SCREE_HOUND'),at(-23,16)],
 ]},
 stamp:{area:'H03',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(-27,24),at(-27,-20),at(15,-20,'R1-1',true)],
  [at(5,-19),at(25,3),at(-1,29)],
  [at(11,32),at(-33,13),at(-6,-20,'R1-1',true)],
 ]},
 bridge:{area:'H07',art:'contract-watch-v1',chase:'BEAST_FROST_HOUND',routes:[
  [at(-22,-28),at(26,-20),at(14,19,'BEAST_FROST_HOUND')],
  [at(26,17),at(-7,21),at(-32,-6)],
  [at(-38,5),at(0,-20,'BEAST_SCREE_HOUND'),at(23,-2)],
 ]},
 scale:{area:'H04',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(34,-15),at(18,26),at(-21,15)],
  [at(-12,17),at(-9,-19),at(11,-27,'R1-1',true)],
  [at(0,-34),at(36,-3,'R1-1',true),at(5,25)],
 ]},
 mine:{area:'H05',art:'contract-watch-v1',chase:'MACHINE_CINDER_CRAWLER',routes:[
  [at(11,33),at(-32,12,'MACHINE_CINDER_CRAWLER'),at(-6,-21)],
  [at(-19,-24),at(15,-18),at(28,14)],
  [at(37,6),at(-3,32),at(-29,1)],
 ]},
 ridge:{area:'H14',art:'contract-trail-v1',chase:'BEAST_FROST_HOUND',routes:[
  [at(-38,5),at(-8,-30),at(25,-8,'BEAST_FROST_HOUND')],
  [at(17,-13),at(18,16),at(-20,22,'BEAST_QUARRY_MAW')],
  [at(-12,32),at(-35,-7,'BEAST_FROST_HOUND'),at(4,-26)],
 ]},
 sling:{area:'H15',art:'contract-watch-v1',chase:'MACHINE_CINDER_CRAWLER',routes:[
  [at(1,-34),at(34,-2),at(5,24)],
  [at(11,17,'MACHINE_CINDER_CRAWLER'),at(-20,13),at(-22,-22)],
  [at(-34,-16),at(14,-30),at(28,7)],
 ]},
 badge:{area:'H10',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(38,6),at(-3,31,'R1-1',true),at(-27,1)],
  [at(-36,-4),at(-11,-20),at(27,-16)],
  [at(23,-27),at(16,14,'R1-1',true),at(-13,23)],
 ]},
 rescue:{area:'B02',art:'contract-watch-v1',chase:'BEAST_HOUND',routes:[
  [at(-13,32),at(-34,-7,'BEAST_HOUND'),at(4,-24)],
  [at(-5,-19),at(24,-7),at(13,26)],
  [at(26,24),at(-24,25,'BEAST_HOUND'),at(-24,-15)],
 ]},
 sails:{area:'B02',art:'contract-watch-v1',chase:'BEAST_HOUND',routes:[
  [at(-34,-16),at(13,-28),at(26,7)],
  [at(18,13),at(4,22),at(-31,7)],
  [at(-31,19),at(-24,-25),at(20,-19)],
 ]},
 howl:{area:'B02',art:'contract-trail-v1',chase:'BEAST_HOUND',routes:[
  [at(23,-27),at(29,16,'BEAST_HOUND'),at(-12,21,'BEAST_THORN_ALPHA')],
  [at(-2,20),at(-25,0,'BEAST_HOUND'),at(-3,-29)],
  [at(-16,-30),at(31,-17),at(18,21,'BEAST_THORN_ALPHA')],
 ]},
 bell:{area:'U2-02',art:'contract-watch-v1',chase:'BEAST_CAVE_SPIDER',routes:[
  [at(13,21),at(-23,23,'BEAST_CAVE_SPIDER'),at(-22,-14)],
  [at(-21,-5),at(4,-22,'BEAST_ROCK_SCORPION'),at(32,2)],
  [at(33,-10),at(14,30),at(-26,12)],
 ]},
 keeper:{area:'B07',art:'contract-trail-v1',chase:'BEAST_IRON_HIDE',routes:[
  [at(-32,19),at(-22,-24),at(19,-17,'BEAST_IRON_HIDE')],
  [at(9,-18),at(24,7,'BEAST_SCREE_HOUND'),at(-7,28)],
  [at(5,33),at(-35,7,'BEAST_IRON_HIDE'),at(-9,-24)],
 ]},
 pilot:{area:'B02',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(-16,-31),at(30,-16,'R1-1',true),at(16,19)],
  [at(18,28),at(-12,20),at(-30,-11,'R1-1',true)],
  [at(-38,-1),at(-2,-31),at(29,-4,'R1-1',true)],
 ]},
 ferry:{area:'B16',art:'contract-watch-v1',chase:'BEAST_BRAMBLE_BOAR',routes:[
  [at(27,-1),at(13,29,'BEAST_BRAMBLE_BOAR'),at(-24,11)],
  [at(-15,15),at(-20,-13,'BEAST_BRAMBLE_BOAR'),at(17,-25)],
  [at(11,-33),at(36,3),at(0,26)],
 ]},
 reeds:{area:'B13',art:'contract-trail-v1',chase:'BEAST_BRAMBLE_BOAR',routes:[
  [at(11,63),at(-80,-2,'BEAST_BRAMBLE_BOAR'),at(-19,-43)],
  [at(-34,-29),at(45,-20),at(59,35,'BEAST_THORN_ALPHA')],
  [at(89,19),at(-22,59),at(-72,-7,'BEAST_HOUND')],
 ]},
 ticket:{area:'B16',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(-38,-1),at(-2,-31),at(25,2,'R1-1',true)],
  [at(36,-1),at(14,18),at(-25,19,'R1-1',true)],
  [at(-19,29),at(-33,-13),at(9,-25)],
 ]},
 kiln:{area:'H17',art:'contract-trail-v1',chase:'BEAST_SCREE_HOUND',routes:[
  [at(12,-51),at(54,5,'BEAST_SCREE_HOUND'),at(0,42,'BEAST_ASH_ALPHA')],
  [at(15,35),at(-41,17,'BEAST_SCREE_HOUND'),at(-28,-40,'BEAST_ASH_ALPHA')],
  [at(-46,-32),at(30,-42,'BEAST_SCREE_HOUND'),at(44,20,'BEAST_ASH_ALPHA')],
 ]},
 furnace:{area:'U1-07',art:'contract-watch-v1',chase:'MACHINE_CINDER_CRAWLER',routes:[
  [at(55,18),at(-14,47),at(-46,-7,'MACHINE_CINDER_CRAWLER')],
  [at(-42,7),at(-13,-38,'MACHINE_CINDER_CRAWLER'),at(49,-18)],
  [at(43,-35),at(42,33,'MACHINE_CINDER_CRAWLER'),at(-29,35)],
 ]},
 forgery:{area:'H15',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(-29,45),at(-50,-20),at(15,-40,'R1-1',true)],
  [at(24,-45),at(45,-5),at(12,46,'R1-1',true)],
  [at(32,43),at(-44,32),at(-35,-31,'R1-1',true)],
 ]},
 diver:{area:'U2-02',art:'contract-watch-v1',chase:'BEAST_CAVE_SPIDER',routes:[
  [at(-45,-33),at(30,-41,'BEAST_CAVE_SPIDER'),at(42,19)],
  [at(42,5),at(-1,40,'BEAST_ROCK_SCORPION'),at(-53,3)],
  [at(-53,21),at(-28,-43,'BEAST_ROCK_SCORPION'),at(40,-23)],
 ]},
 courier:{area:'B02',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(40,-35),at(41,33,'R1-1',true),at(-28,34)],
  [at(-12,36),at(-44,-7),at(4,-47,'R1-1',true)],
  [at(-15,-50),at(40,-18),at(22,39,'R1-1',true)],
 ]},
 beacon:{area:'B07',art:'contract-trail-v1',chase:'BEAST_HOUND',routes:[
  [at(32,44,'BEAST_HOUND'),at(-43,30),at(-33,-30,'BEAST_THORN_ALPHA')],
  [at(-38,-16),at(15,-38,'BEAST_IRON_HIDE'),at(51,11)],
  [at(58,-5),at(12,49,'BEAST_HOUND'),at(-47,13,'BEAST_THORN_ALPHA')],
 ]},
};

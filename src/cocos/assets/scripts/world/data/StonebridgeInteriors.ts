import type {Obstacle} from '../../core/Contracts';

/** Each cross-wall includes a real opening onto the room named in the layout.
 * Coordinates are metres in the house, measured along the X axis. */
type RoomBay={left:number;right:number;z:number;door:number;clear:number;height:number};
type HouseFabric={
 entry:'timber'|'stone';leaf:'panel'|'shell'|'strapped';roof:string;timber:string;eaves:number;
 gableX:number;gableSpan:number;rise:number;bays:readonly RoomBay[];
};
export const houseFabric:Readonly<Record<string,HouseFabric>>={
 'S01-T1':{entry:'timber',leaf:'panel',roof:'#e0a180',timber:'#a08061',eaves:3.15,gableX:4.45,gableSpan:6.65,rise:1.74,bays:[
  {left:-8.25,right:-1.88,z:1.36,door:-4.45,clear:2.65,height:1.48},
  {left:2.15,right:8.25,z:.99,door:4.35,clear:2.38,height:1.22}]},
 'S01-T2':{entry:'stone',leaf:'shell',roof:'#a4a5a6',timber:'#96765f',eaves:3.32,gableX:-3.75,gableSpan:5.62,rise:1.72,bays:[
  {left:-6.72,right:-.99,z:1.25,door:-3.75,clear:2.22,height:1.76},
  {left:.99,right:6.72,z:1.25,door:3.66,clear:2.22,height:1.76}]},
 'S01-T3':{entry:'timber',leaf:'strapped',roof:'#ad9f97',timber:'#917255',eaves:3.48,gableX:-5.12,gableSpan:7.4,rise:1.83,bays:[
  {left:-9.2,right:-1.7,z:1.82,door:-4.2,clear:3.02,height:1.36},
  {left:2.45,right:9.18,z:2.18,door:4.55,clear:2.35,height:1.58}]},
 'S01-T4':{entry:'timber',leaf:'strapped',roof:'#c7a786',timber:'#a28b68',eaves:3.32,gableX:4.9,gableSpan:6.86,rise:1.45,bays:[
  {left:-8.7,right:-1.78,z:1.34,door:-4.6,clear:2.5,height:1.45},
  {left:2.22,right:8.7,z:1.1,door:5.05,clear:3.45,height:.97}]},
 'S01-T5':{entry:'stone',leaf:'strapped',roof:'#aaaaa1',timber:'#8d7764',eaves:3.08,gableX:0,gableSpan:5.32,rise:1.42,bays:[
  {left:-6.23,right:-1.28,z:1.06,door:-3.72,clear:2.2,height:1.67}]},
 'S01-T6':{entry:'stone',leaf:'shell',roof:'#beb3a1',timber:'#988572',eaves:2.82,gableX:-5.35,gableSpan:6.36,rise:1.22,bays:[
  {left:-9.38,right:-1.95,z:1.52,door:-5.66,clear:6.55,height:.74},
  {left:1.92,right:9.26,z:1.52,door:5.60,clear:6.44,height:.74}]},
};

export function bayPartitions(id:string):Obstacle[]{
 const walls:Obstacle[]=[];
 for(const b of houseFabric[id]?.bays??[]){
  for(const [start,end] of [[b.left,b.door-b.clear/2],[b.door+b.clear/2,b.right]]){
   walls.push({kind:'wall',x:(start+end)/2,z:b.z,width:end-start,depth:.36,height:b.height});
  }
 }
 return walls;
}

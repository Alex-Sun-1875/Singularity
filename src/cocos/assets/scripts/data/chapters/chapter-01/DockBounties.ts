// The case index lives on the signed order and on its settlement receipt.
// Within a case the order's site is the current stop, not a hunting-pack slot.
export const DOCK_JOBS=['seal','fang','gear'] as const;
export type DockJob=typeof DOCK_JOBS[number];
export interface DockStop {x:number;z:number;enemy?:string;capture?:boolean}
type Route=[DockStop,DockStop,DockStop];
interface Posting {area:string;art:string;chase:string;routes:[Route,Route,Route]}
const at=(x:number,z:number,enemy?:string,capture=false):DockStop=>({x,z,enemy,capture});
export const DOCK_POSTINGS:Record<DockJob,Posting>={
 seal:{area:'S02',art:'contract-sweep-v1',chase:'R1-1',routes:[
  [at(14,-21),at(3,-7,'R1-1',true),at(-18,10)],
  [at(-14,-23),at(12,-30),at(22,-10,'R1-1',true)],
  [at(-24,12),at(-4,6),at(18,-17)],
 ]},
 fang:{area:'S19',art:'contract-trail-v1',chase:'BEAST_HOUND',routes:[
  [at(-37,5),at(-19,12,'BEAST_DUSK_HOUND'),at(4,9)],
  [at(-29,-15),at(-5,-20,'BEAST_HOUND'),at(15,-8,'BEAST_DUSK_HOUND')],
  [at(-25,22),at(6,21,'BEAST_HOUND'),at(22,7)],
 ]},
 gear:{area:'U1-01',art:'contract-watch-v1',chase:'MACHINE_SCRAP_SCARAB',routes:[
  [at(-10,-24),at(9,-12,'MACHINE_SCRAP_SCARAB'),at(-19,10)],
  [at(16,-20),at(27,4),at(10,15)],
  [at(-12,-15),at(-21,7,'MACHINE_SCRAP_SCARAB'),at(9,24)],
 ]},
};

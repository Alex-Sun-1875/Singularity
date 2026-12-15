import type {GameState} from '../../core/GameSession';
import {CHAPTER_EXPEDITIONS,expeditionEventId} from '../../chapters/chapter-02/data/ChapterExpeditions';

type State=Pick<GameState,'flags'|'progression'>;
/** Named newcomers have a physical reason to be in their eventual return area.
 * Completion leaves them there for revisits rather than respawning a duplicate. */
export function earlyNpcVisible(id:string,s:State):boolean {
 const f=s.flags;
 if(id==='early-npc-eina')return !!f['dg:letter-complete'];
 if(id==='early-npc-millwright')return !!f.workers_returned;
 if(id==='early-npc-repairs')return s.progression.secondChapter&&!!f['chapter2-side:forge:complete']&&!!f['dg:lamp-complete'];
 if(id==='early-npc-ledger')return s.progression.secondChapter&&!!f['field:arms-complete'];
 return true;
}
export type EarlyWorldKind='winch'|'valve'|'scales'|'lever'|'gauge'|'relayLamp'|'lamp'|'wheel'|'waterwheel'|'bench'|'switch'|'record';
export interface EarlyWorldState {id:string;eventId:string;kind:EarlyWorldKind;visible:boolean;complete:boolean}
const stateProps=new Set(['side-lantern-lamp','side-water-turn','c1-town-return','c2-stop-west','c2-stop-east','field-lamp-fallback','side-repairs-lamp','side-forge-bench-test','side-ledger-settle','side-repairs-settle','c2-pressure-return','c2-contact-failsafe','c2-post-settle','c2-field-hoist','c2-field-rope','c2-field-winch','h08-lower-bridge']);
// Controls retain their original prerequisites and completion flags.
const expeditionMachines:Readonly<Record<string,readonly [EarlyWorldKind,EarlyWorldKind]>>={
 balance:['scales','relayLamp'],signal:['winch','lever'],
 bridge:['lever','winch'],coldlight:['valve','gauge'],
};
const expeditionProps=CHAPTER_EXPEDITIONS.flatMap(({id,clues,controls})=>controls.map((_,index)=>({
 area:clues[index+1].area,kind:expeditionMachines[id]?.[index]??'switch',eventId:expeditionEventId(id,'control-'+index),brief:expeditionEventId(id,'brief'),
})));
for(const prop of expeditionProps)stateProps.add(prop.eventId);
export const isEarlyStateProp=(eventId:string|undefined)=>!!eventId&&stateProps.has(eventId);
/** Small content-owned state descriptions; presentation never changes a flag,
 * collision, path, reward, light budget or task completion. */
export function earlyWorldStates(area:string,f:Record<string,boolean>):EarlyWorldState[]{
 const props=expeditionProps.filter(prop=>prop.area===area).map(({eventId,brief,kind}):EarlyWorldState=>({
  id:eventId,eventId,kind,visible:!!f['early:'+brief],complete:!!f['early:'+eventId],
 }));
 return [...baseWorldStates(area,f),...props];
}
function baseWorldStates(area:string,f:Record<string,boolean>):EarlyWorldState[]{
 const has=(key:string)=>!!f[key];
 const state=(id:string,eventId:string,kind:EarlyWorldKind,visible:boolean,complete:boolean):EarlyWorldState=>({id,eventId,kind,visible,complete});
 switch(area){
  case 'S06':return [state('camp-lamp','side-lantern-lamp','lamp',has('dg:letter-complete'),has('early:side-lantern-lamp'))];
  case 'S07':return [state('mill-wheel','side-water-turn','waterwheel',has('early:side-water-request'),has('early:side-water-turn'))];
  case 'S01-T6':return [state('return-bench','c1-town-return','bench',has('workers_returned'),has('early:c1-town-return'))];
  case 'H03':return [
   state('workshop-west','c2-stop-west','lever',has('journey:task:highland-workers'),has('early:c2-stop-west')),
   state('workshop-east','c2-stop-east','lever',has('early:c2-stop-west'),has('early:c2-stop-east')),
   state('backup-lamp','field-lamp-fallback','lamp',has('dg:lamp-steady'),has('early:field-lamp-fallback')),
   state('repaired-lamp','side-repairs-lamp','lamp',has('early:side-repairs-support'),has('early:side-repairs-lamp')),
  ];
  case 'H01':return [
   state('public-bench','side-forge-bench-test','bench',has('chapter2-side:forge:complete'),has('early:side-forge-bench-test')),
   state('corrected-register','side-ledger-settle','record',has('field:arms-complete'),has('early:side-ledger-settle')),
   state('repair-return','side-repairs-settle','bench',has('early:side-repairs-request'),has('early:side-repairs-settle')),
  ];
  case 'U1-07':return [state('furnace-disconnect','c2-pressure-return','valve',has('u107_furnace_stopped'),has('early:c2-pressure-return'))];
  case 'U1-08':return [state('contact-disconnect','c2-contact-failsafe','switch',has('m4_contact'),has('early:c2-contact-failsafe'))];
  case 'H07':return [state('outpost-record','c2-post-settle','record',has('journey:task:highland-ridge'),has('early:c2-post-settle'))];
  case 'H08':return [state('mine-bridge-winch','h08-lower-bridge','wheel',true,has('m4_bridge_open'))];
  case 'H05':return [state('mine-hoist-stop','c2-field-hoist','wheel',has('early:c2-field-hoist-mark'),has('early:c2-field-hoist'))];
  case 'H15':return [state('evacuation-anchor','c2-field-rope','winch',has('early:c2-field-rope-mark'),has('early:c2-field-rope'))];
  case 'U1-09':return [state('winch-return-lever','c2-field-winch','lever',has('early:c2-field-winch-mark'),has('early:c2-field-winch'))];
  default:return [];
 }
}

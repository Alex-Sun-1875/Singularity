import {inflateSync,strFromU8} from '../../../../node_modules/three/examples/jsm/libs/fflate.module.js';
import {GameSession,type GameState} from '../../core/GameSession';
import type {WorldQuery} from '../../core/Contracts';
import type {CombatFamily} from '../../progression/common/CombatLoadouts';
import {CHECKPOINTS,ROUTES} from '../../shared/QuickData';
import {decodeJourneySnapshot} from '../../persistence/common/JourneySnapshot';
import {nextCampaignStage} from '../../journey/data/CampaignStages';
import {INTERVAL,QUICK_ID,QUICK_TEST,ORIGIN,verification,type Checkpoint} from './QuickState';

function identify(s:GameState,origin:string){
 s.receipts[QUICK_ID]=String(Date.now());
 s.receipts[ORIGIN]=origin;
 s.achievements={};
}
export function duplicateJourney(game:GameSession,world:WorldQuery){
 if(!QUICK_TEST||verification(game.state))throw new Error('无法复制此旅程');
 const state=game.snapshot();identify(state,'');
 return GameSession.restore(state,world);
}

/** Deltas are compiled into the test build. Never interpret a patch from storage. */
export function startCheckpoint(node:Checkpoint,family:CombatFamily,world:WorldQuery,timers:Record<string,number>={}){
 const index=CHECKPOINTS.indexOf(node);
 if(!QUICK_TEST||index<0||!ROUTES[family])throw new Error('此进度尚未开放');
 const data=ROUTES[family],compressed=new Uint8Array(data.length);
 for(let i=0;i<data.length;i++)compressed[i]=data.charCodeAt(i)&255;
 const changes=JSON.parse(strFromU8(inflateSync(compressed)));
 const payload:Record<string,unknown>={};
 for(let i=0;i<=index;i++)for(const change of changes[i]){
  const [path,value]=change;
  let parent:any=payload;
  for(let j=0;j<path.length-1;j++)parent=parent[path[j]];
  const field=path[path.length-1];
  if(change.length===1)delete parent[field];else parent[field]=value;
 }
 const s=decodeJourneySnapshot(payload) as GameState;
 identify(s,node.id);
 for(const [id,seconds] of Object.entries(timers)){
  if(/^([A-Za-z0-9_-]{1,96}|\*)$/.test(id)&&Number.isInteger(seconds)&&seconds>=0&&seconds<=86400)s.receipts[INTERVAL+id]=seconds;
 }
 // Only the immediately preceding victory is new. Historical kills stay ready.
 const now=Math.floor(Date.now()/1000),previous=CHECKPOINTS[index-1]?.id.split('@')[0];
 const recent=previous?.startsWith('boss_defeated:')?previous.slice(14):'';
 for(const key of Object.keys(s.receipts))if(key.startsWith('boss:v3:ready:'))s.receipts[key]=0;
 if(s.receipts['boss:v3:clock']!==undefined)s.receipts['boss:v3:clock']=now;
 const game=GameSession.restore(s,world);
 if(recent&&game.bossLoot.timing(recent).defeated){
  const delay=game.bossLoot.timing(recent).next;
  game.state.receipts['quick:round:'+recent]=delay;
  game.state.receipts['boss:v3:ready:'+recent]=now+delay;
 }
 if(s.progression.level!==node.level||s.area!==node.area||(nextCampaignStage(s)?.id??'')!==node.stage)throw new Error('进度数据已变化，请换一个节点');
 return game;
}

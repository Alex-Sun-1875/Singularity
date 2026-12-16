import {LUCKY_RING,LUCKY_RING_LEVEL} from '../../data/equipment/FieldQuestEquipment';
import {verification} from './QuickState';
import type {GameState} from '../../core/GameSession';
import {SUPPLIES} from '../../data/equipment/Supplies';

export const QUICK_LUCKY_RING_SOURCE='quick:lucky-ring';
interface Host {state():GameState;changed():void;grant(id:string,source:string):void}
export interface DevelopmentResult {ok:boolean;message:string}

/** Explicit actions on the isolated test journey. No passive immunity, free casts or story flags. */
export class DevelopmentTools {
 constructor(private host:Host){}
 get enabled(){return verification(this.host.state());}
 get luckyRingBlock(){
  const s=this.host.state();
  if(s.inventory[LUCKY_RING])return '已领取，可在背包中佩戴';
  if(s.progression.level<LUCKY_RING_LEVEL)return `需要达到 ${LUCKY_RING_LEVEL} 级`;
  return '';
 }
 private result(ok:boolean,message:string):DevelopmentResult{return {ok,message};}
 run(action:string):DevelopmentResult{
  if(!this.enabled)return this.result(false,'快速验证工具仅限 TEST 验证旅程。');
  const s=this.host.state(),p=s.player;
  if(s.status==='dead'||p.hp<=0)return this.result(false,'请先通过正常重试恢复旅程。');
  if(s.dialogue||s.dice.active)return this.result(false,'请先完成当前对话或检定。');
  let message='';
  switch(action){
   case 'refill':
    if(p.hp===p.maxHp&&p.focus===p.maxFocus)return this.result(false,'生命与职业资源已满。');
    p.hp=p.maxHp;p.focus=p.maxFocus;message='生命与职业资源已补满。';break;
   case 'supplies':{
    const definitions=Object.values(SUPPLIES);
    if(definitions.every(d=>p[d.stock]===d.capacity))return this.result(false,'药水已达携带上限。');
    for(const d of definitions)p[d.stock]=d.capacity;
    message='生命、体力、专注与法力药水已补齐。';break;
   }
   case 'lucky-ring':{
    const reason=this.luckyRingBlock;
    if(reason)return this.result(false,reason);
    this.host.grant(LUCKY_RING,QUICK_LUCKY_RING_SOURCE);
    if(!s.inventory[LUCKY_RING])return this.result(false,'暂时无法领取幸运之戒。');
    message='幸运之戒已放入背包，佩戴后暴击伤害翻倍。';break;
   }
   case 'materials':
    if((['gold','iron','runes','cores'] as const).every(key=>p[key]>=9999))return this.result(false,'金币与锻造材料已达调试上限。');
    for(const key of ['gold','iron','runes','cores'] as const)p[key]=Math.max(p[key],9999);
    message='金币、铁、符文与核心已各补至 9999。';break;
   default:return this.result(false,'未知的快速验证操作。');
  }
  this.host.changed();return this.result(true,message);
 }
}

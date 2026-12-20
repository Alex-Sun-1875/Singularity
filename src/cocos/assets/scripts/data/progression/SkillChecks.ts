import type {SkillId} from '../../progression/common/SkillChecks';
import {TREASURE_CHECKS} from '../treasure/TreasureCatalog';
export interface SkillCheckDefinition {id:string;area:string;sourceId:string;skill:SkillId;dc:number;title:string;prompt:string;successText:string;failureText:string}
export const SKILL_CHECKS:Record<string,SkillCheckDefinition>={
 ...TREASURE_CHECKS,
 'inn-lockbox':{id:'inn-lockbox',area:'S01-T1',sourceId:'t1-lockbox',skill:'sleight',dc:13,title:'遗落在旅店的铜簧匣',prompt:'旧铜锁只有一道弯簧。试着沿磨损方向把锁舌拨回去，取出无人认领的旅费。',successText:'锁舌退开。匣中有12金币与2块可回收废铁，补给仅可领取一次。',failureText:'弯簧卡进锁槽，今天无法再徒手开启。你没有失去关键物品，也不影响与弥菈谈委托。'},
};
export const INSPIRATION_SOURCES=Object.keys(SKILL_CHECKS).map(id=>'check:'+id);

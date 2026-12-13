import {CAMPAIGN_MAX_LEVEL,PLAYER_MAX_LEVEL} from '../data/CampaignProgression';
import {HUNT_EXPERIENCE_POLICY as POLICY,dailyCombatExperienceCap} from '../data/HuntingExperience';
import {BUILD_PROFILE} from '../../shared/BuildProfile';

type Receipts=Record<string,string|number|boolean>;
const DAY='hunt:daily:day',EARNED='hunt:daily:earned',CARRY='hunt:daily:carry';
const BDAY='battle:daily:day',LEVEL='battle:daily:level',TOTAL='battle:daily:earned';
const calendarDay=(now:number)=>Math.max(0,Math.min(1000000,Math.floor((now+POLICY.utcOffsetHours*3600000)/86400000)));
function allowanceDay(receipts:Receipts,now:number):number {
 const stored=Number(receipts[BDAY]??0);
 return Math.max(stored,Number.isFinite(now)?calendarDay(now):stored);
}
export function huntingExperienceView(receipts:Receipts,now:number,level=1){
 const day=allowanceDay(receipts,now);
 const startingLevel=Number(receipts[BDAY])===day?Number(receipts[LEVEL]):Math.max(1,Math.min(CAMPAIGN_MAX_LEVEL,Math.floor(level)));
 const cap=dailyCombatExperienceCap(startingLevel),oldIdle=Number(receipts[DAY])===day?Number(receipts[EARNED]??0):0;
 const actualEarned=Number(receipts[BDAY])===day?Number(receipts[TOTAL]??0):0;
 const earned=Math.min(cap,actualEarned),idleEarned=Math.min(POLICY.dailyCap,oldIdle);
 const remaining=Math.max(0,cap-actualEarned),idleRemaining=Math.max(0,POLICY.dailyCap-oldIdle);
 const rate=!remaining||!idleRemaining?0:POLICY.rates[Math.min(POLICY.rates.length-1,Math.floor(idleEarned/POLICY.dailyCap*POLICY.rates.length))];
 const maxLevel=level>=PLAYER_MAX_LEVEL,unlimited=BUILD_PROFILE.unlimitedDailyExperience&&!maxLevel;
 const materialBoost=!BUILD_PROFILE.unlimitedDailyExperience&&remaining<=0;
 return {day,startingLevel,earned,actualEarned,cap:BUILD_PROFILE.unlimitedDailyExperience?-1:cap,remaining:unlimited?Infinity:maxLevel?0:remaining,rate:unlimited?100:maxLevel?0:rate,idleEarned,idleCap:BUILD_PROFILE.unlimitedDailyExperience?-1:POLICY.dailyCap,idleRemaining:unlimited?Infinity:maxLevel?0:idleRemaining,capped:materialBoost,materialBoost,maxLevel};
}
/** Freeze the shared allowance at the first playing step/award of the day. */
export function ensureDailyExperience(receipts:Receipts,now:number,level:number){
 const day=allowanceDay(receipts,now);
 if(receipts[BDAY]===day&&receipts[DAY]===day&&receipts[LEVEL]!==undefined)return false;
 const view=huntingExperienceView(receipts,now,level);let changed=false;
 if(receipts[BDAY]!==view.day||receipts[LEVEL]===undefined){receipts[BDAY]=view.day;receipts[LEVEL]=view.startingLevel;receipts[TOTAL]=view.actualEarned;changed=true;}
 if(receipts[DAY]!==view.day){receipts[DAY]=view.day;receipts[EARNED]=0;receipts[CARRY]=0;changed=true;}
 return changed;
}
export function takeCombatExperience(receipts:Receipts,now:number,level:number,base:number,levelRemaining:number,idle=false){
 if(level>=PLAYER_MAX_LEVEL||levelRemaining<=0)return 0;
 ensureDailyExperience(receipts,now,level);const view=huntingExperienceView(receipts,now,level);
 if(BUILD_PROFILE.unlimitedDailyExperience)return Math.max(0,Math.min(Math.floor(base),Math.floor(levelRemaining)));
 const scaled=idle?Math.max(0,Math.floor(base))*view.rate+Number(receipts[CARRY]??0):Math.max(0,Math.floor(base))*100;
 const amount=Math.max(0,Math.min(Math.floor(scaled/100),view.remaining,idle?view.idleRemaining:Infinity,Math.floor(levelRemaining)));
 receipts[TOTAL]=view.actualEarned+amount;
 if(idle){receipts[EARNED]=Number(receipts[EARNED]??0)+amount;receipts[CARRY]=amount>=view.remaining||amount>=view.idleRemaining||amount>=levelRemaining?0:scaled%100;}
 return amount;
}
export function takeHuntingExperience(receipts:Receipts,now:number,base:number,levelRemaining:number){return takeCombatExperience(receipts,now,Number(receipts[LEVEL]??1),base,levelRemaining,true);}
export function validateHuntingExperience(receipts:Receipts){
 const valid=(key:string,max:number,min=0)=>typeof receipts[key]==='number'&&Number.isInteger(receipts[key])&&Number(receipts[key])>=min&&Number(receipts[key])<=max;
 const fields=[BDAY,LEVEL,TOTAL,DAY,EARNED,CARRY];
 if(fields.every(key=>receipts[key]===undefined))return;
 if(!valid(BDAY,1000000)||!valid(LEVEL,CAMPAIGN_MAX_LEVEL,1)||!valid(TOTAL,dailyCombatExperienceCap(Number(receipts[LEVEL])))||
  receipts[DAY]!==receipts[BDAY]||!valid(EARNED,POLICY.dailyCap)||!valid(CARRY,99)||
  Number(receipts[TOTAL])<Number(receipts[EARNED])||receipts[EARNED]===POLICY.dailyCap&&receipts[CARRY]!==0)
  throw new Error('无效的每日战斗经验记录');
}

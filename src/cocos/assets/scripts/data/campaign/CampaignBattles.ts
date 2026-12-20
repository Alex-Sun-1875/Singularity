import type {EnemySpawn,Point} from '../../core/Contracts';
export interface CampaignWave {label:string;enemies:EnemySpawn[];experience:{id:string;amount:number}[]}
export interface CampaignBattle {id:string;area:string;title:string;waves:CampaignWave[]}
interface CampaignFighter {templateId:string;previousTemplateId?:string;group:string;maxHp:number;damage:number;drops:boolean;deferExperience:boolean}
const fighters=new Map<string,CampaignFighter>();
/** Content-owned tuning; no reward or multiplier fields are trusted from a save. */
export const campaignFighter=(e:Pick<EnemySpawn,'id'|'templateId'>)=>{const tuned=fighters.get(e.id);return tuned&&(tuned.templateId===e.templateId||tuned.previousTemplateId!==undefined&&tuned.previousTemplateId===e.templateId)?tuned:undefined;};
export const combatGroup=(e:Pick<EnemySpawn,'id'|'templateId'|'packId'>)=>e.packId??campaignFighter(e)?.group;
export const countsForCampaignClear=(enemy:Pick<EnemySpawn,'respawnSeconds'|'bossId'|'id'>)=>!enemy.id.startsWith('bounty:')&&!enemy.respawnSeconds&&!enemy.bossId;
export const CAMPAIGN_BATTLES:CampaignBattle[]=[];
export const campaignBattle=(area:string)=>CAMPAIGN_BATTLES.find(b=>b.area===area);
export const CAMPAIGN_WAVE_INTERVAL=.7;
/** Match hunting packs' 20% wider spacing for fixed squads and reinforcements. */
export const CAMPAIGN_FORMATION:readonly Point[]=[{x:-1.08,z:-1.56},{x:1.08,z:-1.56},{x:-2.16,z:0},{x:0,z:0},{x:2.16,z:0},{x:0,z:1.56},{x:-1.08,z:1.56},{x:1.08,z:1.56}];

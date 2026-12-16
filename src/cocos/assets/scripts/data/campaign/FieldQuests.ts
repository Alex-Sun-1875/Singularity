import type {CampaignEventDef} from './CampaignEvents';
import {LUCKY_RING,LUCKY_RING_LEVEL} from '../equipment/FieldQuestEquipment';
import {fieldQuestText as text} from '../../campaign/locales/FieldQuestText';
import {EARLY_SIDE_EVENTS,EARLY_SIDE_QUESTS,EARLY_EXISTING_SIDE_EVENTS} from './EarlyChapterContent';

type Extra=Partial<CampaignEventDef>;
const step=(id:string,area:string,key:Parameters<typeof text>[0],requires:string[],flag:string,extra:Extra={}):CampaignEventDef=>({
 id,area,label:text(key),description:text(key,true),requires,sets:[flag],optional:true,
 choices:[{id:'continue',label:text('ui.continue'),text:text(key,true),sets:[]}],...extra,
});
const npc=(actor:string,x:number,z:number,actorModel=`npc-${actor}`)=>({actor:'field-npc-'+actor,actorModel,at:{x,z}});
export const FIELD_QUEST_EVENTS:CampaignEventDef[]=[
 step('star-grave','S03','star.grave',[],'star:found',{at:{x:15,z:19}}),
 step('star-vow','S12','star.vow',['star:found'],'star:vow',{at:{x:15,z:-30}}),
 step('star-bell','U1-11','star.bell',['star:vow'],'star:seals',{at:{x:12,z:23}}),
 step('star-smith','S01-T3','star.smith',['star:seals'],'star:forged',{at:{x:3,z:-3.6},requiredLevel:LUCKY_RING_LEVEL,items:[LUCKY_RING],
  choices:[{id:'take',label:text('star.take'),text:text('star.take',true),sets:[]}]}),
 step('dg-letter-escort','S19','letter.start',[],'dg:letter-escort',{clearEncounter:true,...npc('orin',-12,-24)}),
 step('dg-letter-recipient','S06','letter.recipient',['dg:letter-escort'],'dg:letter-recipient',npc('eina-letter',12,-24,'npc-eina')),
 step('dg-letter-return','S19','letter.return',['dg:letter-recipient'],'dg:letter-complete',{...npc('orin',-12,-24),gold:65,iron:3,experience:150}),
 step('field-hunt-start','S05','hunt.start',[],'field:hunt-start',{actor:'nightqi',at:{x:12,z:-24}}),
 step('field-hunt-tracks','S08','hunt.tracks',['field:hunt-start'],'field:hunt-tracks',{at:{x:-12,z:-24}}),
 step('field-hunt-choice','S19','hunt.choice',['field:hunt-tracks'],'field:hunt-choice',{at:{x:12,z:-24},clearEncounter:true,choices:[
  {id:'open',label:text('hunt.open'),text:text('hunt.open',true),sets:['field:herd-free']},
  {id:'clean',label:text('hunt.clean'),text:text('hunt.clean',true),sets:['field:young-safe']},
 ]}),
 step('field-hunt-return','S05','hunt.return',['field:hunt-choice'],'field:hunt-complete',{actor:'nightqi',at:{x:12,z:-24},gold:80,iron:4,experience:200}),
 step('dg-lamp-rescue','H03','lamp.start',[],'dg:lamp-rescued',{clearEncounter:true,...npc('bren',-12,-24)}),
 step('dg-lamp-steady','H03','lamp.steady',['dg:lamp-rescued'],'dg:lamp-steady',{at:{x:12,z:-24}}),
 step('dg-lamp-return','H03','lamp.return',['dg:lamp-steady'],'dg:lamp-complete',{...npc('bren',-12,-24),gold:160,iron:8,runes:2,experience:600}),
 step('field-arms-start','H01','arms.start',[],'field:arms-start',npc('tarek',12,-24)),
 step('field-arms-tracks','H04','arms.tracks',['field:arms-start'],'field:arms-tracks',{at:{x:-12,z:-24}}),
 step('field-arms-choice','H17','arms.choice',['field:arms-tracks','boss_defeated:BEAST_RIDGEBREAKER'],'field:arms-choice',{at:{x:12,z:-24},prerequisiteHints:{'boss_defeated:BEAST_RIDGEBREAKER':text('arms.boss')},choices:[
  {id:'guard',label:text('arms.guard'),text:text('arms.guard',true),sets:['field:arms-guard']},
  {id:'workers',label:text('arms.workers'),text:text('arms.workers',true),sets:['field:arms-workers']},
 ]}),
 step('field-arms-return','H01','arms.return',['field:arms-choice'],'field:arms-complete',{...npc('tarek',12,-24),gold:180,iron:8,experience:800}),
 step('dg-dawn-name','S03','dawn.name',['dg:dawn-found'],'dg:dawn-name',{...npc('keeper',12,-24)}),
 step('field-dawn-record','S12','dawn.record',['dg:dawn-name'],'field:dawn-record',{at:{x:-12,z:-24},clearEncounter:true}),
 step('dg-dawn-return','S12','dawn.return',['field:dawn-record'],'dg:dawn-complete',{at:{x:12,z:-24},gold:150,iron:6,experience:350}),
 step('field-bell-start','H17','bell.start',['field:bell-found'],'field:bell-start',{...npc('milo',-12,-24)}),
 step('field-bell-fork','H07','bell.fork',['field:bell-start'],'field:bell-fork',{at:{x:-12,z:-24}}),
 step('field-bell-tune','U1-06','bell.tune',['field:bell-fork'],'field:bell-tune',{at:{x:12,z:-24},clearEncounter:true}),
 step('field-bell-return','H17','bell.return',['field:bell-tune'],'field:bell-complete',{...npc('milo',-12,-24),gold:350,iron:14,runes:4,cores:1,experience:1200}),
 step('field-letter-camp','S06','letter.epilogue',['dg:letter-complete'],'field:letter-revisited',npc('orin-camp',-12,-24,'npc-orin')),
 step('field-lamp-inn','H01','lamp.epilogue',['dg:lamp-complete'],'field:lamp-revisited',npc('bren-inn',-12,-24,'npc-bren')),
 ...EARLY_SIDE_EVENTS,
 ...EARLY_EXISTING_SIDE_EVENTS.filter(event=>event.id.startsWith('field-')),
];
export const FIELD_QUESTS=[
 {id:'star',chapter:1,name:text('quest.star'),hidden:'star:found',steps:['star-grave','star-vow','star-bell','star-smith'],reward:text('star.reward')},
 {id:'letter',chapter:1,name:text('quest.letter'),steps:['dg-letter-escort','field-letter-safe-route','dg-letter-recipient','field-letter-family-plan','dg-letter-return'],reward:text('letter.reward')},
 {id:'hunt',chapter:1,name:text('quest.hunt'),steps:['field-hunt-start','field-hunt-tracks','field-hunt-waterline','field-hunt-choice','field-hunt-return','field-hunt-watch-post'],reward:text('hunt.reward')},
 {id:'dawn',chapter:1,name:text('quest.dawn'),hidden:'dg:dawn-found',steps:['dg-dawn-name','field-dawn-record','field-dawn-rubbing','dg-dawn-return','field-dawn-bread'],reward:text('dawn.reward')},
 {id:'lamp',chapter:2,name:text('quest.lamp'),steps:['dg-lamp-rescue','dg-lamp-steady','field-lamp-fallback','dg-lamp-return','field-lamp-spare'],reward:text('lamp.reward')},
 {id:'arms',chapter:2,name:text('quest.arms'),steps:['field-arms-start','field-arms-tracks','field-arms-original-tag','field-arms-choice','field-arms-return','field-arms-public-copy'],reward:text('arms.reward')},
 {id:'bell',chapter:2,name:text('quest.bell'),hidden:'field:bell-found',steps:['field-bell-start','field-bell-fork','field-bell-counterweight','field-bell-tune','field-bell-return','field-bell-record'],reward:text('bell.reward')},
 ...EARLY_SIDE_QUESTS,
] as const;
export const FIELD_DISCOVERIES=[{chapter:1,flag:'dg:dawn-found',name:text('quest.dawn')},{chapter:2,flag:'field:bell-found',name:text('quest.bell')}] as const;
const NPC_FLAGS:Record<string,{flag:string;present:boolean}>={
 'field-npc-orin':{flag:'dg:letter-complete',present:false},'field-npc-orin-camp':{flag:'dg:letter-complete',present:true},
 'field-npc-bren':{flag:'dg:lamp-complete',present:false},'field-npc-bren-inn':{flag:'dg:lamp-complete',present:true},
 'field-npc-milo':{flag:'field:bell-found',present:true},'field-npc-keeper':{flag:'dg:dawn-found',present:true},
};
export function fieldNpcVisible(id:string,flags:Record<string,boolean>){
 if(id==='field-npc-eina-letter')return !!flags['dg:letter-escort']&&!flags['dg:letter-complete'];
 const rule=NPC_FLAGS[id];return !rule||!!flags[rule.flag]===rule.present;
}

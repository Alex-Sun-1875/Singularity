import {beat,type CampaignScene} from '../../../cinematics/common/CinematicTypes';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {ash,sails}=MAIN_STORY_BOSSES;
export const CHAPTER_3_SCENES:CampaignScene[]=[
 {id:'river-wind',chapter:3,area:'B02',trigger:'approach',title:'river.wind.title',beats:[
  beat('early.ida','river.wind.ida',5,{cue:'bells'}),beat('speaker.raphael','river.wind.reply'),
 ]},
 {id:'river-roll',chapter:3,area:'B03',trigger:'task',task:'river-roll',title:'river.roll.title',beats:[
  beat('speaker.record','river.roll.record'),beat('speaker.raphael','river.roll.reply',5,{cue:'beacon'}),
 ]},
 {id:'river-stairs',chapter:3,area:'U2-05',trigger:'task',task:'river-stairs',title:'river.stairs.title',beats:[
  beat('speaker.bells','river.stairs.echo',4,{cue:'bells'}),beat('speaker.raphael','river.stairs.reply'),
 ]},
 {id:'river-sails',chapter:3,area:sails.area,trigger:'approach',boss:sails.id,radius:21,title:'river.sails.title',beats:[
  beat('early.ida','river.sails.rope',4,{cue:'bells'}),beat('speaker.raphael','river.sails.reply',4),
 ]},
 {id:'river-sails-free',chapter:3,area:sails.area,trigger:'victory',boss:sails.id,title:'river.sails.free',beats:[
  beat('early.ida','river.sails.signal',4,{cue:'quiet'}),beat('speaker.raphael','river.sails.reeds',4),
 ]},
 {id:'river-seals',chapter:3,area:'B09',trigger:'task',task:'river-seals',title:'river.seals.title',beats:[
  beat('speaker.record','river.seals.order',5,{cue:'alarm'}),beat('speaker.raphael','river.seals.reply'),
 ]},
 {id:'river-commander',chapter:3,area:ash.area,trigger:'approach',boss:ash.id,radius:24,title:'river.boss.title',beats:[
  beat('speaker.ash','river.boss.order',4,{cue:'furnace'}),beat('speaker.raphael','river.boss.reply',4),
 ]},
 {id:'river-victory',chapter:3,area:ash.area,trigger:'victory',boss:ash.id,title:'river.victory.title',beats:[
  beat('speaker.raphael','river.victory.reply',5,{cue:'quiet'}),
 ]},
 {id:'river-home',chapter:3,area:'B03',trigger:'task',task:'river-home',title:'river.home.title',beats:[
  beat('early.ida','river.home.ida',5,{cue:'bells'}),beat('speaker.raphael','river.home.reply',5,{cue:'quiet'}),
 ]},
];

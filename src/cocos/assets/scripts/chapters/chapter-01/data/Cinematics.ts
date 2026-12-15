import {beat,type CampaignScene} from '../../../cinematics/common/CinematicTypes';
import {MAIN_STORY_BOSSES} from '../../data/MainStoryBosses';

const {nailos}=MAIN_STORY_BOSSES;
export const CHAPTER_1_SCENES:CampaignScene[]=[
 {id:'border-arrival',chapter:1,focusActor:'mira',area:'S01-T1',title:'scene.border-arrival.title',trigger:'approach',beats:[beat('speaker.mira','scene.border-arrival.line.1'),beat('speaker.raphael','scene.border-arrival.line.2',5),beat('speaker.mira','scene.border-arrival.line.3',6)]},
 {id:'border-dusk',chapter:1,area:'S02',title:'scene.border-dusk.title',at:{x:0,z:34},radius:14,trigger:'approach',beats:[beat('speaker.raphael','scene.border-dusk.line.1',5,{focus:{x:0,z:30},cue:'dusk'}),beat('speaker.watchman','scene.border-dusk.line.2',5,{focus:{x:-8,z:24},cue:'beacon'}),beat('speaker.raphael','scene.border-dusk.line.3',4,{focus:{x:0,z:30},cue:'alarm'})]},
 {id:'border-spear',chapter:1,area:'S02',title:'scene.border-spear.title',trigger:'task',task:'border-traces',beats:[beat('speaker.raphael','scene.border-spear.line.1',5,{cue:'crown'}),beat('speaker.mira-notes','scene.border-spear.line.2',6)]},
 {id:'border-mill',chapter:1,area:'S07',title:'scene.border-mill.title',at:{x:0,z:-12},radius:24,trigger:'approach',beats:[beat('speaker.mill-watchman','scene.border-mill.line.1',5,{cue:'alarm'}),beat('speaker.raphael','scene.border-mill.line.2',4)]},
 {id:'border-mill-after',chapter:1,area:'S07',title:'scene.border-mill-after.title',trigger:'task',task:'border-mill',beats:[beat('speaker.mill-watchman','scene.border-mill-after.line.1',5,{cue:'command'}),beat('speaker.raphael','scene.border-mill-after.line.2',5)]},
 {id:'border-hunt-after',chapter:1,area:'S08',title:'scene.border-hunt-after.title',trigger:'task',task:'border-hunt',beats:[beat('speaker.survivor','scene.border-hunt-after.line.1'),beat('speaker.raphael','scene.border-hunt-after.line.2',5,{lookAtEvent:'c1-herd-crossing'})]},
 {id:'border-camp-after',chapter:1,area:'S09',title:'scene.border-camp-after.title',trigger:'task',task:'border-camp',beats:[beat('speaker.raphael','scene.border-camp-after.line.1',5,{cue:'crown'}),beat('speaker.mira','scene.border-camp-after.line.2',5)]},
 {id:'border-watch-after',chapter:1,area:'U1-03',title:'scene.border-watch-after.title',trigger:'task',task:'border-watch',beats:[beat('speaker.raphael','scene.border-watch-after.line.1',5,{cue:'command'}),beat('speaker.evelyn-corridor','scene.border-watch-after.line.2',6)]},
 {id:'border-supper',chapter:1,area:'U1-04',witnesses:['kael'],title:'scene.border-supper.title',at:{x:0,z:0},radius:16,trigger:'approach',beats:[beat('speaker.evelyn','scene.border-supper.line.1',5,{focus:{x:2,z:3},cue:'quiet'}),beat('speaker.mira','scene.border-supper.line.2',5,{focus:{x:-3,z:3}}),beat('speaker.evelyn','scene.border-supper.line.3',5,{cue:'command'})]},
 {id:'border-nailos',chapter:1,area:nailos.area,title:'scene.border-nailos.title',trigger:'approach',boss:nailos.id,radius:22,beats:[
  beat('speaker.bells','scene.border-nailos.line.1',5,{cue:'bells',focus:{x:0,z:15}}),
  beat('speaker.raphael','scene.border-nailos.line.2',4),
 ]},
 {id:'border-sluice-after',chapter:1,area:'S07',title:'scene.border-sluice-after.title',trigger:'task',task:'c1-mill-relight',beats:[
  beat('speaker.mill-watchman','scene.border-sluice-after.line.1',5,{cue:'beacon'}),
  beat('speaker.mira','scene.border-sluice-after.line.2',6,{focus:{x:-8,z:53}}),
  beat('speaker.raphael','scene.border-sluice-after.line.3',5),
 ]},
 {id:'border-boss',chapter:1,area:'S10',title:'scene.border-boss.title',trigger:'approach',boss:'BOSS_R1',radius:20,beats:[
  beat('speaker.captain','scene.border-boss.line.1',5,{cue:'alarm'}),
  beat('speaker.mira','scene.border-boss.line.2',5),
  beat('speaker.evelyn','scene.border-boss.line.3',6),
  beat('speaker.captain','scene.border-boss.line.4',6),
  beat('speaker.raphael','scene.border-boss.line.5',5),
 ]},
 {id:'border-victory',chapter:1,area:'S10',title:'scene.border-victory.title',trigger:'victory',boss:'BOSS_R1',beats:[
  beat('speaker.captain','scene.border-victory.line.1',5,{cue:'quiet'}),
  beat('speaker.evelyn','scene.border-victory.line.2',5),
  beat('speaker.captain','scene.border-victory.line.3',6,{focus:{x:0,z:22}}),
  beat('speaker.mira','scene.border-victory.line.4',5),
  beat('speaker.mountains','scene.border-victory.line.5',6,{cue:'crown'}),
  beat('speaker.raphael','scene.border-victory.line.6',4),
 ]},
];

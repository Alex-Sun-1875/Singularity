import {beat,type CampaignScene} from '../../../cinematics/common/CinematicTypes';

export const CHAPTER_1_SCENES:CampaignScene[]=[
 {id:'egg-road-opening',chapter:1,focusActor:'mira',area:'S01-T1',title:'scene.egg-road-opening.title',trigger:'approach',beats:[beat('speaker.mira','scene.egg-road-opening.line.1'),beat('speaker.raphael','scene.egg-road-opening.line.2',5),beat('speaker.mira','scene.egg-road-opening.line.3',6)]},
];

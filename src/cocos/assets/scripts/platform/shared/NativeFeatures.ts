import type {AchievementId} from '../../achievements/data/AchievementCatalog';

export interface AchievementReporter {
 queue(ids:readonly AchievementId[]):void;
 setForeground(foreground:boolean):void;
 resetLogin():void;
 update():void;
 dispose():void;
}

/** SaveStore still records local achievements. No native reports are submitted. */
export const localOnlyAchievements:AchievementReporter={
 queue(){},setForeground(){},resetLogin(){},update(){},dispose(){},
};

export type RewardedVideoResult='completed'|'skipped'|'failed'|'interrupted'|'unconfigured'|'unsupported'|'busy'|'disposed';
export interface PlatformRewardedVideo {
 readonly availability:'available'|'unconfigured'|'unsupported'|'disposed';
 readonly busy:boolean;
 setForeground(foreground:boolean):void;
 show():Promise<RewardedVideoResult>;
 dispose():void;
}

/** Platforms without an ad placement keep the public interface and never award time. */
export function unconfiguredRewardedVideo():PlatformRewardedVideo{
 let disposed=false;
 return {
  get availability(){return disposed?'disposed':'unconfigured';},
  busy:false,setForeground(){},
  async show(){return disposed?'disposed':'unconfigured';},
  dispose(){disposed=true;},
 };
}

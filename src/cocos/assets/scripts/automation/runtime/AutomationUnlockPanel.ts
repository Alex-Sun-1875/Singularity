import type {Hud} from '../../app/Hud';
import type {AutomationTimeBank} from '../common/AutomationTimeBank';
import type {PlatformServices} from '../../platform/PlatformServices';
import {automationAdText as t,automationTimeLabel} from '../locales/AutomationAdText';

export interface AutomationUnlockView {mode:'quest'|'idle'|'bounty';busy:boolean;message:string}
/** Reuse the existing dark-gold modal and its safe-area/touch layout. */
export function renderAutomationUnlock(hud:Hud,time:AutomationTimeBank,video:PlatformServices['rewardedVideo'],state:AutomationUnlockView){
 const failure=time.failure?t(time.failure):'',availability=video.availability;
 const unavailable=availability==='unconfigured'?t('unconfigured'):availability!=='available'?t('unsupported'):'';
 const body=[t('description'),t('remaining',{time:automationTimeLabel(time.remainingSeconds)}),failure||state.message||unavailable].filter(Boolean).join('\n\n');
 const primary=state.busy?{label:t('loading'),action:'automation-ad:watch',disabled:true}:!time.ready?{label:t('retry'),action:'automation-ad:retry'}:time.remainingMs>0?{label:t(state.mode==='quest'?'startQuest':state.mode==='bounty'?'startBounty':'startIdle'),action:'automation-ad:start'}:{label:t('watch'),action:'automation-ad:watch',disabled:availability!=='available'};
 hud.show(t('title'),body,[primary,{label:t('cancel'),action:'automation-ad:cancel',disabled:state.busy}],false,{dismissOnBackdrop:false});
}

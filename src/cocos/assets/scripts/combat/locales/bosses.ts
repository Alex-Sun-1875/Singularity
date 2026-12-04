import {registerMessages} from '../../shared/i18n/Localization';
const zh={
 'title':'首领与精英','entry':'首领与精英','count':'{count} 个目标','range':'Lv{min}–{max}',
 'empty':'暂无已击败的 Lv{min}–{max} 首领或精英','explore':'前往探索','alive':'已出现','ready':'可再战','waiting':'等待刷新','after':'后可再战','wildAfter':'后尝试刷新',
 'boss':'章节首领','optional':'可选首领','elite':'精英','wild':'野外精英',
 'follow':'关注提醒','followed':'已关注','go':'自动挑战','early':'前往等候','travel':'挑战',
 'entrance':'{place} · 抵达后自动开启再战','approach':'{place} · 自动接近并战斗','waitDetail':'{place} · 自动等待刷新并战斗',
 'cooldown':'{place} · 冷却结束且安全后自动再战','blocked':'路线未开放或道路受阻','outOfRange':'目标尚未击败或已超出当前等级范围',
 'waitingSpawn':'等待{target}刷新','safeWait':'等待安全后发起再战','engaging':'开始自动挑战{target}。','defeated':'已结束对{target}的挑战。',
 'challenge':'自动挑战','challengePaused':'挑战已暂停',
};
const en:Record<keyof typeof zh,string>={
 'title':'Bosses & elites','entry':'Bosses & elites','count':'{count} targets','range':'Lv{min}–{max}',
 'empty':'No defeated bosses or elites at Lv{min}–{max}','explore':'Explore','alive':'Appeared','ready':'Rematch ready','waiting':'Awaiting spawn','after':'until rematch','wildAfter':'until spawn check',
 'boss':'Chapter boss','optional':'Optional boss','elite':'Elite','wild':'Wild elite',
 'follow':'Follow','followed':'Following','go':'Auto fight','early':'Travel & wait','travel':'Fight',
 'entrance':'{place} · Rematch automatically on arrival','approach':'{place} · Approach and fight automatically','waitDetail':'{place} · Wait for the spawn, then auto fight',
 'cooldown':'{place} · Rematch when ready and safe','blocked':'Route locked or blocked','outOfRange':'Target not defeated yet or outside your current level range',
 'waitingSpawn':'Waiting for {target} to spawn','safeWait':'Waiting for a safe rematch','engaging':'Automatically challenging {target}.','defeated':'Challenge against {target} ended.',
 'challenge':'Auto fight','challengePaused':'Fight paused',
};
const tr=registerMessages('bosses',zh,en);
export const bossText=(key:keyof typeof zh,values:Record<string,string|number>={})=>tr(key,values,'zh-CN');

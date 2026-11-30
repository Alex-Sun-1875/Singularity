import {registerMessages} from '../../shared/i18n/Localization';
const zh={
 'evade':'精准闪避','evadeReady':'精准闪避 · 可反击','counterReady':'反击就绪','counter':'反击','guard':'盾挡','bladeGuard':'刀挡','magicGuard':'法术偏折','guardBreak':'破防','interrupt':'打断','stagger':'失衡',
 'dodgeHelp':'0.06–0.20秒内闪开直接攻击可精准闪避：恢复6点职业资源，2.5秒内下一次攻击或技能伤害提高20%；持续地面伤害仍须离开。',
 'combatHelp':'观察敌人的蓄势和连招，躲开后趁收招反击。破阵技与近战第三段能削韧，首领累计100点削韧后可在特定时机打入失衡。盾兵可绕侧或先破盾。高强度武器提高伤害并穿透护甲和抗性，首领在收招和失衡时防御下降。护甲减轻物理伤害，饰品抗性减轻元素伤害。',
} as const;
const en:Record<keyof typeof zh,string>={
 'evade':'Perfect dodge','evadeReady':'Dodge · Counter','counterReady':'Counter ready','counter':'Counter','guard':'Guard','bladeGuard':'Blade guard','magicGuard':'Deflected','guardBreak':'Guard broken','interrupt':'Interrupted','stagger':'Staggered',
 'dodgeHelp':'Dodge a direct hit during 0.06–0.20s to restore 6 class resource and empower your next attack or skill by 20% within 2.5s. Move out of persistent ground hazards.',
 'combatHelp':'Read the windup, move around the combo and counter during recovery. Break skills and third melee strikes damage poise. Bosses stagger at 100 poise damage during an interruptible move or opening. Flank or break frontal guards. Stronger weapons hit harder and penetrate armor and resistances. Boss defenses drop during recovery and stagger. Armor protects against physical hits; jewelry adds elemental resistance.',
};
const tr=registerMessages('combat-tactics',zh,en);
export const tacticsText=(key:keyof typeof zh,values:Record<string,string|number>={})=>tr(key,values,'zh-CN');

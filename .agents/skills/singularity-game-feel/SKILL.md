---
name: singularity-game-feel
description: 设计或排查《剑与火》的战斗手感，包括打击轻重、出手与命中错位、受击顿帧、镜头震动、闪避跟手和连招衔接。按钮布局归界面技能，首领招式编排归首领技能。
---

# 剑与火战斗手感

先把「轻飘」「按了没反应」还原成一招。注明职业、武器、距离、目标动作、输入方式和期望读到的结果。按[战斗与遭遇](../../../docs/design/standards/combat.md)区分操作响应、动作表现与战斗判定。只做评审时给出最小对照方案，实施时走[开发与交付](../singularity-development/SKILL.md)。

## 找出差异发生在哪一拍

在相同站位对照成功和失败的一次操作。把触屏按下与松开、游戏接受指令、起手、释放、接触、结算、反馈出现、能再次操作标到同一条时间线上。用动作或施放 ID、段次和目标配对。弓箭离弦和远处中箭本来就有飞行时间。

| 玩家感受 | 先查什么 | 怎样试 |
| --- | --- | --- |
| 收招时闪避不灵 | [触点归属](../../../src/cocos/assets/scripts/shared/input/TouchOwnership.ts)、[输入汇总](../../../src/cocos/assets/scripts/app/ChapterGame.ts)与实际可行动时刻 | 左指持续移动，右指分别略早、正好、略晚点按。区分触点被占、动作未结束、冷却和资源不足。若试短暂缓存，只消费一次，取消、切界面、接管和切后台后不能补放 |
| 重击像轻击 | [命中样式](../../../src/cocos/assets/scripts/data/combat/CombatImpact.ts)、[3D 角色停帧](../../../src/cocos/assets/scripts/actors/runtime/Actors.ts)和[平面敌人受击](../../../src/cocos/assets/scripts/actors/runtime/FlatActors.ts) | 同武器对比挥空、轻击、重击、格挡。核对渲染端的停留上限和连击间隔，确认改动确实能呈现。先看姿势、接触点和回弹，再单独调整停留或冲击强度 |
| 群攻时看不清下一招 | [接触特效和镜头](../../../src/cocos/assets/scripts/combat/runtime/CombatImpactFeedback.ts)的去重、可见范围和偏移恢复 | 单体换成多目标，叠加持续伤害。保留关键结果，压低重复火花，检查镜头归位、屏外命中和固定镜头场景 |

## 分配反馈强度

- 沿用现有事件与样式。普通命中交代接触位置，重击突出力量方向，暴击、破防和精准闪避突出接下来能做什么。未命中不造受击，持续跳伤避免每跳都震屏。判定和表现分别核对，合并特效不能吞掉伤害段。
- 表现层的短暂停留不改变碰撞、位移、无敌、冷却或整场时间。若要改取消窗口或硬直，单列玩法影响。按[敌人预警与触控约定](../singularity-ui-design/references/ui-layout-guidelines.md)用起手、武器和弹道表达危险，不画判定范围。按[音频设计](../singularity-audio-design/SKILL.md)保留出手声与命中静音。
- 用正常速度手机横屏看连续实战，再慢放定位。对照静音、减弱动态效果和连续出招，确认看得清危险、按得出下一招。报告变化发生在哪一拍、还保留哪些操作机会，分清事件记录、画面和真机手感。

方法参考　[Game Feel](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/game-feel/SKILL.md) · [Input Systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/input-systems/SKILL.md)

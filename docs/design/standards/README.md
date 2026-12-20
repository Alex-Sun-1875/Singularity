# 剑与火 · 游戏设计规范

《剑与火》是以手机横屏游玩的西式奇幻动作角色扮演游戏。玩家可以沿故事查清一场战争的来由，也可以靠狩猎、探索和装备成长挑战同一位关底首领。两种走法可随时混用。熟悉的地图和人物会在后续章节回应玩家先前的行动。

## 按设计问题查阅

| 要做的决定 | 长期规则 | 需要具体实现或验收时 |
| --- | --- | --- |
| 一章怎样开始、怎样通关，主线和可选内容怎样衔接 | [章节、任务与成长](campaign.md) | [章节技能](../../../.agents/skills/singularity-chapter-design/SKILL.md) |
| 任务放在哪，旧地图如何承接新冲突，怎样安排高阶怪、传送与探索 | [地图与跨章回访](world.md) | [关卡与探索](../../../.agents/skills/singularity-level-design/SKILL.md) · [前两章回访案例](../early-map-revisits.md) · [地图美术与实景](../../maps/map-art-style-v1.md) |
| 职业、技能、普通猎群与首领怎样给玩家留下应对空间 | [战斗与遭遇](combat.md) | [战斗手感](../../../.agents/skills/singularity-game-feel/SKILL.md) · [怪物技能](../../../.agents/skills/singularity-monster-design/SKILL.md) · [首领技能](../../../.agents/skills/singularity-boss-design/SKILL.md) |
| 谁接单、谁决定下一步，什么时候继续、暂停或计时 | [自动操作与悬赏](automation.md) | [操作实例和战报](../../interactions/automation.md) |
| 装备、宝石、商店、宝箱与重复收益如何平衡 | [装备与奖励经济](economy.md) | [宝箱与收益测算](../chest-rewards-v5.md) · [游戏数据](../../development/game-data.md) |
| 哪些奖励掷骰，幸运之戒如何生效，离开后怎样结算 | [收益掷骰](reward-dice.md) | [组件与边界验收](../../development/reward-dice.md) |
| 探索、战斗、剧情与管理界面怎样传达关键信息 | [画面、交互与反馈](presentation.md) | [手机界面技能](../../../.agents/skills/singularity-ui-design/SKILL.md) · [音乐与音效](../../../.agents/skills/singularity-audio-design/SKILL.md) |

## 一次设计要回答什么

从一个能在游戏中重现的场景开始。说明玩家在什么进度能发现它，能做哪些选择，世界、角色或收益发生什么变化。涉及重复游玩时，说明再次进入、主动停止、失败重试或切换任务会留下什么。只选会影响本次设计的情况。

例如在第一章码头安排第三章敌人，先看当地有没有现成的线索和战场，再看一级悬赏路线、传送落点与原有宝箱，最后比较第三章同级猎场的收益。只验证高等级角色能赢，会漏掉新手被拦路的问题。

判断一项机制是否值得保留时，用[玩法试玩](../../../.agents/skills/singularity-playtest/SKILL.md)比较玩家可能采取的做法。记录玩家如何发现机会、失败后能否换一种方法，以及哪些观察会改变设计决定。

## 维护范围

- **长期设计**维护在本目录。跨主题只保留一处正文，其他地方链接。通过[游戏设计技能](../../../.agents/skills/singularity-game-design/SKILL.md)进入，具体制作方法、工具与验收步骤留在专项技能或[工程约定](../../../src/cocos/AGENTS.md)。
- **当前实装**以目标档位的[玩法数据](../../../src/cocos/assets/scripts/data/)、执行逻辑和实测为依据。写明设计目标与实装之间的差异。普通旅程、独立验证档、开发模拟和手机实测的结果分开记录。
- **具体方案与历史**放在[设计资料](../README.md)、[地图资料](../../maps/)或对应专题。标明提案、已确认或已接入的范围。旧文档中的「当前」仅指当时版本。关卡坐标、候选数值、每章回访次数和单次实测结果不自动成为全局约束。

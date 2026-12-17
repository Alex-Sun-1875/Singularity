---
name: singularity-monster-design
description: 设计或调整剑与火的普通怪、循环精英、猎群编成、刷新、击杀经验和清场节奏。
---

# 猎群与击杀收益

## 目标

按[战斗与遭遇](../../../docs/design/standards/combat.md)核对实际可达构筑。给旧图增加高阶猎群时遵循[地图与跨章回访](../../../docs/design/standards/world.md)，用低等级路过、主动接战与同级新战区分别验证安全、清场和实收。

## 交付成果

按地图和敌人 ID 在 `AREAS[*].enemies` 定位真实遭遇，交付有关的配置或平衡结论。带 `bossId` 的固定遭遇含 `ELITE_`，动作和阶段见 [Boss 设计](../singularity-boss-design/SKILL.md)。循环猎群的 `ALPHA` 按循环精英核算。

- **编成与刷新**　以[猎场生态](../../../src/cocos/assets/scripts/data/world/MonsterEcology.ts)维护成员、等级、远近搭配和站位。保留任务、巡猎、掉落所引用的身份。核对同群计时、玩家距离、技能残留、占位、视线与联动攻击。
- **耐久与节奏**　用[敌人耐久](../../../src/cocos/assets/scripts/data/combat/EnemyBalance.ts)对照怪物角色和内容等级。结合出手、命中、追击、走位与资源消耗定位清场差异。全局调整需跨职业、跨等级实战证据。
- **经验与入账**　[循环击杀和再战](../../../src/cocos/assets/scripts/data/progression/HuntingExperience.ts)考虑等级差、[日限与挂机衰减](../../../src/cocos/assets/scripts/progression/common/HuntingExperience.ts)。[首杀](../../../src/cocos/assets/scripts/data/progression/CampaignExperience.ts)取有效报价，[主线巡猎](../../../src/cocos/assets/scripts/data/chapters/chapter-02/ChapterPatrols.ts)核对地图、怪物和轮次。同一击杀可兼有狩猎与限定巡猎收益，按 [GameSession](../../../src/cocos/assets/scripts/core/GameSession.ts) 分来源查实收、首胜、去重及旧档收据。

## 验收标准

- 用[遭遇模拟](../../../src/cocos/tools/encounter-balance.ts)比较固定目标的同级与超等级表现，再测各等级推荐猎群。工具默认随等级切换目标，固定对照要核对敌人 ID、等级、生命和策略。`bare` 看起始武器，`normal` 看阶段构筑。
- 以普通 `test` 主动游戏为基准，实走接敌、清场、转场、补给与刷新。比较单只、整群、升级占比和每分钟实际经验。确认开局与高等级进度、章节入口可达、已开始章节的结算版本和重复击杀去重有效。分清报价、模拟、实景与真机结论。

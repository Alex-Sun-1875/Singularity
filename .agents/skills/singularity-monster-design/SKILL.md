---
name: singularity-monster-design
description: 设计、调整和验收剑与火的普通怪、循环精英、猎群编成、刷新、击杀经验与清怪节奏。涉及具名 Boss 的招式、阶段和演出时使用 singularity-boss-design。
---

# 剑与火怪物设计

先用地图 ID 和敌人 ID 定位实际遭遇。以 `AREAS[*].enemies` 为准，区分循环猎群、固定首杀、主线巡猎和具名遭遇。同一只游荡怪可以同时提供普通狩猎经验和限定轮次的主线巡猎经验。用实际 `bossId` 识别具名遭遇，包括 `ELITE_` 前缀的固定精英；循环猎群的 `ALPHA` 群首按循环精英核算。具名遭遇的阶段、招式和演出见 [Boss 设计](../singularity-boss-design/SKILL.md)。

## 经验与成长

- 用怪物内容等级与普通怪、循环精英、Boss 的身份配平击杀经验。循环击杀同时考虑玩家等级差，回头打旧怪要能更快清场，也要避免长期刷低级怪成为升级最优解。比较同一等级的单只、整群经验、升一级所需经验百分比及路线每分钟经验。开局逐群核对，等级较高时检查循环经验是否仍能形成可感知的进度。
- 循环怪及有经验的 Boss 再战经 [击杀经验公式](../../../src/cocos/assets/scripts/progression/data/HuntingExperience.ts) 与 [每日及挂机结算](../../../src/cocos/assets/scripts/progression/common/HuntingExperience.ts)。[GameSession](../../../src/cocos/assets/scripts/core/GameSession.ts) 负责区分击杀来源和档位倍率。以 `test` 的主动游戏为正常基准，明确记下实际入账、日限、挂机衰减和 dev 覆盖。
- 首杀以 [章节经验登记表](../../../src/cocos/assets/scripts/progression/data/CampaignExperience.ts) 的有效报价为准，模板或等级公式只提供部分来源的基价。核对 [主线巡猎](../../../src/cocos/assets/scripts/chapters/chapter-02/data/ChapterPatrols.ts) 的地图、怪物和轮次，分开报告狩猎、探索首杀、主线与 Boss 首胜。改动前确认章节入口等级仍可达，旧档既有收据、已开始章节的结算版本和重复击杀去重仍有效。

## 族群、属性与刷新

- 用 [猎场生态](../../../src/cocos/assets/scripts/world/data/MonsterEcology.ts) 核对每群成员、内容等级、远近搭配、站位及复生条件。改编成时保留已被任务、巡猎和掉落引用的成员与群组身份；检查最终场景的路径、碰撞、视线、联动和并发攻击。刷新沿用同群计时和玩家距离门槛，并检查技能残留与占位阻挡。
- [敌人耐久](../../../src/cocos/assets/scripts/combat/data/EnemyBalance.ts) 由内容等级、怪物角色及遭遇配置决定。固定地图中的同一目标应体现玩家升等、加点、技能和装备带来的优势。同档新地图则按实际推荐构筑配平。比较出手数、追击时间、命中和清场用时，再定位生命、防御、远程走位、资源或玩家伤害曲线。全局属性改动要有跨职业、跨等级的实战证据。

## 验收

- 复用 [遭遇模拟](../../../src/cocos/tools/encounter-balance.ts)。固定同一怪物或怪群、起始装备与战斗策略，比较同级和超等级角色；另跑各等级的推荐怪群。工具默认随玩家等级挑选目标，固定目标对照须核对输出中的敌人 ID、等级与生命。用 `bare` 看起始武器基线，用 `normal` 对照该阶段实际可达的装备和培养进度。
- 分别计时接敌、首击到清场、转场、补给和刷新等待，记录有效击杀及分来源的经验。账面报价、平地模拟、真实地图路线和 TapTap 真机体验各自标明证据范围。

---
name: singularity-chapter-design
description: 设计或接入剑与火的主线阶段、章节开放、成长上限和版本更新后的自动任务续接。
---

# 章节与主线

## 目标

按[章节、任务与成长](../../../docs/design/standards/campaign.md)和[自动人物任务](../../../docs/design/standards/automation.md)核对正常旅程与主线续接。新角色能走通开放内容，玩家始终可以手动接管。

## 交付成果

- 在 `data/chapters/chapter-XX/` 维护路线、剧情、任务和遭遇。阶段包含稳定 ID、前置、地点、行动、完成凭证与一次性奖励。追加剧情沿用已发布凭证和地图 ID，地宫按剧情归属组织。
- 按[成长预算](../../../docs/design/campaign-growth-and-cultivation-v3.md)核对 [CAMPAIGN_PHASES](../../../src/cocos/assets/scripts/data/progression/CampaignProgression.ts)、[章节地图](../../../src/cocos/assets/scripts/data/journey/ChapterJourney.ts)、[主线顺序](../../../src/cocos/assets/scripts/data/journey/CampaignStages.ts)、入口与传送。按实际档位读取开放范围，同步 test 验证节点。预告章节在路线、对白、战斗和结算跑通前保持锁定。
- 后续章节先按[地图与跨章回访](../../../docs/design/standards/world.md)检查前两章原有地点。区分发起任务的章节、地图归属和遭遇等级。新增事件验证原路线可用、传送与返回、首奖和重复收益。

## 验收标准

用同一份旧版普通存档对照升级前后，覆盖本次影响的状态。

| 场景 | 应观察到的结果 |
| --- | --- |
| 跨章回访 | 早期角色与普通过路玩家不触发高阶战斗。回访角色能按原地图分组前往并返回，原任务、宝箱、悬赏与首领状态保持正确。 |
| 旧上限、主线完成、仍有重复任务 | 自动任务记录最后完成阶段并等待。同版重登不自动刷旧任务，玩家可主动选做。 |
| 同章追加或下一章开放 | 满足使用条件后续接首个前置已满足的未完成主线，优先于旧追踪、巡猎、重复委托和可选补完。无需先在旧区升级。 |
| 前置未达、登录或使用条件不满足 | 指向实际前置或说明阻塞原因，保留原有使用条件。 |
| 主动停止或切换模式 | 取消等待，重新进入也尊重玩家选择。 |

核对任务日志、出入口、完成凭证和实际入账，检查重载后没有漏发或重发。分别标明规则模拟、Web 走图和 TapTap 更新实测的结果。

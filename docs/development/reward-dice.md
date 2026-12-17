# 收益掷骰开发规范

玩法及界面规则统一在[收益掷骰](../design/standards/reward-dice.md)。按[触发情形](../design/standards/reward-dice.md#什么时候掷)、[寻宝示例](../design/standards/reward-dice.md#寻宝示例)、[结算规则](../design/standards/reward-dice.md#点数与结算)和[动效与交互](../design/standards/reward-dice.md#统一画面与交互)核对需求。

## 开发与验收

复用 [D20RollPanel](../../src/cocos/assets/scripts/dice/runtime/D20RollPanel.ts)、[D20Motion](../../src/cocos/assets/scripts/dice/runtime/D20Motion.ts) 和 [TreasureDie](../../src/cocos/assets/scripts/treasure/runtime/TreasureDie.ts)。表现层只播放已确定的结果。寻宝可对照 [TreasureSystem](../../src/cocos/assets/scripts/treasure/common/TreasureSystem.ts) 的开箱和重访流程。

- 检查 1、20 和每个分档边界的两侧。覆盖普通、传奇和神铸的实际骰数。核对预览、骰面、奖励明细和实际入账。
- 对照未佩戴、已佩戴、金骰高、银骰高、同点、双 20。按正常速度确认能先看清两个点数和哪一枚被选中，再看到它移到中央。检查顶部戒指有金环、骰子无外圈、图标与标题居中、点数无遮挡。
- 检查跳过、减弱动态、连点、恢复、重访、补领及自动结算，不重掷、不重复扣费或发奖。

当前 Cocos 的[新旅程 → 玩法介绍 → 奖励与掉落](../../source-art/ui/opening-journey-v1/README.md#奖励与掉落)提供黄金宝箱单骰和幸运之戒双投演示。演示使用固定点数，只读取奖励分档，禁止写入背包、存档或开箱记录。实际开箱可在[宝箱试投](http://127.0.0.1:7469/data-lab/#chest)逐点核对。

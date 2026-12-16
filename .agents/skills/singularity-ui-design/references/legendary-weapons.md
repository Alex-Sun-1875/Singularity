# 传奇武器设计与呈现

## 成长、获取与效果

- 当前传奇武器按角色当前等级成长至 Lv80，提升武器强度和对应主属性。仅弓占用双手。四流派分别为单手剑／力量、双手弓／敏捷、单手火杖／智力、单手雷杖／智力。具名早期武器可从 Lv1 装备，章节武器需满足各自的佩戴等级。将定值武器改为成长武器时，门槛等级的强度至少保有原值。强化、宝石和独有效果继续从装备本身读取。[武器配置](../../../../src/cocos/assets/scripts/data/equipment/Equipment.ts) · [成长曲线](../../../../src/cocos/assets/scripts/data/equipment/GrowingEquipment.ts) · [强度与伤害](../../../../docs/design/combat-damage-system.md)
- 章节固定奖励承担构筑保障，随机奖励提供不同打法。第二章首胜按当前职业固定掉落一件专属神器。战士获得「破晓」，弓手获得「惊鸿」，火法获得「星陨」，雷法获得「龙吟」。固定系列的领取节点按当前首通结算配置核对，随机条目及流派匹配从同章首领奖池读取。后续章节的配表和开放状态分别核对。[章节装备](../../../../src/cocos/assets/scripts/data/equipment/EquipmentLifecycle.ts) · [关底首通奖励](../../../../docs/design/story-boss-rewards-v1.md) · [首领奖池](../../../../src/cocos/assets/scripts/equipment/common/EquipmentLootPools.ts)
- 具名武器的独有效果应体现触发动作、时机和收获。设计和评审时核对多段命中的结算粒度、触发间隔、目标上限和次级效果重入，按实际战斗事件写说明。具名 DG 装备沿用同旅程唯一凭证。改来源时同时核对物品展示、真实发奖入口和旧档取得记录。[独有效果实现](../../../../src/cocos/assets/scripts/combat/common/GrowingEquipmentCombat.ts) · [装备词库](../../../../src/cocos/assets/scripts/equipment/locales/zh-CN.ts) · [存档兼容记录](../../../../docs/design/equipment-lifecycle-v3-integration.md)

| 具名武器 | 流派 | 设计辨识点 |
| --- | --- | --- |
| 最后一班岗 `DG_L01` | 破军 · 单手剑 | 守岗。战技命中多目标或首领后，下一次近战战技首次命中获得护盾。 |
| 逐月之弦 `DG_L02` | 逐风 · 双手弓 | 踏风。有效移动后，下一次弓术首次命中获增伤。 |
| 长夜圣烛 `DG_L03` | 烈焰 · 单手火杖 | 余烬收束。命中已燃烧目标，提前结算并增强一部分剩余燃烧。 |
| 雨前的静默 `DG_L04` | 雷霆 · 单手雷杖 | 迟雷。雷术留下延时雷印，另一施放可提前引爆并增强伤害。 |

成长装小集保存了原始叙事与造型简报。使用其中的外观描述前核对接入记录，改数值、发奖或效果前以现行代码为准。[成长装设计小集](../../../../docs/design/growing-equipment-catalog-v1.md) · [现行数值和物品定义](../../../../src/cocos/assets/scripts/data/equipment/GrowingEquipment.ts)

## 美术与界面

- 装备图标遵守[装备品质与工艺](visual-style.md#装备品质与工艺)。传奇武器和神器的界面图标均无外发光。王庭火杖和雷杖的角色模型保留随杖身流动的元素光雾。用比例、锻接、嵌线和磨损区分工艺。同类装备须同时检查素底剪影和手机实际尺寸。

- 以同一件武器的轮廓、材质和代表纹样建立识别度。先看当前实装与用户确认稿，再决定复用图谱或制作专属美术。大图要能看到武器全形，小图优先看清类别和代表特征。用已有透明素材或共享同类图处理缺图时，在接入记录标明素材来源；武器持握、背挂与动作使用的模型或精灵另行核对。
- 逐月之弦、长夜圣烛、雨前的静默仍分别复用 W10、W12、W14。原简报中的月光、余烬和雷雨可通过金属镶线、木纹和顶端小石来表达。制作新杖时遵循现行的窄杖头与背挂要求。触发光效须与实际战斗事件对应。[历史简报](../../../../docs/design/growing-equipment-catalog-v1.md) · [实装配置](../../../../src/cocos/assets/scripts/data/equipment/GrowingEquipment.ts)
- 「最后一班岗」作为专属透明武器图的实装例子，强化大图、掉落和获得提示可核对专用剑图；背包格按当前视图的图标资源检查。新增美术按项目图像处理规范归档参考、提示词、运行资源和验收状态。[剑图来源](../../../../source-art/ui/character-panels-bg3-v2/sword-provenance.json) · [传奇获得页实装图](../../../../source-art/ui/equipment-acquisition-v3/preview-legendary.png) · [资源映射](../../../../src/cocos/assets/scripts/equipment/runtime/EquipmentArt.ts)
- 传奇和神器共用公共橙色品质反馈。界面用明确的品质名称和已确认的框饰区分两档，数值、培养和来源读取实际物品。详情按布局分层展示佩戴要求、武器强度、对应主属性、独有效果和真实来源；未满级的成长武器可查看下一等级的强度与主属性。实际长文使用现有滚动区。[品质反馈](../../../../src/cocos/assets/scripts/shared/ui/FeedbackPalette.ts) · [装备详情实现](../../../../src/cocos/assets/scripts/equipment/runtime/EquipmentPanels.ts) · [掉落与拾取验收](../../../../docs/design/high-quality-loot-feedback-v1.md)

## 验收

用正常 `test` 档和真实装备 ID 检查代表武器的背包小图、装备详情与涉及本次改动的工坊、掉落或穿戴场景。需要验证成长或来源时，分别检查佩戴门槛、升级前后属性及真实发奖结果。涉及独有效果时，选能触发的实际战斗核对命中与结算时机。记录用户美术确认、游戏接入和平台验收的各自状态。[横屏验收基准](ui-layout-guidelines.md) · [暗金组件与样稿](visual-style.md)

---
name: singularity-level-design
description: 设计和评审《剑与火》的关卡动线、地图扩建、建筑与传送阵布置、探索引导、机关教学、战斗与休整节奏、旧图回访和分支可达性。章节开放与成长预算由章节技能负责，地图绘制遵循地图美术规范。
---

# 剑与火关卡与探索

先确定玩家从哪里来、进场时知道什么、离开前要学会或决定什么。第三章及以后先按[地图与跨章回访](../../../docs/design/standards/world.md)评估前两章的地点。涉及开放条件、等级与主线续接时查[章节技能](../singularity-chapter-design/SKILL.md)。

## 沿路线设计体验

1. **画出走法。** 从[实际地图与阶段](../../../src/cocos/assets/scripts/data/chapters/)查入口、必要行动、可选绕路、汇合点和出口。区分最短合法路径、希望玩家发现的路线与实际走过的路线。没有观察记录时把常走路线标为推测。
2. **安排学习和喘息。** 沿路标记玩家此刻在观察、判断、操作还是等待。标出压力来源、可恢复的位置和失败后重走的路段。新机制先给低代价试错机会，再换站位或搭配敌人考验理解。连续几场都用同一种解法时，优先改变一个选择或删减重复段。
3. **用手机视野引路。** 在转向前能否看到桥、灯、门楣或敌人的动向？从反向、传送落点和拇指遮挡下复查。迷路时先调整视线、道路和地标，再判断是否缺任务提示。隐藏路线只露合理线索。新图与重制遵循[原画到实景的流程](../../../docs/maps/map-art-style-v1.md#地图制作流程)。
4. **量实际空间。** 按角色移动、闪避落点、远程射线、近战追击和撤退距离实走。狭口同时检查同伴、守军、增援与碰撞。用实际镜头验证转角预警和退路，给出需要挪动的具体点位与原因。

扩建旧图时，先在全图标明保留的地形、主路与分支。把酒吧等店面放在玩家经过的街边，让门槛、铺装和室内入口对得上。分开画出剧情前进路线与传送回程，检查到达时能看清去路且不会误开战。涉及 Blender 地表、临街建筑或地下入口时，按[地图地表与场景布置](../singularity-development/references/map-ground.md)检查。

## 找出走得进却出不来的分支

按「所在地点、已完成事件、持有物及数量、门和机关状态」逐步推演。一个状态只使用这条路线已经获得的条件。消耗钥匙就扣除，永久开门就保留，互斥分支分别走到汇合。既检查至少一条路能通，也检查每个允许进入的分支能继续、返回或安全重试。

以[第三章停镜](../../../src/cocos/assets/scripts/data/chapters/chapter-03/MainStages.ts)为例。一次从侧廊停机，一次击退守秘者后停镜。两条路都应能完成[取图事件](../../../src/cocos/assets/scripts/data/campaign/CampaignEvents.ts)，中途离开再进也不用补走另一条路。回到沉钟禁域时分开检查两件事。

- [巨兽出现条件](../../../src/cocos/assets/scripts/data/chapters/MainStoryBosses.ts)是否满足？核对档案与原图两项凭证 `m5_archive`、`core_plans_known`，也确认初访干阶时没有提前开战。
- 玩家能否从[实际回程落点](../../../src/cocos/assets/scripts/data/chapters/chapter-03/RiverFields.ts)发现通往东北水道的方向？若巨兽已经出现却没人转向，先检查转弯前能否看到新线索。

对照手动探索和[导航或自动模式](../../../docs/design/standards/automation.md)，区分玩家没看懂、通路被挡和任务凭证缺失。高阶回访另走一次低级悬赏和传送路线，确认不会误开战。交付时标出关键路段、玩家选择、可见后果、重复路程和需要实走的风险。方案推演、Web 路线、手机实走分别记录。

方法参考　[Level Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/level-design/SKILL.md) · [关卡节奏与引导](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/level-design/references/pacing-and-flow.md)

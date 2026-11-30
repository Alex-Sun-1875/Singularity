# 沉港骑士·加雷斯的重骑兵五招

[五招效果稿](cavalry-skill-effects-charge.jpg)记录五招的接触画面。整身动作以[横举长枪造型稿](../concept-v4/character.png)为基准。在普通空地上用提刀侧压、转肩瞄准、压低马颈、胸前架刀和佯退转肩区分五种独立起手。所有提示来自骑士和战马的姿态，刃光、受击火花和扬尘只在对应的出手或接触时出现。

| 招式 | 接触画面 |
| --- | --- |
| 鞍侧劈斩 | 一道贴刃下落的短冷银刀弧，擦地时溅出少量火星。见[完整动作和特效素材](../saddle-cut-action-v1/README.md) |
| 骑阵投枪 | 战马站定，骑士左手在耳侧横握长枪，转肩瞄准，右手低持马刀。投出时枪身从左掌分离，枪尖朝锁定方向。独立贴图随弹体移动，碰撞跟枪尖走。弹体结束后，收招帧直接切回耳侧横握长枪 |
| 破阵冲撞 | 压低马颈，骑士伏鞍，后蹄蹬地后向前短冲。命中随马身移动，踏过的蹄印留少量碎石和低尘，制动时尘土贴地散开。见[完整动作和特效素材](../charge-action-v1/README.md) |
| 立刃格挡 | 胸前斜架马刀，正面命中刀口时闪出一簇短促的小火花。见[整身动作和接触特效](../upright-guard-action-v1/README.md) |
| 回马突刺 | 战马急停，骑士向持刀侧后方刺出，亮点随刀尖贴身前进 |

## 投枪素材与验证

[骑阵投枪整套动作](../javelin-action-v1/README.md)包含整身动作图集、当前亮银长枪的独立贴图及 Cocos 预览验收记录。[投枪效果图](javelin-throw-effect.jpg)、[短标枪弹体贴图](javelin-projectile.png)和[冲锋效果稿](cavalry-skill-effects.jpg)留作早期参考。

图片由 Codex 内置 Images 2.6 生成，以确认稿中的闭合尖面甲、层叠板甲、弯马刀及冷灰蓝战马为参考。投枪提示词为 *stationary four-hoof stance, clearly open hand after release, one separate steel-tipped ashwood javelin halfway to a distant sidestepping target, same neutral orthographic open ground*. 枪体提示词为 *one isolated right-facing horizontal ashwood javelin with a short steel point and transparent background*. 使用 Pillow 裁切、整理透明度和合成。阶段轮换及原型参数见 [Boss 名册](../../../../../../docs/design/campaign-boss-roster-v2.md)。

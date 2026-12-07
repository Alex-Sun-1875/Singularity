# 烈焰喷流地裂

一道暗琥珀地裂连起五个火口，焦地向两侧铺开。蓄力时裂口沿施法方向显现。四次伤害结算各触发一轮错峰喷发，热光沿裂缝推进，深金橙火柱高低错落地翻起。火柱回落后只留贴地暗金余火，最后随裂纹冷却消退。爆发配色参考布兰德 W，地面覆盖参考兰博 R。 [布兰德 W 官方演示](https://lol.dyn.riotcdn.net/x/videos/champion-abilities/0063/ability_0063_W1.mp4) · [兰博 R 官方演示](https://lol.dyn.riotcdn.net/x/videos/champion-abilities/0068/ability_0068_R1.mp4)

使用 Codex 内置 OpenAI `image_gen` 生成原创透明贴图。将裁好的五处熔口对准运行时喷发点，复用现有焦痕图块拼接两侧焦地，再将合成图填入火法图集第 15 格。给第 1 格的四帧喷焰按亮度套深金橙色阶，渲染时将火焰下缘折进沿裂缝扩散的贴地热光。 [透明原稿](fissure-source.png) · [生成提示词](fissure-prompt.txt) · [图集裁切和调色记录](fissure-provenance.json) · [Cocos 图集](../../../src/cocos/assets/resources/vfx/production/fire-mage-brush.png)

Cocos Creator 3.8.8 Web 测试档已在横屏靶场核对空地和带靶演出、四次伤害节拍、段间余火及原有减速。TapTap 真机待验收。 [靶场验证记录](web-verification.json)

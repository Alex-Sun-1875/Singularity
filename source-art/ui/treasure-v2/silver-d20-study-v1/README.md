# 银骰材质定稿 · 抛光亮银

## 生成记录

内置 OpenAI image_gen 以原版银骰局部为参考生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。原版局部来自[幸运之戒结算画面](../../opening-journey-v1/05-dice-pair.png)，起点为 (1007, 284)，大小为 518 × 518。用 Pillow 将设计稿缩回原尺寸并按骰子轮廓遮罩合成。

SHA-256 `e901759d1a80cc1e020e03ff3619a4de7378aef7c4302eb04843e63acd92e210`

## 美术检查

2026-12-17 · 用户对比各版后选定第一版。将用户回传的 1254 × 1254 图片与本目录的原稿逐像素比对，RGB 三个通道完全一致。

保留银白色金属切面、宽幅柔和反光、抛光棱边、三角形内框和深色衬线刻字。以原稿的亮度和色调为准。

[亮银定稿 · Web 横屏实测](in-game.png)

## 接入状态

2026-12-17 · [冰蓝银](ice-blue-reference.png)缩小后的细亮边易出现锯齿。先后试过中性银、钛银、柔光银和钛灰银。调试页的小图按需分级缩小，降低边缘采样时的锯齿。

用户选定原来的亮银双骰画面，金骰 7 点、银骰 16 点，参考截图 SHA-256 为 `90a3a321e021f17079bc4beccc70932cf86135f2204ea217c1cf33a4b517bee1`。游戏与 Web 数据调试共用 [brightSilver 着色器](../../../../src/cocos/assets/resources/ui/treasure-v2/die-gold.effect)。恢复原有的细棱边和斜向高光，提亮侧面最暗处，扩大三角形阴影的过渡范围。停稳后的投影保持扁平，靠近骰子底部。

原有数字图集的绿通道绘制内框，红通道绘制深色凹刻。20 面均按实际点数渲染，参考图不进入运行包。传奇悬赏的额外骰和[幸运之戒图标](../../../equipment/lucky-ring-v2/README.md)保持原样。

Cocos Web 测试版在 844 × 390 横屏下核对了幸运之戒的 7 点和 16 点、三骰的 8 点、13 点和 19 点，以及取高后的点数。数据调试验证了预览、换色、恢复默认和投掷结果不变。

## 生成提示词

Use case: precise-object-edit
Asset type: Polished in-game material design study, square close-up of the existing silver D20 for a dark fantasy mobile RPG.
Input image 1 is the edit target, the actual game die. Keep its exact centered silhouette, regular icosahedral geometry, front-facing triangle, framing, orientation, camera, scale and all face numbers. Change ONLY the surface treatment of this one die and its immediate light reflections. Preserve the plain, deep charcoal/navy vignette behind it.
Primary request: Turn the matte grey alloy into visibly BRIGHTER, glossy, luxurious jeweller-polished sterling silver. Make it read as real silver at a glance. Use richly varied neutral platinum whites, pale cool silver planes, a hint of reflected slate in the side facets. Each polished plane has elegant softbox-like bands of white and grey reflection following the angle of that facet; the front is bright luminous pearl-silver. Fine smooth satin micrograin, perfectly machined slim bevels with brilliant crisp mirror-polished catches of light tracing the edges, a fine recessed triangular pinstripe following the reference on each face. Put one restrained white light catch on the upper left vertex. High contrast where needed, clean precision craftsmanship. Real depth and reflected light, a sculptural premium 3D game asset. No large glowing bloom.
Numerals are vital. The upright triangular center face reads exactly "16", LARGE, sharply engraved in a handsome classic serif like the source. Model the carved lettering as deep cool dark gunmetal inlay with a fine polished silver lip and clear highlights so the score is legible on very bright silver, even as a thumbnail. The upper-left face has a rotated 7, upper-right 13, bottom 15, top left 20, top right 18, side left 11, side right 12, lower left 4, lower right 2, exactly where they are in the input. Preserve their relative rotations. Keep the upper and lower vertices in frame with the same padding as the reference.
No other objects, no labels or interface, no decorations beyond the original simple incised linework, no symbols, no gems, no gold, no purple or saturated blue, no transparent glass, no dirty distressed metal, no crushed black faces or overexposed blown whites. One crisp, clean finished concept render, no comparison board.

# 银骰材质提案 · 原色钛合金

## 生成记录

内置 OpenAI image_gen 以第五版冷银拉丝为参考生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。

SHA-256 `2a8e067da595565f39eb6ef4bfdc84248703e7d417f38825d211bd487625bedc`

## 美术检查

已检查 844 × 390 横屏合成。切面保留暖银色拉丝，棱边亮线收窄，深色 16 点仍清晰。仅作设计留档。

横屏预览和原尺寸合成使用 Pillow 将设计稿缩至 518 × 518，按轮廓合成至[原画面](../../opening-journey-v1/05-dice-pair.png)的 (1007, 284) 位置。

## 接入状态

静态设计稿。未替换游戏资产、着色器或动画。

## 生成提示词

Use case: precise-object-edit. Art direct one photographic material revision of the D20 in the input image. Image 1 provides exact geometry, shape, camera pose, engraved number placement, proportions and framing. REPLACE the surface material and all the colors and reflections on the die. The client's main correction is NATURAL TITANIUM, the distinctive warm, light, silvery, slightly taupe color of a precision-machined uncoated grade 5 titanium watch case in a softly lit neutral product photo. The blue-steel color in the reference was rejected. Absolutely no cool blue tint to the metal or its reflections.

Subject material: refined NATURAL RAW TITANIUM. Silky champagne-silver undertone, just the barest hint of warm sand in otherwise light silver, no yellow, no bright gold. Medium-light titanium values, like a natural titanium phone frame, subtle warm grey-brown in the receding facets. The broad frontal face is light luminous satin titanium #beb8ae with a very soft directional gradient, a narrow muted near-silver reflected band, crisp, much more realistic fine parallel machining lines and rich anisotropic sheen visible at grazing angles. Individual facets have their own slightly different grain direction. Some angled facets reflect warm neutral shadow #827e76, others reflect softer light titanium #cdc8c0. The very slim gently rounded chamfers at each facet edge are polished bare metal with clean thin bright catches of light, barely a hairline of occlusion in each triangular engraved border, deep cut charcoal numerals, a fine machined bevel on the inside of each number. A luxury tool watch level of precision finishing. Tactile, weighty, sophisticated, very specifically the natural silver of titanium, distinct from ordinary silver chrome. Restrained highlights on the ridges only, no bright white washes, no dark gunmetal, no scratched up metal, no stone or plastic. True metal optics, restrained dark and bright reflections articulating the solid facets. No large lens glints, no bloom, no sparkles on the metal.
Background stays the same dark near-black vignette, matching the game, but block all blue reflections on the object with neutral studio lighting flags.
Keep exactly the same regular icosahedral silhouette, crop scale, side margins and vertex positions, smooth slim bevels, deep black engraved serif digits in their exact rotations. Upright 16 on central triangle, upper-left rotated 7, upper-right 13, lower inverted plane 15, top 20 and 18, sides 11 and 12, bottom 4 and 2 exactly as the reference. Preserve every single number. No new text, no panels, no other elements in the shot. One centered die only. Square.

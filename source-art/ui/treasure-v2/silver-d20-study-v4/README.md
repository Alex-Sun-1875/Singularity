# 银骰材质提案 · 切面减光

## 生成记录

内置 OpenAI image_gen 以第三版亮银合金为参考生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。

SHA-256 `d72678797e8a3a2fdf8f6e9d59e0a65a02c7f356419b0f60bb368a50f8ea700c`

## 美术检查

切面偏暗，冷蓝反光较重，保留作过程对照。

横屏预览和原尺寸合成使用 Pillow 将设计稿缩至 518 × 518，按轮廓合成至[原画面](../../opening-journey-v1/05-dice-pair.png)的 (1007, 284) 位置。

## 接入状态

静态设计稿。未替换游戏资产、着色器或动画。

## 生成提示词

Use case: precise-object-edit. This is a subtle finish adjustment to an already approved design direction. Image 1 is the exact edit target. Keep it pixel aligned as a drop-in square RPG art mockup. Same one floating solid machined titanium silver alloy D20. Reproduce this SAME frame, centered size, camera, polygon silhouette, margins, background, faint stars, geometry, engraved numerals, positions and colors. Lock all details except the brightness of reflected light and the refinement of the metal finish.

Change ONLY the die's finish slightly: make it just a touch darker overall than the input, about 10 percent lower perceptual brightness. Keep this a luminous light, icy silver alloy, with the identical soft blue reflections. Do NOT make it grey, dull, dark gunmetal or matte. The main issue is that some reflections are too white. Gently compress the brightest white hotspots on the front 16 face, the upper-left 7 and the 13 faces, plus the lower face and corners. Tone down the broad diagonal white streaks into narrower softer pale silver reflections, with luminous midtones and more of the beautiful silver-blue metal visible between them. Dial back the star-like glints at the vertices. Keep thin sharp highlights just on the slim burnished edges, and cool champagne bounce faintly on the lower bevels. Increase the sense of real metal with subtle, very fine anisotropic hairline grain, slight variations in reflection across planes, alternating bright and dark reflected bands like a finely lapped luxury watch case, clean and immaculate with a sense of weight. Maintain contrast and visual clarity at small phone size. No flat grey wash, no added blue paint, no bloom, no white clipped faces, no extra sparkles or decorations, no obvious scratches or surface damage. This must look like a restrained small lighting/material revision of THIS object.
Preserve all numbers and orientations exactly as supplied, dark navy-black crisply incised serif numerals with thin polished lips. Center upright 16, left 7, right 13, below 15; top 20 and 18; side 11 and 12; bottom 4 and 2, matching the reference rotations. The background stays deep midnight navy. No text or objects except what is already in the input. Square, single finished render.

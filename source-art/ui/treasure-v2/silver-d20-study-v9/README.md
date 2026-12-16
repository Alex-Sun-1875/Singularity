# 银骰材质提案 · 微透钻石切面

## 生成记录

内置 OpenAI image_gen 以[第八版亮银钛合金](../silver-d20-study-v8/silver-16.png)为参考，保留亮银棱边和深刻数字，在切面边缘增加晶体折射与内部反光，生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。利用 Pillow 缩放至 518 × 518，按轮廓遮罩合成至[原版画面](../../opening-journey-v1/05-dice-pair.png)的 (1007, 284) 位置。

SHA-256 `3b82e119c4fd4f29c5393558bcf814f2cd4e23ee2c193f8b1bbf784b5376e185`

## 美术检查

已检查原图、两版对照与844 × 390 横屏预览。折射与高光集中在三角面的周边和顶点，正面 16 点仍然清楚，未见背面数字透出或蓝紫色反光线。仅作设计留档。

## 接入状态

原尺寸合成为静态示意，未更新游戏材质、着色器或投掷动画。

## 生成提示词

Use case: precise-object-edit / fantasy RPG item material study. Image 1 is the actual previous design. Make one exceptional premium D20 item render. Preserve EXACTLY its numbered icosahedron shape, pose, scale, single object, crop, number placement and deep midnight vignette backdrop, but markedly improve the material and optical depth. The old version is too opaque and plain. Art direction: SILVERY DIAMOND, a subtle translucent and brilliant cut crystal finish cradled in very fine polished white platinum edges. Light, luminous, clean and precious. Readable at game scale.

Reimagine the broad triangular faces as a translucent, colorless diamond-like mineral of exceptional clarity and a luminous silver heart, instead of the prior opaque brushed metal. A thin transparent cut crystal layer over an internal silver core, with convincing depth of several millimetres, silvery transmitted light gently visible near the margins, a few beautifully shaped, internally reflected angular facets and crisp small triangular glints beneath the surface. Elegant refraction is clearly perceptible, especially at the edges and vertices, yet it is still a substantial solid die, only about a quarter transparent visually. Retain the simple larger planar faces and strong light-versus-shadow difference between them. Look at the way a high-end rose cut diamond has a few bright silver-white and charcoal internal kite reflections. Use these selectively, keep the center of each broad face calm and clean. A clear polished crystal rim caught by a narrow white softbox light, tiny sharp caustic accents and a few delicate pinpricks of light where facets meet. Slim satin-white silver chamfers articulate the major edges, no bulky metal bars. Selected edge highlights sparkle gently against the darker facets; dark sides subtly transmit light. Level of finish of a luxury flawless diamond in fine platinum. Predominantly bright neutral white platinum with very faint cool moonlit undertone and a shadowed smoky silver base. Carefully exposed with no bleached white faces. NO colored reflection lines, blue or purple streaks or rainbow, no golden tint. No separate glued-on gems, no decoration, no ornamental patterns. Absolutely no shattered glass, cracks, stone, frost, bubbles, snow, gritty texture, no messy excessive facets. No numbers visible from the back of the object. No see-through glass shell or hollow wireframe construction. No drawn-on sparkle symbols, no fantasy magic effects.

Make a particularly appealing central face: smooth luminous silver diamond with a hint of optical depth, a subtle under-the-surface angular reflection towards the perimeter, calm contrasting field behind a large perfectly legible engraved serif '16'. All numerals are the original sharp deep graphite engraved inlays with a tiny cut bevel, same position and orientation as the input. Keep numerals dark and immediately legible at small size. Center upright 16, tilted 7 on the left, 13 on the right, 15 beneath, upper planes 20 and 18, side faces 11 and 12, bottom planes 4 and 2. No duplicate digits. Keep the silhouette sharply in focus across the full object, all points and corners completely in frame with identical margins. Single centered die, no people, hands, interface, labels, logos, captions, layout, or other objects. Square 1:1 photorealistic jeweller-quality macro studio product render on the same near-black background.

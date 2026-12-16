# 银骰材质提案 · 亮银合金

## 生成记录

内置 OpenAI image_gen 以[第二版拉丝银](../silver-d20-study-v2/silver-16.png)为参考生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。第二版的灰色偏重，本版改用冷白银面与局部暖色反光。用 Pillow 将设计稿缩至 518 × 518，按骰子轮廓遮罩合成至[原版画面](../../opening-journey-v1/05-dice-pair.png)的 (1007, 284) 位置。

SHA-256 `c8b1b49cc73e2aaa898ab079d8d3ac340d47eecea0ced4a61a00e7626da2c4ed`

## 美术检查

已检查 844 × 390 手机横屏，中心 16 点的深色刻字清晰，切面的冷色反光和窄幅暖色边光可辨。仅作设计留档。

## 接入状态

仅作静态材质参考，未修改游戏资源、着色器和投掷动画。

## 生成提示词

Use case: precise-object-edit. A material design iteration for an existing silver d20 game asset. Make ONE high-quality square 3D game material render, preserving the same dice geometry, numbers and scene.
Image 1 is the edit target. It is much too charcoal, too brushed grey and looks like dark iron. Significantly brighten the metal itself into a prismatic bright polished silver alloy. Change the material on the die only. Preserve its SAME exact silhouette, single die, front-facing 16, center, bevel shape, view angle, scale, dark background, star positions and crop, so it can be dropped into the original interface.

Art direction: An exquisitely crafted, lustrous, bright white titanium-silver alloy jewel with a subtle, clear icy blue-silver cast from its environment. Clean white platinum and light arctic silver on the big planes, beautiful reflective soft bands of pale sky blue and ivory sweeping across the planes, a whisper of warm pale champagne reflection along a few of the lower polished bevels, narrow contrasting cool cobalt-steel reflected bands on side facets. Keep the die unmistakably bright SILVER in color. NO dull grey, dark iron, pewter, charcoal or flat desaturated metal. Aim at mid-light luminous metallic tones, brighter than the reference by a lot; front face about #b4cee5 in the middle with a beautiful soft ivory-silver ribbon of reflected light and a soft cool shadow gradient, sides like reflective high-end watch-case alloy. The shine should come from shaped alternating light and dark reflections, with a small number of sharp specular peaks, never an all-white mirror, no overexposed white planes. The object should feel solid, dense, precious and expensive. Short anisotropic satin-polished metal grain only visible up close, hand-lapped facets, immaculate mirror-burnished edge chamfers and crisp narrow recessed triangular border lines. No chunky scratches or weathering. A clear central face and contrasting facets, bright cutting edges. A deep dark blue-black engraved serif numeral on each plane with fine glint along its incised edge. Maintain tactile metal engraving, dimensionality and strong readability at small size. Restrained, sophisticated.
Keep precisely the same numeral geometry and placement. Center is one large clear upright serif “16”, upper-left rotated 7, upper-right 13, lower 15, small top planes 20 and 18, far left 11 and right 12, bottom left 4 and bottom right 2 rotated as in input. No decorative additions. No other objects, no extra lettering, no branding. No glowing floodlight, no particles added, no pure white wash, no glass, no gemstones, no blue paint or dyed surfaces, no gold trim, no purple or rainbow. One polished die only, same margin around its silhouette.

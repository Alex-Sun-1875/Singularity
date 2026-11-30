# 赫拉格 · 伏身姿态与银灰短毛

按[侧身补火稿](../skin-concept-v5/README.md)重做近身轮廓。狼头压低并伸向前，肩胸厚于腹部，前后爪有错位，尾巴从尾根上提后收尖。全身铺连续细毛，背线向尾部梳顺，胸腹和四腿顺身体往下走。银色集中在肩颈外层和少量短毛尖上。

在 [NewDLC CC0 底模](../open-model-v1/README.md)上制作伏身站姿，由原 36 根骨骼驱动。将细毛纹理按毛流投影到原 UV，再将 648 处短护毛逐顶点投影到皮肤上并插值蒙皮权重，外层共 5184 个三角面。透明图集滤去大块深色毛根，靠近身体的毛根由连续底毛承担。肩颈允许短毛略微抬起，侧身和尾迹贴近皮肤。

| 文件 | 尺寸或格式 | SHA-256 |
| --- | --- | --- |
| `guard-fur-source.png` | 1254 × 1254 RGBA | `0b5808fe5b44ff9e29d517d7b60a36003a45f13af9120fbe3d1fe53f205fb486` |
| `continuous-coat-source.png` | 1254 × 1254 RGB | `bec6de9a18d32d067a23835efa3d8ad5a8881f5218146d9484f030579b849d8c` |
| `guard-fur-atlas.png` | 768 × 768 RGBA | `228d6b2c10ce3fa145753d6bacf554b7f91b58c0d6f59922ff7937c19400c97f` |
| 短毛底稿的 GLB 重建记录 | GLB 2.0 | `ed66d3d60d373afcfb06d6564af13434e7763a066e9a4b62b9905f62de1ce20e` |

`guard-fur-source.png` 和 `continuous-coat-source.png` 使用 OpenAI ImageGen 由项目自有概念稿生成。离线处理复用 Pillow、NumPy 和 SciPy。当前运行资源的重建入口见[正侧参照与长毛轮廓](../runtime-reference-v3/README.md)。

## 实战检查

Blender 重新导入后检查了两套蒙皮几何、36 根骨骼和细毛的外轮廓。透明裁切中的细毛在游戏的远机位会比设计稿的单根毛尖更淡。

## ImageGen 提示词

### 连续底毛

```text
Generate one square, seamless tile for the DIFFUSE / BASE COLOR of a realistic dark fantasy wolf's densely packed, smoothly laid, dark charcoal and subtly cool silver-gray fur. Image 1 is our original Hrag wolf art for the palette and fine hair texture only. Fill the ENTIRE square edge to edge with just the flat close-up pelt material, orthographic directly facing the pelt. The fur lies flush, brushed in ONE direction from the top edge toward the bottom edge, long enough for the fine strand lines to be visible, very slightly wavering in the same direction, naturally overlapping at micro scale. Many dozens of parallel thin smooth hair filaments in every area of the tile, subtle irregular smooth sloping tonal variation. The dominant diffuse color is fairly dark neutral charcoal (#35383d) with small glints of silver gray (#7a8188) threaded along the flow. Soft and even albedo, understated low contrast, no baked directional lighting, no shiny chrome reflections. Seamless texture across all four edges. No distinct isolated tufts, hair locks, curled clumps, dots, spots, patches, islands, bumps, rows of roots, repeating bands, crossed grain, waves, spikes, raised wisps, silhouette, gutters, borders, text, body parts, transparent background, depth blur or perspective. Exactly one material swatch, full frame, flat soft lighting.
```

### 护毛原件

```text
Generate a production texture atlas of four separate realistic dark fantasy wolf HAIR TUFTS on a genuinely transparent background. Image 1 is our Hrag game concept, use it for the stepped curves, black guard roots and silver gray glints visible on its mane. Texture sheet, SQUARE, 2 by 2 uniform grid with generous clear margins. Ensure each strip is vertical in its cell and roughly the same height. Each has ROOT at the BOTTOM CENTER, wide broad dense root for thickness, and freely flowing tapering strands with INDIVIDUAL pointed TIP strands pointed at the TOP (mostly aligned with a subtle shaped curl). TOP LEFT cold steel-silver, high contrast slender highlights along mid and tip, ashy charcoal roots, 6–9 grouped long layered coarse locks for the ruff. TOP RIGHT cloth charcoal distressed with cool pewter midtone tips, a little less bright and thicker curved tapered silhouette, 7–9 coarse shaggy locks. BOTTOM LEFT deep glossy black with subdued charcoal edges and just two darker silver ribbons, sparse ragged outer strands for lower flank. BOTTOM RIGHT cold coal-black and silver gray separated elongated finer guard hairs, drifting slightly right. Each looks like the underside of real glossy canine guard fur under neutral generous diffused white light, material flows gradually dark root toward gray sheen with several well-defined finer streaks. Silhouette must be full at root then break naturally into a few pointed staggered ends. Individual cutout alpha around tips and wisps; no outer white halo. NO head, body or paws, no hair ball, no skin, no background, no fake checker, no cast shadow or backdrop, no seams, no labels, no fire or warm orange in the atlas.
```

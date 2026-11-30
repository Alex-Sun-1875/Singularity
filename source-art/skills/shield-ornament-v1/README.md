# 四系蛋形护盾罩面花纹

[四系 Web 实录对照](runtime-shield-ornaments.jpg)

每系取两种主纹，搭配较小的短纹，沿罩面中段两侧错落分布。战士用银灰刃形刻纹，弓系用青绿叶脉，火系用琥珀卷焰，雷系用蓝白分叉电纹。罩面中间留出人物和武器的观察空间，石地和服装细节仍能透过罩面看见。刻纹以同系浅色反光配窄暗边，清晰度来自纹线本身的明暗变化。

## 素材来源

`ornament-study.png` 是 2026-11-19 用云端 OpenAI ImageGen 生成的 2 × 2 白线透明样张，无参考图。人工检查每格的题材、轮廓和透明边缘后，以 Pillow 提取各格两组花纹，清理低透明度杂点，缩放、调整方向和明度以排出主纹与短纹。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| [生成样张](ornament-study.png) | 1254 × 1254 | `a106dd788b47d132bf6eafbd0bd32752ae7b86342a47fa2447b435d8ccf506ff` |
| [首版游戏遮罩](ornament-mask.png) | 512 × 512 | `bcd760f6cf9c858098bd9358a6dae4b73c37bf03687c18807c446da63d38b9b1` |

后续的小花纹试样见[小刻纹版](../shield-ornament-v2/README.md)。

### 生成提示词

```text
Create ONE square texture atlas for a top-down dark fantasy game VFX shield engraving mask, four coordinated ornaments in a clean 2×2 chart with exact equal quadrants and generous separation. Transparent background. MONOCHROME PURE WHITE STROKES ONLY, uniform white fill for strokes, soft antialiasing, enough width for the texture to remain readable at 120 screen pixels, no glow, drop shadow, text, borders, panels, numbers, characters, gradients, gold, grey shading, color, or decorative frames. This is a machined mask with original hairline-free engraved filigree, not an illustration of a shield itself. The composition inside EACH quadrant should be similar: 4 to 6 organically spaced, distinct, loose small ornamental sprigs across a WIDE horizontal strip about the middle third to half of the quadrant. Visible groups staggered along the left and right portions of that strip. Reserve the innermost central 28 percent of the quadrant almost empty for the character silhouette in the game. Leave wide completely transparent margins at top and bottom and 8% at left and right. On each side, use ONE medium gracefully flowing main flourish and ONE or TWO short supporting marks of different shapes and angles. Vary curve length and direction in a coordinated calligraphic hierarchy. Keep all motifs materially understated, airy, recognizable, somewhat close-knit within each group, like an elegant etched inlay on enchanted glass; don't build diagrams, letter glyphs, a magic circle, an oval enclosure, symmetry across both sides, insignia, closed medallions, ornamental lettering, large abstract icons, or vines that fill the cell. Four distinct themes in correct atlas positions: TOP LEFT Warrior: steel-engraving-style sweeping tapered blade-shaped stems, a slender pointed barbed accent, open shallow arcs, two delicate triangular nick marks integrated into the filigree. TOP RIGHT Archer: very sparse leaf-vein and fletching curves with tiny narrow leaves, two organic unfurling tendrils and short wind accents. BOTTOM LEFT Fire mage: gently upward arcing, clean luminous tapered flame curls abstracted into flowing white ornamental lines, untangled tips, two small drifting embers. BOTTOM RIGHT Thunder mage: broad sweeping slightly angular branching flashes abstracted into elegant split filigree, tapered threads, several short staggered branching strokes, no ring or circle. Match the visual weights across the four masks. All ornament ink stencil strokes white, negative space empty transparent. Each quadrant is independent with no shared drawing at the quadrant boundaries.
```

## 游戏接入

四系共用一张遮罩，随 `boot-vfx` 加载。材质根据罩面法线弯曲纹样，靠近外缘时逐渐淡出。颜色取自对应护盾的技能配色。纹样随罩面展开、承受命中并消散。

## 验证

Cocos 3.8.8 的 `test` 档 Web-mobile 资源分包构建通过。四系画面录自 844 × 390 逻辑视口，战士和火系实际施放技能，弓系和雷系进入通用护盾状态取样。上方战斗帧仅裁切和缩放，下方从游戏遮罩提取对应纹样并按职业着色。

六段实录均检查贴图与职业对应、鞋底包覆、命中反馈和护盾清理，另外检查了火系移动、提前击破与暂停恢复。浏览器无脚本或着色器错误。`npm run check` 和 181 项现有测试通过。TapTap 真机画面待验证。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| [运行对照图](runtime-shield-ornaments.jpg) | 1496 × 824 | `67ea827d353bf433f6f18cc0ecff774606fcfa3161bb243f70675fe25f9369f9` |

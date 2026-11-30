# 四系蛋形护盾 · 小花纹

[战斗画面和展开纹样](runtime-shield-ornaments.jpg)

每系有九种小纹样，各排两枚，在罩面中段两侧错落成四簇。一簇由四或五枚小刻纹组成。每枚的方向、明度和大小略有变化。战士取刃形与棱角，弓系取芽叶和分枝，火系取卷焰与火星，雷系取分叉和折电。同系的小纹样共用技能配色，人物正前方留空。

## 素材来源

2026-11-19 用云端 OpenAI ImageGen 生成三十六枚纹样的透明样张。检查四系轮廓后，用 Pillow 清除低透明度杂点，从样张抽出独立形状，并按罩面位置镜像、旋转和缩放。检查了游戏遮罩中每簇的间隔与清晰度。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| [生成样张](small-ornament-study.png) | 1254 × 1254 | `c2d9a2ff044e4bcb90f3272172463018a0066dc041f550beae1f38033e079beb` |
| [试装遮罩](ornament-mask.png) | 512 × 512 | `7ee3b35563cb1c64bf075f0eb98867a60cf318184c0b28145b37be45cc15eb0c` |

### 生成提示词

```text
Create a perfectly square, practical monochrome stencil sheet for the many small engraved ornaments on a medieval fantasy action RPG's transparent egg-shaped protective shield. Output only compact solid WHITE designs on a transparent background. This sheet must contain EXACTLY 36 distinct isolated small designs in a precise, regular SIX COLUMNS by SIX ROWS arrangement. Each small design centered within its own equal square cell, open transparent gap to the next cell on all sides. Overall corners and edges stay transparent. No labels, numbers, dividing lines, grid, boxes, sample shields, lighting effects, illustration background, textures, shadows, gradients or outlines around groups. Nothing joins the cells. Use clean shape silhouettes with softly antialiased edges. All strokes are solid white with strong thickness so they remain legible when a small motif is rendered about 8 to 18 screen pixels wide. In each cell, design ONE original and compact ornamental mark, sometimes two to three connected strokes or one tiny paired accent, with enough width, preferably oriented diagonally. Think graceful forged/etched filigree, organic asemic symbols and small clusters of decorative curves. No long swirling flourish, runic alphabet, pentagram, circles or full medallion. Use about 56 to 68 percent of each invisible cell in the larger dimension, keep at least 18 percent of negative space on every side (no mark can be wider than about two thirds of its cell). Visually centered within each cell. Similar level of detail and weight across cells. The 6x6 layout has four 3x3 quadrants; each quadrant is full of NINE varied marks of the same decorative vocabulary. TOP LEFT nine martial silver-engraving motifs: small barbed blade, hooked spear point, crossed tapered knife tips, notch chevron, split blade sprig, twin scoring slashes, narrow engraved diamond with thorns, two-point fan, and tiny swept blade fragments. TOP RIGHT nine botanical archer engravings: three leaves on a short joint, curved two-leaf sprig, folded leaf with notch, feather splinter, split leaf veins, three pointed wind petal tips, small twig forks with a thin elongated leaf, paired leaf shoots and a small three-leaf bud. BOTTOM LEFT nine flame arabesques: miniature open S flame curl, flicked fire petal, two closely linked flame tips, hooked ember, crescent whorl, split curling flame, two flame wisps like small commas, a little heat ripple, and a three-tip tuft. BOTTOM RIGHT nine lightning engravings: tiny asymmetrical fork with an open arc, short three branch electric spur, lightning comma, forked chevron, two thin flash slivers, offset branching fracture, sharp two-prong hook, short zig with splinter, and angular electric bud. All thirty-six marks the SAME WHITE; game colors them later. Do not change the quadrant order or number of cells.
```

## 试装记录

试装时从 `boot-vfx` 读取共用遮罩。材质根据罩面法线弯曲纹样，并用窄暗边衬出小刻纹。现行效果见[四系护盾实录](../skill-colour-shields-v25/runtime-shields-clear.jpg)。

## 验证

Cocos 3.8.8 的 `test` 档 Web-mobile 分包构建通过。已确认浏览器从 `boot-vfx` 加载的遮罩与源文件一致。对照图上半部来自 844 × 390 逻辑视口的战斗画面，仅裁切和缩放。战士和火系由技能触发，弓系和雷系由通用护盾状态取样。下半部展开每系的遮罩并配色。

检查了浅石地上的小刻纹层次、人物和武器的可见性，以及六段实录中的命中、消散和脚部包覆。火系移动和提前击破通过，浏览器无脚本或着色器错误。TapTap 真机画面待验证。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| [战斗对照图](runtime-shield-ornaments.jpg) | 1496 × 873 | `5a272165e92ba1a6ee265ba7f326ae68d9c80c1f840fea4e3a8ff698129cd286` |

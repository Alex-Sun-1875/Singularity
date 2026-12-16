# 银骰材质提案 · 拉丝钛合金与窄倒角

## 生成记录

内置 OpenAI image_gen 依据[第六版](../silver-d20-study-v6/silver-16.png)的构图和本次用户提供的钛合金多面骰照片（文件名 codex-clipboard-427ad647-e5b2-423c-beb5-db905ba76f2c.png）生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。参考前排左侧二十面骰的加工纹、刻字和倒角色泽，略提亮暗面。以 Pillow 缩放至 518 × 518，按骰子轮廓遮罩合成到[原版画面](../../opening-journey-v1/05-dice-pair.png)中 (1007, 284) 位置。

SHA-256 `1bc9aa92b9ba23fa21cb7ddda9f8a7264dcf02879b776b9dd3dac68993fb0ea5`

## 美术检查

已核对手机横屏静态图的 844 × 390 显示效果。16 点清晰，切面随方向有明暗变化，蓝紫和暖色反光集中在窄倒角上。保留原有衬线数字。仅作设计留档。

## 接入状态

静态提案，未替换游戏资源、着色器或动画。

## 生成提示词

Use case: precise-object-edit. Art-direct a material and finish design for ONE existing game D20. Output one square premium photorealistic macro render. Input image 1 (single 16 die) is the geometric template only: keep this exact silhouette, centered front-on camera, number positions, rotations and crop on the midnight background. Input image 2 (the photograph of several real machined titanium dice on slate) is the master material and craftsmanship reference. Closely match the foreground 20-sided die near the lower left of image 2, the one with the triangular faces 2, 20 and 14. Use only that object's material. Do not render a group, a table, or the cube.

The requested finish is just a little brighter than the real reference photograph (image 2). A single solid precision CNC-milled bare titanium icosahedron with satin-brushed triangular planes. Match the photograph's true natural silvery titanium color: neutral graphite silver with very slightly warm neutral highlights on the planes, subtle fine curved machining striations sweeping within individual triangular faces, sharp boundaries between faces. Distinct reflection values per facet, believable metallic weight. Softbox-keyed directional light from the upper left and restrained fill so the faces in shadow are a step more readable than the original photograph. Center upright face carrying '16' in medium-light silver titanium showing fine directional tooling and a soft wide metallic sheen; one neighboring plane bright platinum silk, the opposite neighboring plane deeper smoky titanium, bottom side planes rich medium-dark steel with readable carved numerals. Maintain depth, no blown white patches, no crushing the lower facets to black. No broad cloudy white diagonal streaks.

Crucial identifying detail from the photograph: the very narrow flat machined chamfered edges have a beautiful subtle heat-anodized titanium oxide color shift, thin metallic steel-blue and cyan along a few lit bevels, with restrained hints of violet, pink bronze and straw at the corners as the angle changes, and a few clean silver hairline catches. Color confined to the narrow beveled edges ONLY. Mostly natural metal silver overall. Real optical iridescence, restrained, uneven, never a neon border. REMOVE the decorative inner triangle pinstripes and pillow-rounded rims of image 1. Make each face unbroken flat brushed titanium right up to its crisp, chamfered edge as in the photograph. No extra inner frame or raised rails.
Numerals are deeply machined into the bare metal, with dark recessed floors, a slim glint on the cut wall of each stroke, physically engraved rather than printed. Clean, strongly readable gently rounded digits inspired by the photo. Keep the original game's exact numbered layout: one large upright '16' on the front triangle, to left rotated 7, to right 13, below 15, top facets 20 and 18, sides 11 and 12, bottom 4 and 2 respectively in their original orientations. Keep face 16 as the clear visual focus, strong contrast at small phone size.
The whole die is crisply in focus with top and bottom points fully in frame and the same padding as input 1. Keep the near-black vignetted game background. No scenery, no UI, no other objects, no watermarks, no captions. No beige or yellow gold all over, no blue-tinted painted faces, no chrome, no glitter, no mystical glow, no rainbow wash. This should resemble a real photograph of a subtly lit precision titanium die.

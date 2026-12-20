# 赫拉格换皮设计 v1

> 本页的历史预览或试稿已[移到项目外](../../../../../../docs/assets/README.md)，可按原路径追溯。

以已接入 Cocos 的四足狼底模为尺度依据。皮肤表现一个长期沿磨坊上游活动、被火油烫过的狼王。战斗距离先看灰鬃和黑背，近处再看缺耳、旧灼痕和琥珀色眼睛。

| 部位 | 设计要求 |
| --- | --- |
| 背脊、头顶、尾背 | 炭灰至炭黑的大色块，保留毛流明暗。背色从侧腹自然收散，毛向由肩背往尾部。 |
| 颈肩与胸前 | 烟灰色短鬃沿颈侧斜向肩胛，边缘以不规则毛束过渡。颈后和肩部承担俯视识别。 |
| 侧腹与四肢 | 暖深灰，脚掌和腿连成同一色系。把视觉对比集中到颈肩。 |
| 左耳与左肩 | 解剖学左耳外缘一道浅缺角。左肩上方留一处钝褐灰旧灼痕，少量短毛向脊背过渡。两处均保持干燥、愈合后的表面质感。 |
| 双眼 | 小面积低饱和琥珀色，靠眼球反光和眼缘阴影读出视线。 |

换皮以现有 UV 的底色和法线表现短毛与材质起伏。主稿的轮廓毛尖和尾部略比底模饱满，实装以同机位对照里的原模型体积为尺度基准。左耳缺角属于可单独验收的局部剪影。

## 文件与检查

| 文件 | 用途 | 尺寸 | SHA-256 |
| --- | --- | --- | --- |
| skin-design.png（已归档） | 左前、左后俯视和右侧三视角材质稿 | 1536 × 1024 | `bf88142d8560741e87f95d00e9cde228cc943d3130f03ce86c37bf4bb331e0b5` |
| `battle-comparison.png` | Cocos 原战斗帧与原尺寸换皮示意 | 1266 × 1271 | `25f7dafe1dbfc3e55b5227503feeedcefbf0286b5055ae218560e0e4c1fd0e5c` |

两张生成源图均使用 OpenAI 内置 ImageGen。输入取自 [已接入的 NewDLC CC0 底模](../open-model-v1/README.md)和断轮磨坊的 Cocos 横屏实战截图。主稿取底模局部与战斗视角局部为参考。战斗示意把主稿材质转绘到原帧中的狼，再用本地遮罩合成回原帧。像素比对确认遮罩外差异为零。缩回 844 × 390 战斗视口后，灰鬃和深色腿脚可读，肩伤仍属于近看细节。

状态为设计稿已完成，材质贴图制作与引擎落地待做。

## ImageGen 提示词

### 多视角材质稿

```text
Use case: stylized-concept
Asset type: 3D game creature skin look-development sheet for Hrag, a dark medieval fantasy wolf boss. Landscape 3:2 art sheet, neutral warm charcoal-gray matte studio, absolutely no words or graphic labels.
Image 1 is the existing runtime wolf mesh render and is the geometry reference. Keep its lean long body, muzzle length, leg lengths, four paws, head size, throat silhouette, tail length/height, and overall mass. Do a premium texture/material design on this same game model. Image 2 is the ordinary high camera and daylight contrast reference, ignore its fuzzy current paint and any HUD fragments.
Composition: one dominant full-body left-front three-quarter render occupying the left two-thirds, the entire animal inside frame with breathing room and strong contact shadows. Two smaller full-body consistency views stacked on the right: upper is an elevated left-rear three-quarter angle clearly exposing the upper shoulders and top of the head, lower is the right side seen from slightly above. Separate the views with negative space only. Match size, proportions, markings, ears, and tail across them. Relaxed alert four-foot standing on real ground, head slightly low, eyes focused, mouth closed naturally, clean production art direction, rather than a cinematic illustration.
Material design: chest and shoulder ruff of dusty stone ash gray fur, a broad but flat wedge of layered short guard fur starting low behind the ears and tapering softly into one shoulder. Lay it flat within the existing mesh shape, suggest the grain in normal/baked texture and restrained color values. Forehead, dorsal line, croup and tail are matte soot charcoal with readable raised gray guard hairs. Lateral flanks, muzzle, legs and paws are weathered dark slate-brown with irregular transitions. The crown between both ears is dark. Paws are a darker continuation of the leg, no light socks. A filled-in throat and gray shoulders, no smooth black saddle piping or two-tone dog mask. One shallow irregular V notch on the rim of its ANATOMICAL LEFT ear (the closest ear in the large left-front view); the opposite ear stays intact. The ONE characteristic old lamp-oil burn is on the wolf's LEFT upper shoulder, a small irregular patch of shortened fur and dull dark umber / gray skin running a short way toward the spine, large enough to silhouette as a material patch from the rear-high angle, visibly healed and matte, no fresh injury or bright red. Eyes small natural ochre amber, with a narrow dark surround and a tiny reflected light only. The overall read at thumbnail size is black dorsal mass and an ash gray slash of short ruff and the dark legs.
Style: believable practical 3D PBR game look-dev, painted realism, lighting soft oblique pale daylight without a black-crushed exposure or colored rim, readable values against typical daylight grass. Concentrate the detailed textured fur around shoulders/head rather than make a noisy all-over carpet. Neutral background no trees, human, armor, clothing, accessories, particles, flame, glowing cracks, horns, ornamental spikes, giant fur silhouette, tooth baring, watermark, text, or lore props.
```

### 实战同机位局部转绘

```text
Use case: precise-object-edit
Image 1 is the exact edited crop from an existing isometric game frame. Image 2 is a material reference for the same wolf from another angle. Repaint ONLY the fur and skin INSIDE the current wolf silhouette in image 1. Output a 3:2 landscape crop with exactly the same camera projection, pose, body outline, size and position of the wolf, tail, ears, muzzle and every paw. Match all extremities to their precise pixel positions in Image 1, including the horizontal tail extending to the left, lifted rear joints, and muzzle on the right. Think a texture swap on an identical skinned polygon mesh, corresponding vertices of the outline must stay in the same place. Keep everything else in Image 1, including the green terrain and the cropped UI along the upper edge, in the same position, color and visual style. Preserve the ordinary in-engine lighting and current low top-down composition. This is a practical art direction paintover for game-distance readability.

Inside that exact silhouette translate the material from image 2: matte soot-black broad back and tail, irregular warm dark gray sides with fine painted texture, wider dusty ash-gray wedge down the neck and shoulder with low fur relief and grain along the body, a subtle muted brown-gray healed shoulder abrasion visible on its upper left near the spine, legs and paws dark dusty charcoal with restrained texture, small natural amber eye. Blend fur boundaries with directional grain like short layered fur, no smooth black piping, no white socks, favor broad color masses readable at small game scale. Do not move or add silhouette hairs, fluff, accessories, new geometry, scene changes, particles, shadows, dark lighting, new UI or people. Apply a surface look only, exactly traced over the existing game wolf silhouette.
```

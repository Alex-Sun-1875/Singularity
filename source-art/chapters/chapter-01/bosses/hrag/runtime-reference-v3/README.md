# 赫拉格 · 正侧参照与长毛轮廓

断轮磨坊的二维角色入口已采用[八向贴图](../directional-2d-v1/README.md)。本目录记录三维模型的制作与预览。

用 [角色设计稿](../skin-concept-v5/README.md)生成同一角色的正、侧视参考，校准狼吻、肩峰、前后爪和尾巴。Images 2.6 校准稿用来区分狼头与肩鬃，收窄颅骨和脸颊，延伸狼吻，收细尾尖，把体量放在肩胸和肋部。侧视的连续黑银毛流烘入原 UV，正视用于鼻梁和额头。[OpenAI Images 2.6](https://openai.com/index/introducing-images-2-6/)

按 v5 主稿给肋胸和后躯增加厚度，尾巴加厚在中段，保留尾尖收束。正面重新收住肩胸前缘，露出前腿根。用同一组接地顶点测量，前爪的前后间距由 0.86 收至 0.31 个模型单位，后爪由 0.94 收至 0.54。四爪在侧面仍能分开，脚底高度保持一致。眼位向外分开，耳尖提起，狼吻向前伸。正视参考按新模型重新投射到额头、胸鬃和前爪，减弱额头横向亮带并恢复趾端细节。

下颌沿嘴角向后收，在颌骨与喉部之间做出原稿的上凹弧口。胸鬃前缘后收，沿正侧参考重新投射下颌短毛。弧口与下唇的变形平滑交接，沿用原有开合骨骼。

在本目录执行 `python prepare.py --fire-atlas` 可重建模型和火焰图集。模型沿用[短毛底稿](../runtime-coat-v2/README.md)的 36 根骨骼，保留 355 处较长护毛。Images 2.6 生成的 3 种火簇分布在 20 个骨骼挂点，共用现有图集和透明批次。肩颈主火最高，上背和尾根次之，尾中、胸腹、腿侧和脚踝用分开的短焰。前胸和腿部挂点跟随修订后的轮廓。重建图集时会附加[踏烬横扫的火锋和焦灰](../directional-2d-v1/README.md)。

| 文件 | 尺寸或格式 | SHA-256 |
| --- | --- | --- |
| `orthographic-source.png` | 1774 × 887 RGBA | `d8a4789ce9a0ac996778046fff9f8bc18b91ebad4814741d2c74b97b61ee9a85` |
| `orthographic-proportions-26.png` | 1774 × 887 RGBA | `34bbfcf5e21a2cfe0a7ad609f9e8bb6e0d61f8e1ca98dbd240799825522874c7` |
| `body-fire-source-26.png` | 2172 × 724 RGBA | `c8bb59ddb4db4a602523968b83b8d3544e81eac112e54ab1be9ac66c7310f5a1` |
| [运行模型](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/appearance/hrag-base.glb) | GLB 2.0 | `3238153b9952e21b876fa09c7e9617930d83e58e3579aa085a029eea3549877a` |
| [运行火焰图集](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/vfx/hrag-flames.png) | 1024 × 512 RGBA | `9fc98b32918bcf35dbc243a65ec14c0c08143cb805d3409850f6a863f813a99f` |

## 实战检查

在 Cocos 断轮磨坊比较了侧面、前侧和正面，确认前腿根露出，前爪落点收近，耳尖、眼位和狼吻在前侧能分辨。下颌特写从同机位对照，咬击时下颌骨骼实测张开约 27°。网页脚本覆盖三个阶段的五招及资源加载，16 项 Boss 规则检查通过。喉部毛边和趾端轮廓仍比设计稿硬，TapTap 真机待验证。

## ImageGen 提示词

### 附身火焰

```text
Create one production game fire-sprite sheet as a wide, three-column transparent RGBA image. The supplied reference is a crop of OUR approved Hrag concept, for the three flame shapes and their color only. Draw THREE isolated, very realistic red-to-orange living fire clusters on one canvas, with no body, surface, floor, halo, glow disk, text, smoke cloud or matte. Equal columns, ordered left to right, each cluster fully inside its third with at least 8% clear side padding, nothing touching. Match the reference's fire: hot amber filament cores small and concentrated, saturated vermilion mids, curved airy and translucent tips, tiny separated ember specks. Use a tall vertical component, especially on the side of the body. LEFT: the signature broad shoulder crest, a staggered bank of 5–7 individually readable twisting flame tongues climbing diagonally up to the LEFT from a shallow, slightly curved row of three close ignition points, widest and tallest to the LEFT of its base, weight from the v5 original shoulder fire behind the ears; more upward than horizontal and gracefully irregular. CENTER: compact forked flame nick for upper back and tail root, 2–3 lively tips, climbing diagonally up to the LEFT from a bright tapered base; less broad than the crest, higher than the smallest lick. RIGHT: a short very narrow chest/rib/leg wick, one distinctive backward curling red-orange flame, sharp readable crooked curl, predominantly upright with just a slight bend to the LEFT, bright feet taper to transparent with no flat cut. The bottom ignition point of each cluster is at the BOTTOM RIGHT of the local sprite footprint, all feet near the same baseline, so every flame rises from its body attachment point in the game. Use genuine transparent RGBA alpha throughout the empty canvas and between tongues. No boxes, gradients across the canvas, shadows, game UI or animal.
```

### 头身比例校准

```text
Use Images 2.6 for a precise production drawing edit. IMAGE 1 is the exact orthographic layout and the picture to edit, proportions of the head currently slightly too broad. IMAGE 2 is the artist-approved original Hrag design and is the sole design authority. Restore the EXACT identity and head/body proportions of IMAGE 2, with particular weight given to its right side figure. Keep the left side elevation and the right front elevation in IMAGE 1, the same alignment, baseline, coordinates of all four paws, body length, torso and tail extents, overall panel spacing and framing. This must remain a wide transparent orthographic two-view material and silhouette plate for a real 3D model. Do not include VFX or any scene features on the plate. The only modeling correction is to distinguish the lupine head with its own small angular skull from the full massive neck and shoulder ruff of the reference. Keep the long slim pointed wolf muzzle and the exact small amber eyes, move the visual back edge of the cheek/slim jaw slightly forward, narrow the lower cheeks and skull locally by about a fifth, make the head height around the cheek and crown a little smaller, keep the ear tips and black nose unmistakable. Let the full shoulders and deep chest behind the head carry the bulk and the main silver mane. Match IMAGE 2's slightly crouched powerful posture, paws and forelegs, soft dense charcoal and silver long fur which lies smoothly following the underlying anatomy, carbonized overlapping shoulder slabs, and natural low tapered brush tail. Keep the coat dark charcoal with long cool silver streaks, dark paws, small warm orange eyes. Use subdued realistic diffuse lighting, neutral color, clean alpha. On both sides maintain genuine visual registration and expected individual paws. Genuine TRANSPARENT background. No fire, no fire ring, no smoke, no floor or cast shadow, no text, no guides, no extraneous accents. Do not redesign, do not turn it into a different wolf, and do not restyle the full body. Apply only faithful alignment to the approved artwork with a clearly legible head in both orthographic views.
```

### 初始正侧参考

```text
Create a faithful production model-sheet from OUR EXACT Hrag hellhound character in image 1. Preserve the design identity and geometry from that reference, especially its right-hand side view. Show only two full-body registered orthographic views of one identical creature, arranged on a wide 2:1 transparent canvas. LEFT 68% of the sheet is the large absolutely true SIDE profile, facing RIGHT, no 3/4 perspective and level camera. RIGHT 32% is a straight-on FRONT view, same stance and body proportions, with the same floor baseline as the side view. Follow the supplied design precisely: long angular tapering black lupine muzzle, pointed low small ears, observable side cheek quiff, eye at about the shoulder crest height, head lowered and reaches forward, narrow neck behind the head opens into a massive heavy thick and deep furry shoulder and chest, smooth muscular flank and slimmer tucked abdomen, long thick grounded forelimbs with wide dark paws and toes, grounded bent hind legs with visible hocks, front feet offset fore and aft in profile, long tail transitions broadly and continuously from rump and tapers toward a soft rounded brush end nearly horizontal, relatively low tail with natural gentle bend, not a vertical flag. Black fur dense, smoothly brushed and continuous in coherent anatomical directions, ash-steel silver shine fine strands only on head and along the upper neck, shoulders, top of flank and tail, matte charcoal legs, fine soft hair edges without obvious spiky clumps. Amber eye. Preserve the charred layered shoulder area of the supplied concept and its scale, with dark raked stone-like grain close to the body. Only this wolf with four distinct legs per view. Render in neutral diffuse light with no perspective distortion, no cast shadows. No fire anywhere, no fire ring, no smoke, no ground, no accessories, no text, no labels or grid. This is the identical character from image 1 presented clearly for fitting its posed mesh and baking textures. Use genuine transparent alpha. Entire tails, nose, ears and all paws clear within margins.
```

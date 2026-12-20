# 赫拉格地狱犬外观

> 本页的历史预览或试稿已[移到项目外](../../../../../../docs/assets/README.md)，可按原路径追溯。

视觉重点是悬在肩背上方的断裂余烬光环。下方是炭黑短毛、烟灰鬃领和炭化的左肩旧伤。保留单头四足、长吻和缺角左耳，方便沿用已接入底模的动作。

| 部位 | 设计 |
| --- | --- |
| 肩后光环 | 三段不等长的炭黑弧片围成一个内空的斜环。外缘像碎焦壳，内缘露出窄橙红热边，断口留少量余烬。环随肩背移动，亮度始终以待机外观为基准。 |
| 肩背与鬃毛 | 灰鬃贴着轮廓收向肩胛。左肩旧伤形成一片薄炭壳，间隙留一至两道暗红细缝。用贴图表现短毛和炭壳的厚度。 |
| 面部 | 小面积暗橙眼光，颌缘留一丝余温。优先保留俯身和合颚时的面部轮廓。 |
| 游戏镜头 | 光环宽度约为狼身投影长度的四分之一，投影上缘留在头顶名称和血条下方。光效集中于肩背上方。 |

设计稿的尾毛和肩毛略饱满，实装体积以同机位对照的底模为尺度。常态候选在日光草地上已经做过缩略检查，环读得出来，炭壳细缝主要在近景可见。

## 交付与检查

| 文件 | 内容 | 尺寸 | SHA-256 |
| --- | --- | --- | --- |
| skin-design.png（已归档） | 左前全身及俯视侧面地狱犬稿 | 1774 × 887 | `b902879fc08d11275e3ceb46fd8455b09b1f500c968d2ca99101fa58085bb640` |
| `battle-comparison.png` | Cocos 原帧与换皮光环同机位示意 | 1266 × 1271 | `4bbf9ed741b3a5c1ca3ec6d8583ed10018c0b45d75b8259c30ada9b0192ff276` |

生成使用 OpenAI 内置 ImageGen，参考 上一版材质稿（已归档）、已接入底模及断轮磨坊的 Cocos 实战截图。战斗帧由云端局部转绘和本地遮罩合成，角色与光环区域外的像素差异为零。当前交付是设计稿和静帧示意，材质、光环挂点与游戏内效果待实现。

## ImageGen 提示词

### 地狱犬设计

```text
Use case: stylized-concept
Asset: new hero skin design sheet for HRAG, the Torchsnuff Wolf King in a grounded medieval fantasy game. Image 1 is the rejected-naturalistic wolf design and now serves as anatomy reference only: retain the lean four-legged rig, long muzzle, single head, original length, identifiable notched left ear, and foot proportions. Image 2 is the actual above-and-side game camera reference, wolf orientation and footprint. Redesign Hrag to read immediately as a supernatural HELLHOUND under ordinary daylight.

Landscape art direction sheet, with a dominant left three-quarter full-body character render (everything visible, including tail, feet and halo), and a generous smaller full-body elevated side/top game-angle view at right. Both are the same exact creature and same halo as seen in two projections, clean warm-neutral gray studio backdrop and restrained contact shadows, no labels. Flat studio daylight key and neutral fill, strong clean value separation. Professional 3D game creature look-development, precise substantial surfaces and matte textures, not a poster in a cave.

The defining visual is ONE distinctive, compact CINDER HALO that hangs suspended above and around the upper shoulders just behind the ears. A slightly tilted ring in three uneven, clearly separated arc segments. Ash and burned dark iron at the outer surface, thin bright burnt-orange interior edge between dark crust, a few small punctuations of warm gold. The arcs taper at their broken ends. Make it instantly legible as a single open loop with a clear empty center, tilted steeply enough to show oval surface from the high game camera, positioned close to the animal and with top edge near the ears, a little to each side of the shoulder. It is made of floating embers and charred shards with subtle heat bloom, with air between ring and fur. Sparse tiny ember motes only there. Keep the eye, jaw, paws, and leg shapes clear; no ring painted on the terrain, no second circle, no runes, no magic pattern, no chains, no harness.

Transform the anatomy with infernal material: a pitch-black coat of short coarse ash fur, half-burnt smoky gray low ruff across the shoulder, old left shoulder burn now shaped like a deep dry patch of cindered, scale-like char with just two irregular glowing copper-red seams disappearing back into the fur. A few large fire-darkened rough planes embedded in the upper shoulder surface give a slightly heavier profile without horns, shoulder armor or long spikes. Dim red-orange warmth inside the dark jaw and a pair of small hot amber eyes, strongest on the face after the halo. The face stays long, sharp and recognizable, no theatrical grimace. Smolder, not burning wildfire. The outer body reads as textured coal black with gray on its planes and small warm edges. Legs and paws charcoal, no white socks. Respect the original rig's silhouette; allow a few millimeters of low surface relief only. Design a strong hierarchy: a readable broken ember halo, clearly identifiable matte-black hound underneath, then the directional shoulder glow and eyes. No white holy halo, fire carpet, neon outlines, red fog, oversized wings or multiple heads, extra limbs, broad trail, props, logos, or text.
```

### 战斗镜头转绘

```text
Use case: precise-object-edit
Output: practical visual development paintover, preserve the 3:2 original crop and every coordinate. Image 1 is the actual isometric Cocos gameplay frame crop and the exact edit target. Image 2 is the new 3D hellhound head, shoulder and halo design reference. In image 1 keep the creature facing right, the feet at the original locations, tail and ear tip at the original positions, original camera pitch, fur silhouette and size. Preserve original background grass, other scene pixels and the existing cropped nameplate and exact characters. Change the gray wolf's material inside the existing silhouette, plus add its compact suspended ash-and-cinder halo immediately above the shoulder blades behind the head, using Image 2. The halo only appears in the top right part of the animal's body, covering the empty air just above its upper shoulders and parts of the neck in perspective. Render it as a small tilted oval composed of three separated irregular dark-charred arc pieces with narrow burnt-orange molten inner edges. The uppermost part of the halo is slightly below the highest ear tip in this crop, visibly BELOW the text and HP display, left/behind of the pinna and away from the muzzle. It is detached from both skin and terrain and has a clear inner hole. Place it close to the body, about one quarter of this wolf's screen length. Its orange edge needs to stay readable when reduced to the small original in-game size. A handful of tiny amber sparks stay inside the immediate halo area. Surface: soot-black rough short fur, smoke gray nape with one dry cracked charcoal shoulder patch and a narrow dying-lava seam, a small amber-orange eye and a tiny warm reflection inside the closed dark mouth. Shadowed paws with charcoal grain. Keep the realistic grass, lighting, and silhouette of Image 1; make the result look like the same run-time model at the same instant with this new surface. No extra geometry, scenery, ground circle, artificial terrain glow, cone, telegraph, rune signs, chains, white bloom, raised body, giant haze or overhanging flames.
```

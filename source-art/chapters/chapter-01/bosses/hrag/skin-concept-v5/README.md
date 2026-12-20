# 赫拉格地狱犬外观 · 侧身与尾部补火

> 本页的历史预览或试稿已[移到项目外](../../../../../../docs/assets/README.md)，可按原路径追溯。

基于[火焰增强版](../skin-concept-v4/README.md)，给肋侧、腹缘、后腿外侧和尾巴中段增加分开的短焰。肩颈的高火带出轮廓，侧身火簇贴着毛流卷起，亮芯小，外围留出可见的黑毛和银色高光。

| 文件 | 内容 | 尺寸 | SHA-256 |
| --- | --- | --- | --- |
| [skin-design.png](skin-design.png) | 三分之四主视角及高机位侧视 | 1774 × 887 | `453435754068b701dde6ff0ad690e38303100a9fa8476d11ea4fafe450f9fdc1` |
| `battle-comparison.png` | 断轮磨坊同机位前后效果示意 | 1266 × 1271 | `dd2fcda12a7bd4e55b1e6abbcbb3fc77bcb3a664f84369aa4d2abed0430f8daf` |

主稿由 OpenAI ImageGen 基于火焰增强版编辑。战斗示意以同机位局部及本轮高机位侧视为参考，采用尾部、外侧后腿和肋腹三处局部遮罩合成。已检查两个文件可解码，确认战斗对照的变动像素仅落在局部遮罩内，并在战斗画面宽度检查短焰和毛发。游戏内特效待接入。

## ImageGen 提示词

### 双视角主稿

```text
Use case: precise-object-edit of an existing two-view artist's concept. Image 1 is our exact Hrag hellhound concept, with large dominant low three-quarter body on the left and small whole-body elevated side view on the right. Match every important identity and composition element: same poses and directions, face, big shoulders and proportions, charcoal black exceptionally glossy coat with steel-silver fur highlights, scorched shoulder slabs, four clear heavy paws, floor and framing. The high nape/shoulder fire, medium back and tail-root flames, under-chest and ankle accents, and broad irregular underfoot fire ring already look right and should be matched as closely as possible. Add actual short visible flames in FOUR SEPARATE previously dark zones on BOTH views of the very same wolf: (1) a moderate local flame tongue curling up at the lower mid ribcage along the outward fur, (2) an isolated small smoky red-orange tongue at the lower rear abdomen edge, (3) a hand-sized tuft of short upward flame over the outside of the hind thigh/hip, (4) two very short windblown tongues along the middle of the tail away from its root. Emphasize side-facing and low accents: clearly recognizable lifted tongues of fire with airy crimson tips, very narrow rich orange cores, and a tiny local warm bounce light. The most substantial new tuft on the flank should be around one third to half the height of the established shoulder plume. The four added flames must be visually distinct, with clear bands of shiny black untouched-looking fur between them. Natural wind flow follows the established fire direction in each view. Treat these as live curling flames, not painted lava lines, cracks, circular emblems or digitized orange patches. Keep the head, paws and polished muscle contours clear; no orange covering sheet, no linked stripe, no additional smoke cloud, no fire on the face, no second ring, no new props or text. Preserve full bodies and full ground ring within the original 2:1 framing.
```

### 同机位战斗示意

```text
Make a very precise local adjustment to IMAGE 1, a 3:2 crop of an original dark fantasy RPG battle art preview. IMAGE 2 provides placement, scale and color reference for the additions only. Edit ONLY inside the black-furred right-facing wolf's silhouette, within the currently dark part of the lower ribcage, the underside/rear edge of belly, its upper outer rear leg and midway along its tail. Add four distinctive separated lively ember-orange flame accents, matching the placements in image 2. A clearly visible small narrow curling tongue on the black lower flank that is about half as tall as the tail-root plume. One shorter flicker along the still dark abdomen edge. One compact tall and narrow tuft on the outer rear thigh, two smaller tongues halfway down the brushy tail. Use clear fine yellow-orange fire cores, burnt-orange middle sections and thin transparent red tips, with tiny local bounce light in the underlying silver black fur. The added fire must be clearly visible at normal scaled-down isometric play size, but separated by areas of glossy black fur. Keep the actor identical to the source pixel alignment as closely as possible: same wolf footprint, jaw, stance, legs, coat, existing bigger fire on its back, neck, chest, feet and tail root, same isolated ground fire spots and ring shape, unchanged grass, player sword and pose, health text and HUD. The new body accents stay within the existing wolf body bounds. No new UI, light beams, lava marks, big spreading washes of color, or props. Preserve exact 3:2 reference framing and object alignment.
```

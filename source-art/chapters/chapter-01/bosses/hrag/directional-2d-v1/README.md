# 赫拉格 · 2D 八向动作

以 [v5 确认稿](../skin-concept-v5/skin-design.png)为角色依据，保留宽鼻垫、短下颌、蓬松银黑鬃毛、肩部焦岩和分开的橙红火簇。五个原画朝向补三组镜像。断轮磨坊的二维角色入口使用 [运行图集](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/appearance/whole-body.png)。

在本目录执行 `python prepare.py`。脚本清理图层边缘，按触地中心校准站立、蓄势、咬击、踏烬抬爪、踏烬触地及三组扑击姿势，输出 1952 × 1952 RGBA 图集和方向动作清单。64 帧共用一张运行纹理。贴图用透明轮廓计算每帧所需的镜头深度，避免地面裁掉近侧爪尖。火锋与焦灰占用赫拉格火焰图集的右下槽位。

## 左右连爪

在当前游戏站姿图集取五个原始朝向，用 Codex 内置 Images 2.6 分别重画 [右爪整身接触帧](claw-right-source.png) 和 [左爪整身接触帧](claw-left-source.png)。提示词要求保持旧款低伏狼形、短吻、冷银白高光和炭黑底毛，沿用肩背火脊、尾根火簇及踝火位置，只随挥爪重新安排整身支撑。一侧前爪沿胸前横掠，另一侧前爪与两只后爪支撑地面。五个固定游戏机位保持相同俯角、角色尺度和透明留边，背面两爪各伸向相反方向，表面火焰保留细碎边缘。

`python prepare.py --claws-only` 清理透明边、校准银黑毛发与触地锚点，按另一只爪的原画镜像补齐三个方向，输出独立的 `claw-combo.png`。图集把踏步蓄势、右爪横掠、右爪回落换重心、左爪反扫和落脚收势连成一套整身动作。右爪的末帧与左爪的起手共用同一张换重心帧。脚底对齐后，使用双向位移估计和轮廓插值加密画格，再裁除透明留边。冲击波沿真实扇面从爪前贴地推出。

[换重心原图](claw-transfer-source.png)由 Codex 内置 imagegen 参考原五方向姿势板生成。提示词要求右前爪向支撑点落下，左前爪折肘抬向同侧肩下，两只后爪持续踩地。狼吻、银黑底毛、橙火位置与原机位按当前参考对齐。五向按下、右下、右、右上、上的顺序排入透明网格。

<details>
<summary>整身换重心提示词</summary>

```text
Create one production-quality transparent video-game sprite sheet containing exactly FIVE views of one precise intermediate full-body animation pose of the EXISTING character shown in this reference sheet. The reference shows five rows of different camera bearings of exactly the same established silver-black hellhound with orange flame mane and smaller ankle and tail-root flames. The reference poses in columns 3 and 4 are the exact neighbors you are inserting between: completed right forepaw slash and loaded left forepaw. Paint one whole original in-between pose, no collage. The right forepaw is dropping and rotates down and back toward its supporting foot position, forewrist still slightly bent, and is about to plant, with the right shoulder moving down toward support. The left forepaw starts to lift close to its shoulder and under its own half of the chest, elbow folded, no extension or completing a swipe yet. Neck lowered, head still looking at opponent, both hind paws grounded at the same places, tail follows the turn. This is a tightly grounded weight-transfer frame, never leaping. Preserve the same wolf muzzle, ears, thick silver-charcoal fur, fire positions and bright orange flame shape logic, shoulder shell texture and highly detailed painterly rendering. Match the specific camera elevation and bearings of each of the five reference rows and keep the model size and torso height midway between columns 3 and 4. Especially preserve near/far leg identity around the back and side. OUTPUT LAYOUT: exactly 3 equal columns by 2 equal rows, independent frames with ample transparent blank padding around every wolf so no cutoff or overlaps. Top-left faces screen DOWN exactly like reference row 1, top-middle faces screen DOWN-RIGHT like row 2, top-right faces directly RIGHT like row 3, bottom-left faces UP-RIGHT like row 4, bottom-middle faces directly UP exactly like row 5, bottom-right blank transparent. Same pitched fixed game camera as reference throughout. Full body including the tail must be contained completely in each cell. Do not include a background, floor, drop shadow, glow ring, flame swipe, labels, boxes, reference board, lines or any extra objects. Truly transparent RGBA.
```

</details>

Cocos 网页测试档在断轮磨坊逐帧核对正面与侧面的挥爪。打包后的八向帧共用地面锚点，游戏在右爪末尾采样换重心帧，再播放左爪预备帧。冲击波贴地离开前爪，侧面可见波锋与胸肩的间距。TapTap 真机待验收。

### 扬爪

[右前爪扬起](claw-raise-right-source.png)和[左前爪扬起](claw-raise-left-source.png)由 Codex 内置 imagegen 补绘。两个原图各包含五个机位。每一拍先把前爪扬到肩旁，爪尖张开并露出胸前的空隙，由另一只前爪和后腿支撑。打包统一三点支撑的地面锚点和银黑毛色。右爪挥完沿原换重心帧接左爪扬起，左右扬爪各有自己的蓄势和落爪画格。

<details>
<summary>整身扬爪提示词</summary>

两张原图共用以下提示词，末尾分别附右前爪或左前爪约束。

```text
Create one transparent production 2D video game sprite sheet with the exact established dark silver-and-charcoal flame wolf Hrag in the reference. Draw each whole wolf from scratch in the matching painterly style. Keep the same one head, blunt wolf muzzle, narrow upright ears, silver-black shaggy fur, dark shoulder plates, precisely the same orange flames on shoulder ridge and tail root with the same small flank and ankle fire tufts. Fixed equal 3 columns x 2 rows, with five complete full-body transparent cutouts. Row 1: DOWN directly facing camera (nose toward bottom edge), DOWN-RIGHT matching source row 2, directly RIGHT matching source row 3. Row 2: UP-RIGHT matching source row 4, directly UP viewed from behind matching source row 5, last cell blank and fully transparent. Game camera is the same pitched 30 degree oblique camera as the reference, same body scale and ground contact across all views. Do not copy any one prior pose. All five views illustrate the exact SAME distinct raised-paw apex pose just before a grounded horizontal claw strike. RAISED STRIKING PAW: lift from the shoulder, extend the elbow outward to the side and a bit forward, with only a slight bend so the arm reads long and open. Lift that whole paw up so its wrist and fully splayed claw tips are visibly at or ABOVE its own shoulder line beside the head. Clear negative space between the lifted foreleg and the chest. Wrist is above the muzzle, toes visibly open and dark sharp claws poised to sweep, foreleg lifted away from the ground. The opposite foreleg is planted very clearly, both hind paws stay grounded, weight shifts onto the opposite shoulder, torso opens and rotates very slightly, chest a touch higher as it winds up. Head still aimed at opponent, tail follows. This is a one-paw, three-point-grounded pose. No leaping, no crouch with forepaw under the muzzle, no curled paw tucked under the chest, no sitting, no raised second paw, no fingers or human hands, no blank glow around wolf. All cutouts wholly within each cell, with gutters, completely transparent background, no floor, no shadow, no smoke background, no claw trail, no energy waves, no guides or text.

Right:
The raised attacking limb is HIS RIGHT front leg. For the straight-on top-left frame it is on the viewer's LEFT. For the directly-away bottom-middle frame it is on the viewer's RIGHT. Match the handedness throughout, keeping his left forepaw fully planted.

Left:
The raised attacking limb is HIS LEFT front leg. For the straight-on top-left frame it is on the viewer's RIGHT. For the directly-away bottom-middle frame it is on the viewer's LEFT. Match the handedness throughout, keeping his right forepaw fully planted.

Most important: an unmistakable HIGH positive silhouette with one big widely spread paw raised out and above the shoulder. This is the peak of the anticipation, not the low release frame.
```

</details>

Cocos 网页测试档正面和侧面均实拍到右爪、左爪各自扬至肩旁。两拍由同一换重心帧衔接，扬爪后各有一次释放和实际命中，侧移例中可以躲过。233 项规则测试和类型检查通过。TapTap 真机待验收。

### 扬爪二次修订

用 Codex 内置 imagegen，以当前游戏的五向站姿为外观参考，重画 [右爪最高点](claw-raise-right-v2-source.png) 和 [左爪最高点](claw-raise-left-v2-source.png)。原图用于重新注册整身关键帧。运行图集沿用原换重心和接触帧。最高点的爪尖在耳缘外，侧视也能看见。右爪完成横挥后沿原支撑点回落，再扬起左爪。左爪前摇为 0.39 秒，两个最高点分别留出约 0.22 秒和 0.12 秒给玩家读招。3D 骨架用正确的前腿转向沿同一时钟向上扬爪。

提示词保持原银灰与炭黑毛色、短吻、低伏狼形、橙色背火及踝火。发力侧肘腕向外上方展开，爪尖抬过眼睛和耳缘，爪与狼首之间露出透明空隙。两只后爪和对侧前爪保持承重。画格按下、右下、右、右上、上的原游戏机位排布，整身重画，透明底且无地面、阴影和攻击特效。

在现有 Cocos Web 测试档加载本次脚本和贴图，分别录制正面和侧面 30 秒。两拍共用换重心画格，正面和侧面的首套连爪各命中两次，侧移样本躲过冲击波。两段各采到四张有效段画格，五招都按实际战斗逻辑释放。独立的 3D 检查确认两只扬爪在最高点均高过头部骨点。TapTap 真机待验收。

### 低位横扫与落地接爪

用 Codex 内置 imagegen 对照当前五向站姿，整身重画 [右爪外展](claw-horizontal-right-source.png) 与 [左爪外展](claw-horizontal-left-source.png)。提示词沿用银黑毛色、狼吻、低伏肩背和橙色火簇。发力爪在下颌与胸口附近展开，在正背面伸出躯体外缘，在侧面略伸过鼻尖。两只后爪和对侧前爪撑地，整身姿势走横向挥扫的路线，保持透明底和原机位，画内不含攻击特效。正后方机位用右爪整身帧的水平镜像对齐左爪的发力侧。

新整身外展帧接原横扫接触帧，收尾沿用换重心帧，右爪回落直接带出反向第二爪。扑击用原骨点和着地帧接右爪外展，后续共用横扫画格与冲击波。走路的悬空爪在原画内压低 6–14 像素，保留接地爪和十二帧位移节拍。

Cocos 网页测试档在断轮磨坊复核了 30 秒战斗。独立两爪释放相隔约 0.49 秒，扑后两爪相隔约 0.49 秒，扑击与两道冲击波各有真实命中。3D 横向行程超过 1 米，爪尖保持在头部以下。TapTap 真机待验证。

### 挥爪的承重与出手

沿用既有五向开爪与接触画格。在同一地面锚点上局部压低前胸，让后腿和支撑前爪留在原地。伸爪横过胸前时，保留完整的开爪和接触轮廓。快速切过两者之间的遮挡变化，让爪尖在接触前出现。用共用换重心画格连接左右两拍，扑击落地进入同一套摆爪动作。运行图集通过 `python prepare.py --claws-only` 重建。

### 正侧面挥爪重绘

用 Codex 内置 ImageGen 以游戏内右向站姿为参考，绘制 [侧面六张关键帧](claw-profile-v1-source.png)。上排依次为近侧前爪的屈肘蓄势、低位斜扫和落脚承重，下排为远侧前爪的对应姿势。左右机位按实际前爪的前后遮挡换序，两排帧沿同一后爪和地面锚点注册。右爪落脚帧直接交给左爪起手，扑后沿着地姿势进入同一动作。使用 `python prepare.py --claws-only` 重建。

源图 1536 × 1024 RGBA，SHA-256 为 `8bc5fd60185d06ce574fb9893cdf30d4fe6a06d12cbb455e8917f5d7337c2e6d`。八向运行图集 2048 × 2066，SHA-256 为 `c30e7b5b77385961daa8d79e21d1bdcc4c92cc8e7538c7b9f8a2c8a1725601d2`。

Cocos 网页测试档在断轮磨坊实录约 30 秒。朝右的两次横扫和朝左的扑后接爪均采到两张接触帧与共用落脚帧，两道冲击波各自命中。侧闪样本避开第一拍并截断续招。录像覆盖五招，播放与跳转已验证。类型检查及 30 项 Boss 规则检查通过。TapTap 真机待验收。

<details>
<summary>侧面关键帧提示词</summary>

```text
Use the attached transparent game sprite as the exact identity, brushwork, and fixed game camera for Hrag, our original silver-charcoal ember wolf. Produce a production turnaround-free animation keyframe sheet with SIX different whole-body frames. Transparent RGBA. Landscape sheet, precisely equal THREE columns and TWO rows, one full wolf inside each cell, with wide clear gutters. ALL six wolves are in the SAME strict right-facing side profile, same body length, depth, proportions, shoulder height at neutral and ground line as in the attached sprite. Never turn the head toward the viewer. Match the heavy furry grey-and-black body, canine narrow muzzle, one head, pointed ears, orange fire only at the mane behind the ears and tail root, small ember cracks on flank and ankle. Same stable outline and dark painted action RPG sprite colors. Draw anatomy like a real athletic wolf with weight: muscular upper front leg, canine elbow tucked under chest, broad padded paws with short dark claw tips (no human wrist or fingers). Tail and crown need to stay within each tile and shoulder flames track the torso. Only the three supporting feet bear the weight. Hind paws occupy the same fixed points in every panel; stable body mass, no bounding, rearing or floating. Each action is a short diagonal low rake rather than a leg reaching out straight like a spear. Stage the action through the shoulders and clear changes of silhouette.
TOP ROW is the NEAR foreleg (camera-facing front leg), FAR foreleg stays firmly planted and visible below the snout. TOP LEFT: compressed shoulder, near paw lifted and tucked back under the chest, paw bent at the wrist and narrowly separated from planted paw. TOP MIDDLE: forceful NEAR forepaw rakes diagonally forward and downward, chest following; large paw visible, wrist slightly flexed, about shin-height, only a short distance beyond the muzzle, clean arc with elbow still bent. TOP RIGHT: NEAR paw planted under center of chest with load, chest briefly dipped, far paw begins to lighten ready for reverse.
BOTTOM ROW is the FAR foreleg, NEAR forepaw firmly supporting. BOTTOM LEFT: load on planted near paw, far foreleg drawn up and visible under the muzzle, elbow partly occluded by chest, ready to rake. BOTTOM MIDDLE: FAR paw sweeps diagonally forward/down from behind the planted near foreleg and appears low in front of the wolf; enough separation to read both individual paws, body weighted, not a leap, bent knee and broad padded paw. BOTTOM RIGHT: FAR paw plants, weight low between both grounded front paws, all four feet grounded at end. Paint clean alpha, no scenery, no ground, no projected shadow, no particles, no swipe streaks or gameplay effects, no text, no numbering, no borders, no background or mat. Keep posed morphology consistent from first to last.
```

</details>

### 大幅双爪与全身承重

用 Codex 内置 ImageGen 以游戏内对应机位的站姿为参考，绘制[右下](claw-heavy-1-source.png)、[正侧](claw-heavy-2-source.png)和[右上](claw-heavy-3-source.png)各六张整身关键帧。近侧与远侧分别有高抬、出爪和落脚，三斜侧机位按后爪承重点注册，镜像时按近远侧换序。正、背向复用已验收的高抬爪画格，再接开爪和横扫。第一爪落脚交给第二拍起手，扑击落地接同一套动作。使用 `python prepare.py --claws-only` 重建八向图集。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| `claw-heavy-1-source.png` | 1536 × 1024 RGBA | `cb89c31c2ba4b85bde07a861aaf7f3c1138117ce863e1448336f4c24e717e450` |
| `claw-heavy-2-source.png` | 1536 × 1024 RGBA | `e0cd40deddf189f75c803c0c52e8c3fd0abb1ca9a81515d5582a75b37f2d7c3b` |
| `claw-heavy-3-source.png` | 1536 × 1024 RGBA | `03679882f90b1f6a53b1b01b5372e4cdd033abb641d3f97aff7a5104b2b12270` |
| `claw-combo.png` | 2048 × 1962 | `8abe7ea831da189c22c3dc2d50360259cda7110d0fb9b38a94edb1cd66d65c07` |

挥爪焰锋随真实扇面半径和波带厚度推进，贴图暖色脊线提亮，末端仅留短暂贴地余灰。通过 `python prepare.py --fire-atlas-only <hrag-flames.png 路径>` 重建。更新后火焰图集 SHA-256 为 `45e14c565cc13cf573ae05b3d0dd90c4c65b045154e1471c73982c312ecd7027`。

断轮磨坊 Cocos 网页测试档实录覆盖五招。朝右的独立连爪从首爪释放到收势为 0.440 秒，朝左的扑后连爪为 0.457 秒。两套各拍均命中，锁向后横滚实测躲开第一波并截断第二拍。实录播放与跳转通过，TypeScript 检查和 239 项自动测试全部通过。TapTap 真机待验收。

<details>
<summary>新双爪的生成提示词</summary>

正侧机位

```text
Use attached right-facing game silhouette as the exact character and fixed camera reference. Paint six hand-authored action poses for Hrag, a hulking silver-and-charcoal ember wolf in a painted action RPG. In every tile draw the same heavy fur, ear/muzzle, armor/scales on the shoulder, flame mane concentrated behind ears and tail root, bright ankle embers. The reference's head/legs proportions, black-silver palette and detail density are fixed. Output a transparent RGBA landscape image, perfectly equal 3 columns × 2 rows of 512 square tiles if possible, six complete right-facing side-profile wolves, each generously separated from borders and other tiles, common ground plane (do not paint it). This is a ferocious TWO-STROKE shoulder-powered combination with very large silhouettes and dramatic full-body action. Interpret it like a massive tiger or dire wolf trying to knock someone down, with a heavy shoulder-driven diagonal slash across the line of combat. Very distinct poses from frame to frame, broad reach; an arcing animal swipe with splayed curved canine claws and a swept neck, never a human punch. The snout traverses with the chest, hindquarters counter, long tail arcs away. Never add particles, impact streaks, backdrop, fog or shadow. Maintain persuasive weight and three support contacts during each swipe, one forelimb attacking per tile.
TOP LEFT: Right near/front leg cocked high and back beside the ruff, paw turned inward, elbow strongly flexed. Wolf is crouched and twisted toward the supporting far forepaw, hind knees loaded, neck tucked, intense focus. TOP CENTER: Right near foreleg sweeps explosively forward and DOWN across the front of the chest into space. Clear negative space between wide-open paw/claw tips and chest. The striking paw is visibly one full paw-length PAST the muzzle, held at mid-shin-to-chest height; show paw and every short curved claw silhouette from side. Full muscles and weight, body pitched forward out of crouch, head very LOW to expose the wide swing, opposite front leg angled as a loaded prop, both hind feet driving. TOP RIGHT: big forward catch, right paw lands WELL AHEAD of shoulder and absorbs weight, chest and head down because of the strike, other paw already light. This is the bridge into the reverse attack.
BOTTOM LEFT: From that planted near paw, the far forepaw is wound back beneath the neck. Lowered chest coils toward the supporting near paw, hips and tail flex the opposite way; strong silhouette different from top left. BOTTOM CENTER: Far forepaw arcs forward and across chest and lashes visibly into space one paw-length PAST the muzzle, claws splayed. The planted near forepaw is still loaded and readable below, front half lunging forward and low, rear legs stretched in force, tail counters. BOTTOM RIGHT: grounded long braced stance after the second wave, both front paws land in staggered positions, low head, heavy posture after swinging. Do not crop a head, tail, hind paw or attack paw. No text or guides. Genuine transparency.
```

斜侧机位共用提示词

```text
Paint six hand-authored action poses for the same original Hrag ember wolf shown in the attached painted game sprite. Use exact camera and wolf identity from reference. Embers only along the flame mane, tail root, ankle, and small lines on body. Preserve black-silver proportions, tapered distinct canine jaws, forward-leaning muscular back and thick paws, keep dark painted brushwork detail. Output six complete sprites with true RGBA transparency, landscape sheet of exactly THREE equal columns and TWO equal rows. Every wolf in its own 512px tile, make each wolf inset with substantial transparent margins; spread silhouettes may not touch tile edges. The six poses show a ferocious two-stroke combo with deliberate full-body force, not a little reaching movement. The visible attack paws have canine claws widely splayed, large profile and a clear gap against the snout; use a shoulder-driven diagonal rake with a dipped, pitched torso, head swinging along; rear paws grip and drive the body, tail counters. Three feet support the wolf during an airborne forepaw stroke. No floating, no footprints, ground, shadow, haze, particles, motion strokes, letters, or background. Use the exact same view and perspective of the original wolf in EVERY tile. TOP LEFT: the nearer/right front paw is lifted HIGH and back, curled inward at the ruff, body twisted and crouched on the remaining front foot. TOP CENTER: the nearer/right front paw and shoulders swing hard in a large downward cross-body motion, chest twisting and following the swipe. Large silhouette, striking paw stretches an entire paw length beyond the snout line and well outside the torso. TOP RIGHT: the right claw plants forward and catches the body's weight, head and shoulders dip, opposite side already loading and ready to take over. BOTTOM LEFT: from right front paw planted, the far/left front paw folds up beside the chest as the hips counter-rotate, leaving a clear negative space below. BOTTOM CENTER: the far/left front paw and chest whip in the opposite direction, far forepaw visibly clear and forward as chest follows, nearer front paw remains firmly planted under shoulder. BOTTOM RIGHT: all four grounded in a long staggered deep brace after the second claw. Do not draw human hands or duplicate any limbs. Important, an unmistakable broad arc of the entire animal and meaningful pose differences between panels, motion should look like a big boss powering through two slashes.
```

右下机位追加要求

```text
Camera for every tile: quarter-angle from in front of his right flank, facing DOWN-RIGHT toward bottom-right, with shoulders and the wolf's muzzle visible and his tail receding into upper left. The face still looks down-right in all frames.
```

右上机位追加要求

```text
Camera for every tile: quarter-angle from behind his right flank, facing UP-RIGHT toward the upper right, back and right side in clear view, tail nearer and down-left, only a thin side of the muzzle and no face turning back at the camera. Both airborne front paws must be visible beyond silhouette to the upper right on their impact frames.
```

</details>

### 连爪的弧线与后随

沿用既有整身关键画格，在注册后的机位坐标里为收爪和接触画格标出爪腕位置。用单张接触画格的局部形变生成连续出爪，前肩、爪腕和尾尖分别推进。正向和背向用原外展画格撑开轮廓。第一爪落地时把头尾和肩背的余势传进第一只前爪，再从同一承重帧反向带第二爪。角色的收势继续沿用原战斗时钟，已释放火锋沿独立波前继续推进。

用 `python prepare.py --claws-only` 重建八向图集。图集 2048 × 1962，SHA-256 为 `91ec5923251669f7cd38c1db70c18e9382c619ba305a9b1f247a45b7e1fc5053`。

Cocos 网页在断轮磨坊录得独立连爪 0.453 秒、扑后连爪 0.467 秒，均从首爪释放计至收势。录到横向翻滚断招、角色收势后的火锋和 8 米处实扣。录像覆盖五招并通过播放与跳转检查。TypeScript 与 240 项测试全部通过。TapTap 真机待验收。

## 狼式扑击

Codex 内置 Images 2.6 以当前银白站姿为参考制作 `pounce-drive-source.png`、`pounce-flight-source.png` 和 `pounce-land-source.png`。提示词固定角色五向轮廓、狼吻、肩鳞及火鬃，分别要求后腿蹬地、前腿错开与后腿收腹、前爪先承重。打包统一银白色阶和各方向的世界锚点。压肩撕扑和熄炬猎路使用这三张主动阶段的关键帧，落地帧接到咬击、下一扑和收势。

Cocos 网页测试档的连续 30 秒实录核对了远距扑击和熄炬猎路两扑的三个主动关键帧，离地高度约 0.20 米，进入前爪承重帧时已回到地面。远距扑击接咬两段均实际命中。43 项相关规则测试通过，TapTap 真机待验证。

脚姿修订沿用原落地姿势。Codex 内置 Images 2.6 以旧蹬地和腾空帧为参考，输出 `pounce-drive-open-source.png` 和 `pounce-flight-open-source.png`。提示词将腕、踝和脚尖沿腿部对齐，让前后腿分别错开伸展。打包校准五向锚点，清理腾空与落地的浅色边，缩短完全伸展的保持时间。短距离扑击的抬升按实际锁定距离缩放，短暂停步后承接原来的步序。

新版在 Cocos 网页核对四个斜向、走停续步和走路到攻击的朝向切换。30 秒实录中远扑的最大抬升约 0.17 米，短扑约 0.04 米，两者在前爪承重帧回到地面。双扑两段均播放完整主动帧。TapTap 真机待验证。

后腿修订从 `pounce-drive-source.png` 和 `pounce-flight-source.png` 恢复后腿的蹬地与回收。打包将上一版后腿按原锚点合成到新版前腿帧，在后胯接缝局部羽化。五个原画朝向和三个镜像沿用同一做法。Cocos 网页实录核对了远扑接咬和熄炬猎路的两扑，19 项 Boss 规则测试通过。

## 行走

以 `idle-source.png` 为参考，用 Codex 内置 Images 2.6 生成两组交替接地与支撑姿势。四张 `walk-*-source.png` 的提示词要求锁定头、躯干、火鬃、镜头和比例，仅调整步姿。`contact-a` 左前爪先落地，`pass-a` 由该侧支撑、另一侧收爪，`contact-b` 交换落地侧，`pass-b` 完成反侧支撑。侧视的 `contact-b` 单独校正了近侧带火的前爪位置。脚本按原触地中心注册姿势，输出 976 × 1952 RGBA 的 `walk.png`。Cocos 按每 1.54 米一个周期取帧，绕路时取实际行进方向并限速转向。

Cocos 3.8.8 网页测试档在断轮磨坊验证了四张步姿的循环播放、移动中的四个朝向，以及停步后的待机和咬击衔接。类型检查与 18 项 Boss 规则测试通过。TapTap 真机待验证。

斜向修订使用 `walk-diagonal-source.png`。Codex 内置 Images 2.6 以四个原步姿为参考，分别重画朝向右下的首次触地与反侧收爪，以及朝向右上的反侧触地与支撑。打包只合成腿部，沿用原画的头、火鬃、尾巴和触地中心。左侧斜向在同一套步序上镜像。步态跨越八向贴图交界时保留小幅转向余量，锁定攻击仍按招式方向取帧。

走路修订由原四张整身关键姿势插值，补足每个朝向的十二帧。正常走路沿用 1.54 米的整步周期，按真实位移取画格。运行图集压入同一张贴图，每帧保存自身矩形及足底参考点。右爪起手复用对侧前爪的踏地姿势，向前约 0.54 米后落脚，再扬起右爪。更新走路与连爪图集可执行 `--footwork-only`。

Cocos 网页测试构建在断轮磨坊核对追击、斜向、收招跟进和归位的步态，右爪扬到最高点时本体已结束前移。连续 30 秒战斗覆盖五招，左右连爪分别命中，侧移可以躲避。3D 普通与减弱动效模式均核对到四足关节随位移踩步。TapTap 真机待验证。

斜向修订在 Cocos 网页测试档核对了四个斜向的完整步态。30 秒连续录制在测试场景安排三阶段血线，由战斗逻辑执行五招，并按同一施放 ID 核对了三次完整三连咬与两次完整双段扑击。MP4 在浏览器通过多点跳播检查。TapTap 真机待验证。

| 招式 | 画面位置 |
| --- | --- |
| 铁颚夹咬 | 火星贴着实际锁向的嘴前，后续连咬按各自释放点出现 |
| 踏烬横扫 | 先抬双前爪再压肩砸地，火锋沿锁定扇面由近到远推进，短暂留下焦灰和余烬。[设计稿](../ashes-sweep-concept-v1/design.json) |
| 压肩撕扑 | 起扑压低肩胸，火痕沿实际跳扑路径出现。落地时若目标仍在近身前侧就接咬，延续落爪压低姿势后张嘴，命中表现贴着嘴前 |
| 追烬火球 | 从压肩过渡到张口帧。圆钝头部和渐细火尾画在一张连续的[彗星贴图](../fireball-comet/sources.json)上，拖尾沿实际弹道弯曲 |
| 熄炬猎路 | 两段起扑分别使用各段的方向、路径和落点，前爪亮点交错 |

附身火焰画在各方向的角色帧里。地面火痕随攻击的释放、实际移动和落地出现。

八向站立、步态与攻击帧使用同一套冷银白明暗阶。打包根据每帧毛发区域的亮度校准中间调和银白高光，沿用原画暗纹、轮廓、透明通道和橙红火焰。局部暖色掩膜让毛发过渡到火光时逐渐恢复原色。

Cocos 网页测试档对弓手释放追烬火球后，在约 8.3 米处起手压肩撕扑。扑到锁定点前约 1.08 米并接咬，两段均实际命中，落爪余火与嘴前火星随各自接触出现。规则测试覆盖三阶段、锁向后横移和路径碰撞。TapTap 真机待验证。

站姿图源在肩火和尾火外残留米灰色半透明光晕。打包时按饱和火舌和深色毛发划定局部蒙版，清除外围灰白残底并保留橙红火舌过渡。

首版在 Cocos 断轮磨坊的网页测试档验收了八个朝向和近侧脚爪。踏烬横扫接入后，30 秒实录覆盖了三个阶段和五招，检查了双爪抬起、触地起火、贴地推进及余烬消退。规则检查覆盖方向锁定、扇面外绕避、外缘单次命中和收招，17 项 Boss 规则测试通过。TapTap 真机待验证。

追烬火球在断轮磨坊的网页测试档核对了嘴前发射、横移追踪和护盾吸收。规则检查也覆盖飞行中遇墙销毁。执行 `python ../fireball-comet/prepare.py` 可重建火球贴图。

[踏烬横扫的素材来源与提示词](ashes-sweep-sources.json)


## Images 2.6 提示词

### idle

```text
Generate an in-game 2D directional sprite sheet for the EXACT single-headed hellhound character in the attached artist-approved concept. Use the existing character as the design authority. Preserve the thick prominent upper shoulders, narrow waist, high strong joints and broad dark toes, very dense long brushed silver-charcoal hair, ash stone shoulder plates, upright narrow ears and warm amber eyes. Match the wolf's unmistakable mouth: a sturdy blunt dark nose pad, deep tapered WOLF muzzle with a lower lip and a clearly separated short curved jaw, the shallow notch behind the jaw at the throat, no rat snout or sharp needle-point tip. Carry the characteristic bright red-orange shoulder crest fire and smaller rearward tail-root flames on the body; use separated smaller orange tufts on the flank and ankle, clear fur between them. No ground fire ring, floor, shadows, props, smoke column, text, labels, cell boxes, or marks. Use true transparent RGBA background. Paint in the original realistic dark medieval fantasy style, no cartoon or outlines. Draw a 3 column by 2 row contact sheet, with fully separated sprites wholly inside their own equal rectangular cell and at least 10% transparent margins, no size drift, no overlapping. Order is strictly: top-left faces SCREEN DOWN (head toward viewer, tail behind); top-center faces SCREEN DOWN-RIGHT (nose points toward bottom right, near side and front visible); top-right faces SCREEN RIGHT (profile, nose right); bottom-left faces SCREEN UP-RIGHT (rump and near side visible, nose points away to top right); bottom-center faces SCREEN UP (camera sees rump, no face, nose away); bottom-right must be totally blank transparent. Oblique isometric action RPG fixed camera 30 degrees above the ground, orthographic, same camera all five; 90 degree bearing changes rotated wolf, never rotating the camera pitch. Every paw, both ears, entire thick tail brush and all flames fit cleanly in each cell. The five wolves are all the same identical grounded alert standing posture from our concept with jaws closed and weight spread between four paws. Keep the feet fully planted, forelegs slightly staggered in side views. These are the stable directional idle source frames.
```

### bite

```text
Generate an in-game 2D directional sprite sheet for the EXACT single-headed hellhound character in the attached artist-approved concept. Use the existing character as the design authority. Preserve the thick prominent upper shoulders, narrow waist, high strong joints and broad dark toes, very dense long brushed silver-charcoal hair, ash stone shoulder plates, upright narrow ears and warm amber eyes. Match the wolf's unmistakable mouth: a sturdy blunt dark nose pad, deep tapered WOLF muzzle with a lower lip and a clearly separated short curved jaw, the shallow notch behind the jaw at the throat, no rat snout or sharp needle-point tip. Carry the characteristic bright red-orange shoulder crest fire and smaller rearward tail-root flames on the body; use separated smaller orange tufts on the flank and ankle, clear fur between them. No ground fire ring, floor, shadows, props, smoke column, text, labels, cell boxes, or marks. Use true transparent RGBA background. Paint in the original realistic dark medieval fantasy style, no cartoon or outlines. Draw a 3 column by 2 row contact sheet, with fully separated sprites wholly inside their own equal rectangular cell and at least 10% transparent margins, no size drift, no overlapping. Order is strictly: top-left faces SCREEN DOWN (head toward viewer, tail behind); top-center faces SCREEN DOWN-RIGHT (nose points toward bottom right, near side and front visible); top-right faces SCREEN RIGHT (profile, nose right); bottom-left faces SCREEN UP-RIGHT (rump and near side visible, nose points away to top right); bottom-center faces SCREEN UP (camera sees rump, no face, nose away); bottom-right must be totally blank transparent. Oblique isometric action RPG fixed camera 30 degrees above the ground, orthographic, same camera all five; 90 degree bearing changes rotated wolf, never rotating the camera pitch. Every paw, both ears, entire thick tail brush and all flames fit cleanly in each cell. The five wolves are all the same identical close bite CONTACT posture: jaws visibly open around the target line with the SHORT rounded lower jaw articulated at the mouth corner and neck fur behind it, head and leading shoulder thrust moderately forward, near front claws digging into ground, hind paws anchored. No jump or leaping. The neck silhouettes and nose pad follow the attached draft. This is a very small body step from its normal stance, at the same world scale. Avoid an exaggerated screaming mouth.
```

### pounce（早期单帧）

```text
Generate an in-game 2D directional sprite sheet for the EXACT single-headed hellhound character in the attached artist-approved concept. Use the existing character as the design authority. Preserve the thick prominent upper shoulders, narrow waist, high strong joints and broad dark toes, very dense long brushed silver-charcoal hair, ash stone shoulder plates, upright narrow ears and warm amber eyes. Match the wolf's unmistakable mouth: a sturdy blunt dark nose pad, deep tapered WOLF muzzle with a lower lip and a clearly separated short curved jaw, the shallow notch behind the jaw at the throat, no rat snout or sharp needle-point tip. Carry the characteristic bright red-orange shoulder crest fire and smaller rearward tail-root flames on the body; use separated smaller orange tufts on the flank and ankle, clear fur between them. No ground fire ring, floor, shadows, props, smoke column, text, labels, cell boxes, or marks. Use true transparent RGBA background. Paint in the original realistic dark medieval fantasy style, no cartoon or outlines. Draw a 3 column by 2 row contact sheet, with fully separated sprites wholly inside their own equal rectangular cell and at least 10% transparent margins, no size drift, no overlapping. Order is strictly: top-left faces SCREEN DOWN (head toward viewer, tail behind); top-center faces SCREEN DOWN-RIGHT (nose points toward bottom right, near side and front visible); top-right faces SCREEN RIGHT (profile, nose right); bottom-left faces SCREEN UP-RIGHT (rump and near side visible, nose points away to top right); bottom-center faces SCREEN UP (camera sees rump, no face, nose away); bottom-right must be totally blank transparent. Oblique isometric action RPG fixed camera 30 degrees above the ground, orthographic, same camera all five; 90 degree bearing changes rotated wolf, never rotating the camera pitch. Every paw, both ears, entire thick tail brush and all flames fit cleanly in each cell. The five wolves are all the same identical airborne lunge CONTACT posture: full body stretch forward, both front claws reach along its facing, rear legs take off just behind the body, tail extends rear and upwards gently; head points in the direction of lunge, sturdy blunt muzzle and parted bite with short curved lower jaw. Distinct low forward attack silhouette, not a high vertical jump. Ears, feet and tail all visible and at the same scale as the standing character.
```

### brace

```text
Make a transparent RGBA game sprite sheet of the exact original single-headed silver-charcoal hellhound in the artist concept. Preserve the deep smoky lupine muzzle with rounded dark nose pad and short separated lower jaw, vivid amber eyes, high standing ears, thick black and silver brushed fur, scorched shoulder plates and fiery orange shoulder crest, with separated fire tufts on the flank, rear and ankles. Put the same wolf in ONE uniform cautious walking and anticipation pose in five directions, lowered shoulders and one forepaw a half step out, other paws support it, consistent proportions for all. The game camera is isometric at 30 degrees above the ground across every sprite. Compose in exact equal three columns by two rows. Top row left to right: facing SCREEN DOWN toward viewer, SOUTH-EAST toward bottom right, EAST horizontally to the right. Bottom row left to right: NORTH-EAST away towards top right, NORTH directly away (rump and tail face viewer), sixth cell blank transparent. Complete head, paws, flame crest and tail brush fit wholly within each own cell with clear gutters. No ground ring, shadow, background, dividers, text, labels or UI. Match the attached design's photoreal dark heroic fantasy treatment and tooth and jaw proportions, do not redesign.
```

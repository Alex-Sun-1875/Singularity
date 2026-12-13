# 裂隘铁侯·莫德兰，八向动作修订

2026-12-14。沿用第一章 S10 的 BOSS_R1、灰紫甲、旧铜收边和深紫披风。基准为[双持整身稿](../pose-studies/left-sweep-matched-metal-upright-double-axe.png)、[备战姿势](../runtime/approved-costume/base.png)和[飞行双斧](../runtime/approved-costume/axes-strip.png)。右手双月牙，左手单月牙。每张角色帧都是完整人物，飞斧仅在脱手后独立绘制。

## 制作与取舍

- 内置 OpenAI image_gen 共生成六张候选图。第一张冲锋姿势的握柄过短，未采用。重绘后的冲锋、举斧、裂甲各取八个朝向，共 24 张新整身画面。其余从上一版整身原画选取。没有按左右镜像替代持斧手。
- 逐张核对单双刃。举斧的右后、左前和冲锋的左侧、左前方向改用 left-turns.png 的对应整身画面。实战发现旧侧视并脚举斧在宽步冲锋后会拉长靴子，改用 side-stride.png 的两张宽步侧视，并限制两脚间的网格伸缩。角色上身不再随整片网格拉扯。
- 将同一面向的甲胄中间色向备战色板收敛，抬脚和落脚按双靴重新标定。空手、单持和双持分别保留，投出后读取真实飞行状态。飞斧显示长度按角色图上的约 52 像素及透明留边折算。重斩在前伸画面释放，重新标定八向各两处刃口。
- 轻斩沿两肩交替起落。重斩低身踏入再双斧上举。肩撞停步保留弓步，续斩沿用该帧。第一把斧提前回手时由屈膝换肩进入第二掷。裂甲由拉开胸扣过渡到张臂挺胸。五招的伤害、释放时刻、追踪、射程、判定与阶段轮换保持原配置。
- 不再重复存储跨越收招起点的相同姿势。第三斩沿用首斩并跳过站姿，肩撞后重斩从冲锋停点接入。去掉四段混用站立和跑步的开甲步态，移动按持斧状态复用常规步态。开甲站姿及裂甲动作单独保留。

| 统计口径 | 原版 | 当前 |
| --- | ---: | ---: |
| 招式 | 5 | 5 |
| 动作片段 | 43 | 36 |
| 各片段帧位之和，不乘朝向 | 158 | 97 |
| 八向逻辑画面 | 328 | 312 |
| 两页实际图块 | 323 | 308 |
| 两页主纹理像素，未计材质与 mip | 6,753,920 | 6,433,824 |

## 复现

在仓库根目录执行 `python source-art/chapters/chapter-01/bosses/grey-captain/mordran-reforge-v2/field-v3/prepare.py`。依赖现有 Pillow、NumPy、SciPy，复用上版整身切图、项目统一法线和图集打包工具。两页保持原 UUID 和 ASTC 4×4 预设。独立执行图集打包工具也从此版整身图重新生成逻辑页。

## 验收记录

- **美术检查**　在备战、冲锋、重劈、裂甲和投掷图间核对两手、角盔、披风、甲片、双靴和刃口锚点。八个方向中，轻斩双拍、重斩双拍、冲锋、裂甲和左右投掷主片段的相邻帧双靴中点横向最大差从 72 像素降低到 1 像素。这一数字衡量贴图对齐，游戏内位置仍由实际走位及攻击位移决定。没有相邻重复帧引用。用户尚未确认新版。
- **Cocos Web test**　已通过构建、类型检查和 262 项现有测试。旧版临时录像和对照页已清理，当前验收记录见[长柄双斧](../field-v4/README.md)。测试弓手提高生命，通过预设走位和血线覆盖三阶段，镜头横向跟随双方中点，连段、出手判定及命中由实战驱动。新版 `mordran.mp4` 连续 37 秒，实测可解码、跳转和逐帧对照。0.82 秒开始绞击，3.82 秒断门双斩，6.57 秒肩撞，9.22 和 9.72 秒双投，14.69 秒冲锋接 15.50 和 15.97 秒双斩，23.37 秒裂甲，25.87 至 26.84 秒近身三连。
- **默认机位**　另在浏览器 844×390 和 932×430 逻辑视口复查正面轻斩、侧向高举，游戏画布分别为 1688×780、1864×860。举斧和头部在抽查帧中未被顶栏与血条覆盖。
- **TapTap 真机**　待验证。

## 云端图像生成提示词

### roar.png

```
Draw one production-ready hand-painted 2D fantasy game character sprite sheet. Repaint the FULL figure for each cel. Image 1 is the definitive eight-direction model sheet, Image 2 the same veteran's face, helmet, armor proportions, cape and stance, Image 3 the asymmetric axe silhouettes. Exact same man, compact dark silver-purple armor, fine bronze edging, inward curled bronze horns, grey beard, dark grape cape, shins, boots and scale as Image 1. Change the pose across the entire sheet to ONE single dramatic power-up pose: the armored man stamps both feet shoulder and a half widths apart, knees flexed, chest lifted and thrown forward, chin lifted slightly, both elbows bent, BOTH ARMS SPREAD WIDE outside the silhouette, brandishing a short upright axe in each fist at shoulder height in a wide V. Heavy cape pulled back. One sliver of dark crimson at the breast clasp. Retain exactly the same pose seen from 8 different views. His anatomical RIGHT hand (viewer left when facing us) always has ONE symmetrical double crescent axe, his anatomical LEFT (viewer right when facing us) always has ONE single crescent axe. Both short straight handles, axe and handle combined less than a third of the man's height. No other objects. The same image 1 camera perspective with an exact 4 columns by 2 rows layout, even centers 12.5,37.5,62.5,87.5 percent, same margins, equal size cells, NO cropping, gutters between every horn, cape, blade, foot, no shared pixels. First row: FRONT, FRONT THREE-QUARTER facing right, TRUE RIGHT PROFILE looking toward right edge, THREE-QUARTER BACK facing right. Second row: FULL BACK, THREE-QUARTER BACK facing left, TRUE LEFT PROFILE looking left, THREE-QUARTER FRONT facing left. Rear views show full purple cape covering entire back. Crisp fine hand-painted retro RPG sprite edges and detailed metal shading as reference. Wide landscape 2:1. Transparent background, no ground, no shadow, no light halo, no visual effects, no particles, no gridlines no text or labels.
```

### 冲锋初稿（弃用）

```
For this fantasy 2D RPG, redraw the ENTIRE eight-view sprite sheet in Image 1 in a different combat pose. The eight characters are one and the same gray-bearded horn-helmet warrior rotated in place by 45 degrees each time. Image 2 is his definitive design and texture. Image 3 shows his two DIFFERENT short axes. Exact same body mass and proportions, medium dark bronze edged purple plate, curled-in horns and unadorned dark violet cape, matte steel glints, sturdy grey beard, same crisp hand-pixel-painted retro sprites.
REQUIRED ACTION for all eight views: the braced POWER STANCE at the end of a shoulder dash. Low strong athletic wide stance, deep forward lunge with lead boot planted solidly ahead, torso and horned head leaning forward over it, eyes fixed ahead at the player, other bent leg extended behind. Both arms swept back and OUT to the sides at waist level, one short axe in each fist held LOW outside each knee with straight handle, compact axe heads near hip height clear of the body, both visible in front view. Heavy purple cape billowing BEHIND him. Make a sharp dynamic silhouette moving FORWARD, hips low. No jumping, no kneeling, no crossed axes. His RIGHT hand (screen left in front view) always holds the small DOUBLE symmetrical crescent axe, his LEFT (screen right in front view) always holds the SINGLE crescent axe. Each is one third of figure height. Retain both different axe shapes and material, unchanged human face and armor. In profile views let the body occlude the far arm as necessary.
Wide landscape transparent PNG. EXACTLY 4 equal columns by 2 equal rows, 8 isolated whole characters, same order and orientation as Image 1. Upper row left to right: facing straight down toward us, 3/4 front right, RIGHT PROFILE charging right, back 3/4 right. Bottom row: BACK at viewer, back 3/4 left, LEFT PROFILE charging left, 3/4 front left. Cape covers the whole back in back views. Match image 1's camera. Leave a clear gutter between all figures. No ground contact shadow, no grid, no labels, no effects, no text, no outlines around cells; NO clipping.
```

### drive.png

```
Correct and redraw all eight whole game character sprites. The first reference sprite sheet is the target. KEEP THIS SHEET'S EXACT LUNGING AND LEANING POSE AND DIRECTION in each cell, same boots, same purple armor, face, horned helmet and cape. FIX the weapons throughout. They are much too short. Look at the exact two silhouettes and proportions from the second reference. The third reference is the armored man's normal standing sprite sheet with correct weapons for each facing. His RIGHT fist holds the DOUBLE crescent and his LEFT holds the SINGLE crescent. Both axes should have the SAME REGULAR LENGTH slim straight dark handle with brass bands, held close to pommel. There must be an obvious long segment of shaft showing between blade and hand, about the length of one forearm or 3 times the width of his closed fist. Change both axes to point diagonally DOWN and OUTWARD, extending the full exposed shaft and showing broad metal crescent heads below the fists and outside the knees, well above the floor. Same sharp steel with purple center and narrow silver edge on every blade, preserve the fine small scale and exact silhouette. No thick blocky shapes, no mauls, no short grips or stubby shapes. Use the IDENTICAL semi-realistic hand-painted pixel art style and dimensions from first image. All 8 directions of this ONE pose; two rows, four even columns, 2:1 wide TRANSPARENT canvas, no shadows. In front view double axe on the viewer's left, single on viewer's right. In back view single axe on viewer's left and double on viewer's right. Never mirror the hands. In right-facing profile foremost hand holds double crescent, left-facing profile foremost hand holds single crescent. Leave ample negative space between figures for both axes, all parts of all silhouettes visible without cropping, no words, sheets, guides, effects, no floating pieces or speckles.
```

### overhead.png

```
Make one useful production sprite sheet for a 2D hand-painted RPG, a full-body redraw in precisely the small-scale style of the first picture. These are eight rotations of the same ONE new animation pose. Man, gear, camera and rotation order identical to the first reference. Image 2 is the model, Image 3 depicts each axe exactly. The new motion pose is the windup of his signature HEAVY double cleave. Show him in a planted stance with knees bent, boots wide, BOTH short axes held HIGH above and outside his helmet, pointing straight skyward to form two distinct axe silhouettes, elbows bent out, face looking forward sternly with chin tucked, head braced between raised forearms, shoulders coiled, back leaned a fraction back. Fists at horn height. Both axe heads must clearly extend ABOVE the horns of his helmet, held OUTSIDE the horns with plenty of negative space, widely separated. Purple cloak flowing, no sashes. The right arm (viewer left in front view) always holds ONE double-bladed symmetrical small crescent axe and the left (viewer right in front view) ONE single-bladed small crescent axe. Unchanged proportions, each axe is only 1/3 of his height; visible straight shaft extends one forearm length from hand to head. Rear view shows broad dark purple cape, both axes visibly raised. Same armor details, bronze edging, grey beard and violet steel armor as references. No metal color changes. No other objects, text, grid, cast shadows, lighting effects, pedestal, or dividers. NO clipping. Give all poses room and adequate margins. Exactly eight distinct evenly spaced isolated figures in a 4-column 2-row transparent landscape PNG sprite sheet. First row: facing camera, facing three-quarter FRONT RIGHT, facing true RIGHT profile, facing three-quarter BACK RIGHT. Second row: pure back, facing three-quarter BACK LEFT, facing true LEFT profile, facing three-quarter FRONT LEFT. These should be the identical heavy overhead pose, turned in steps of 45 degrees around the vertical axis like the first photo.
```

### left-turns.png

```
Correct this game sprite artwork, generating a 3 by 2 grid of six painted complete figures on a transparent canvas. Both first and second references have a specific error: THE TWO AXES ARE IN THE WRONG HANDS. Please redraw ALL of them WITH THE TWO AXES SWAPPED. Preserve original texture and layout of first reference as upper row. Third image shows exactly our two different axe silhouettes.
UPPER ROW of three complete full-body sprites from first reference. CORRECT the heads as follows: upper left (back facing right) put the SINGLE crescent axe on screen LEFT and put the SYMMETRIC DOUBLE crescent on screen RIGHT; upper middle (profile facing left) and upper right (front facing left) put a symmetric DOUBLE crescent axe on screen LEFT and a SINGLE crescent axe on screen RIGHT. Preserve these three lifted poses with both axes high over his head, knees wide planted.
LOWER ROW: all lunging LEFT with axes down, based on second reference but swap both axes. Paint each complete figure, fully in the frame. From left to right: true left profile, front 3/4 left view and one more 3/4 front left variation. Each figure holds a DOUBLE headed crescent toward the screen LEFT in the far hand and a SINGLE crescent on the screen RIGHT in near hand by the back boot. Match exact head size and shaft length of second reference.
Keep the same original armor, palette, hands, axe handles, textures, boots and helmet. Keep exactly this painterly realistic fantasy game sprite look. All six figures isolated, full boots visible. Regular cells in THREE columns, TWO rows evenly spaced, room on every side, no overlaps. No text, no shadow, no grid, no motion trails.
```

### side-stride.png

```
Edit the two fantasy RPG sprite images in the first reference, one facing right then one facing left. REPAINT BOTH FULL FIGURES in the same overhead pose and identical costumes and axe shapes, but both must have a dramatically WIDER walking lunge with a planted forward boot and a trailing boot, to maintain continuity through his stride. Keep both axes held vertically OVER his head in both views, fists at helmet horn level, shaft length about one forearm. STRICTLY preserve the asymmetry of the original image, the DOUBLE headed symmetrical crescent axe is on screen LEFT in BOTH images and the SINGLE crescent axe on screen RIGHT in BOTH images. The second reference only shows the individual axes. One of each held by each character.
TWO isolated sprites side-by-side, facing each other in strict profile, both same size. Left side: looking right, lunging toward the right with rightmost boot way out in front, back leg angled out behind, cloak flowing behind him to screen left. Right side: looking left lunging toward the left with leftmost boot far forward, trailing leg extended behind, cloak blowing to screen right. Boots are worn and metallic. Both knees bent, feet far apart with about THREE boot lengths of negative space BETWEEN the feet, both soles resting flat on same horizontal ground plane, NOT jumping, both feet distinctly visible and separated. Chest raised. Keep face horned helmet distinctive beard, original sturdy adult anatomy, compact plum-colored plate, deep violet cape, old bronze edging. Crisp tiny hand-painted game art style, the same color scheme. Isolated on fully TRANSPARENT background, no extra elements, no ground, no shadows. No vignette. No writing. No cropped boots or axes, open space between characters. Wide landscape transparent image.
```

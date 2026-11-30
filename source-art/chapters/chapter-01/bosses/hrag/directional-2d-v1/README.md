# 赫拉格 · 2D 八向动作

以 [v5 确认稿](../skin-concept-v5/skin-design.png)为角色依据，保留宽鼻垫、短下颌、蓬松银黑鬃毛、肩部焦岩和分开的橙红火簇。五个原画朝向补三组镜像。断轮磨坊的二维角色入口使用 [运行图集](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/appearance/whole-body.png)。

在本目录执行 `python prepare.py`。脚本清理图层边缘，按触地中心校准站立、蓄势、咬击、踏烬抬爪、踏烬触地及三组扑击姿势，输出 1952 × 1952 RGBA 图集和方向动作清单。64 帧共用一张运行纹理。贴图用透明轮廓计算每帧所需的镜头深度，避免地面裁掉近侧爪尖。火锋与焦灰占用赫拉格火焰图集的右下槽位。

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

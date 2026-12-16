# 宝箱与 D20 界面设计稿

2026-11-19 · 用户确认定稿，已接入 Cocos test 预览。

[D20 动效](d20-motion.gif) · [交互预览](treasure-ui.html) · [四画面总览](treasure-board.jpg)

## 银骰材质定稿

2026-12-17 · [银骰设计记录](silver-d20-study-v1/README.md) · [早期设计特写](silver-d20-study-v1/silver-16.png) · [亮银定稿 · Web 横屏实测](silver-d20-study-v1/in-game.png)。游戏和 Web 数据调试使用亮银，细棱边配深色数字，保留斜向高光，柔化侧面阴影。

## 开箱流程

线索指向藏点，集齐后揭示封印宝箱。走近调查，可以看到箱级、按骰面划分的装备品质，以及随箱附送的物品。点「掷骰开箱」直接投一颗 D20。骰子落定后，面朝玩家的数字就是点数。点「查看战利品」进入回执。

每个宝箱开箱时投一次 D20，所有点数都能打开箱子并产生装备。箱级限定品质区间，骰面决定品质，具体物品仍在对应品质池中抽取。附赠的宝石、金币与材料按箱级配置。第一次投掷即写入骰面和奖励归属，重开界面时查看同一收获。

| 箱级 | 骰面档位 |
| --- | --- |
| Ⅰ 青铜宝箱 | 1–12 普通，13–20 精良 |
| Ⅱ 白银宝箱 | 1–6 普通，7–16 精良，17–20 稀有 |
| Ⅲ 黄金宝箱 | 1–15 稀有，16–20 史诗 |
| Ⅳ 龙纹宝箱 | 1–16 史诗，17–20 传奇 |
| Ⅴ 神铸宝箱 | 1–19 传奇，20 神器 |

神铸箱保底传奇，神器概率为 1/20。Ⅰ、Ⅱ阶的普通装备档位使用现有普通品阶目录。超出叠加上限的装备按既有折算，无法入袋的材料可从原箱补领。交互设计稿以神铸箱为样例，20 点显示「王庭的逐星」，1 或 12 点显示「逐月之弦」。游戏运行时显示实际奖励。

## 视觉与布局

- 档位始终同时显示罗马数字和箱名。箱体用青铜、银白、亮金、龙纹深铜、黑铁琥珀逐级识别，本稿绘制神铸箱的开合两态。
- 宝箱与结算页共用左侧展台，右栏分别给出品质区间与实际收获。结算优先展示装备，再展示宝石和材料；库存已满时，接入应按真实状态标出留在箱内或进入待领的物资。
- 掷骰与落定使用深墨色蒙层，骰子周围约 70% 不透明度，边缘约 86%。D20 按用户参照图中的亮黄金面、深琥珀暗面和奶金刻字配色。圆角半径约占骰体外接球半径的 7%。落定时恢复用户圈选的正视比例，上下轮廓对称，尖端、数字和「查看战利品」沿同一中轴对齐。光影平衡上下与左右切面。 [《博德之门 3》金骰实拍](https://bg3.wiki/wiki/File:Shining_Honour_die_design.webp)
- 动画时长约 1.12 秒。骰子由侧边缓起，约 0.3 秒时翻滚最快。触地后以更短的两次回弹逐渐减速，在中央停稳。移动和旋转的速度从零起步并收至零，画面中骰体比例稳定。前后各次投掷交替从左右侧入场。 [Larian 官方演示](https://forums.larian.com/ubbthreads.php?Number=779663&ubb=showflat)
- 基准为 844×390 逻辑像素。宝箱及回执面板为 688×342，骰子在 20 点落姿约为 130×149。掷骰显示范围以场景安全区为界，单独按钮目标至少 48×48，目标间距至少 8。Cocos 接入按有效安全区摆放，Android 横屏和 TapTap 真机属于运行验收。

浏览器预览已验证 844×390、932×430、667×375 和 568×320 的布局和触控尺寸。检查了金属三维渲染、半透明蒙层、20 个落姿、寻宝入口到战利品的触摸流程和减少动态效果设置。1、12、20 点样例用于点数和奖品对照。

## Cocos 运行接入

宝箱、骰盘与回执从会话记录读取档位、点数和已结算物品。单次开箱由旅程种子及宝箱身份决定，回执可反复查看。

龙纹和神铸两条寻宝线从风声开始。靠近断岳山驿旧工具台或断镐石场检修刻线会发现对应风声。押运簿支线中先把完整副本交给矿工会得到山驿的消息。在断链矿廊核对旧哨卫守护的支架刻痕会得到石场的消息。触发后，地图／任务中的「寻宝」先记录风声和调查方向。读到实物证据才逐步定位下一处，三条线索齐全时显露宝箱。最新存档的高阶寻宝进度若与当前规则冲突，从主菜单重新开始旅程。

定稿骰子的网格、编号纹理和着色器适配为 Cocos 的 `treasure-art` 资源包。原生相机将同一枚二十面骰渲染为界面图像，落定后停止刷新离屏相机。各阶宝箱共用开合插画，以箱名、阶数和材质色区分。运行端调用项目的安全区、输入和存档服务。

Cocos 运行版从掷出到显示结果入口约 2.5 秒，包含停稳后的短暂停顿。骰子由侧边快速起掷，横移与旋转持续减速，经过两次逐步收小的回弹后停在中央，骰体尺寸保持稳定。

装备强化与宝石合成复用同一套 D20 蒙层、投掷和落姿，确认时扣除该次材料并记录骰面与结果。强化升一阶，1 点对应词条最低值，20 点对应最高值。宝石合成将三颗的晶质合成高一阶的晶质，1–15 点得到一颗，16–19 点得到一颗另加一份同阶晶质，20 点得到两颗。

test 网页预览以 844×390、932×430 和 568×320 的横屏视口验证场景交互、掷骰和战利品按钮。受控存档在石桥镇掷出 9 点，刷新后回执沿用原点数和奖励。沿三条线索开启神铸宝箱时验证了 20 点、神器和两枚宝石的实际结算。高阶寻宝另在 844×390 下核对触发前的场景与任务、路过提示、阅读实物证据和刷新恢复。TapTap 真机验收待完成。

## 素材来源

- `godforged-study.png` 由 OpenAI 云端 ImageGen 生成，为闭合与开启两态原图。已检查箱体轮廓、铰链两态和缩到界面内的辨识度。用 Pillow 依据透明通道裁切，设计预览使用 WebP，Cocos test 使用 PNG。
- `assets/winches.webp` 和 `assets/discovery.webp` 由项目当前 test 网页预览在绞盘井（U1-09）采集，保留现有 HUD 作为画面尺度对照。场景截图经过统一缩放，原有箱体和场景交互提示来自当前游戏。
- 界面边框、主按钮、武器图标、二级宝石、金币、废铁和衬线字体取自项目已有的 `quiet-bronze` 与装备资源。字体为项目衬线字库的预览子集，备用字形取本机同源 Noto Serif SC。字体按[原资源授权](../../../src/cocos/assets/resources/ui/quiet-bronze/rpg-serif-v2-license.txt)使用。骰体、投掷轨迹与光影由 [d20.js](d20.js) 绘出，动效预览从同一动画采样。

### 神铸箱原始提示词

> Production game art for an original medieval sword-and-sorcery RPG, Sword & Fire. One sprite sheet, wide 3:2, genuinely transparent background for both separated objects. Two matching render states of the SAME elite ancient "Godforged" relic chest on a precisely aligned baseline, closed on left and opened on right. Straight-on three-quarter view, visible front and right depth, camera about 20 degrees above, restrained foreshortening. Two equal-width cells, artwork fits fully within each, generous clear margins and a clear transparent gulf in the center. Chest is broad, heavy and squat, made of dark blued iron, antique gold alloy bands with finely chiselled linear geometric inscriptions, a distinctive central amber four-sided seal held by a forged brass cross brace, realistic hinge and dark burgundy interior. The lid is angled up by 65 degrees on the right, showing dark empty burgundy velvet, no coins, no items, a dim ember reflection only. Left chest should be exactly same design and scale as right, matching metal face pattern, front width and camera. Rich tactile hand-painted realism in a warm blackened brass palette, beautiful control of big shapes and small detailing, high readability at 180 logical px. Soft directional candlelight top-left, light silver/gold edge accents, richly dark front materials with legible bevel separation. Tiny contact shadow contained under chest is OK. No magic aura, no scene background, no pedestal, no backdrop, no border, no letters or numbers or UI. This is practical isolated game UI prop art, with no reference to existing commercial game assets.

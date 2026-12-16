# 《剑与火》主线过场 · B 版居中字幕

2026-12-15 确认并接入 Cocos 主工程。第一章 S08《猎场反击》是本次的实景参考。普通交互、旅途暂停菜单和战斗时常驻的 HUD 仍沿用原布局。

| 画面 | 幸存者 | 拉斐尔 |
| --- | --- | --- |
| 已确认的设计稿 | [第一句](centered-1.jpg) | [第二句](centered-2.jpg) |
| Cocos Web 运行截帧 | [第一句](runtime-1.jpg) | [第二句](runtime-2.jpg) |

## 玩家操作

- 打倒第六只怪物后，等安全的短收招结束，再进入过场。剩余动作超过 0.45 秒、仍在拉弓或身边有危险时直接暂停。读对白时停止战斗规则计时，角色演出、字幕和镜头可以继续。
- 镜头靠近，幸存者说「听见了吗？猎栏里还有幼兽在叫。」拉斐尔答「那两头也听见了。你退后。」两人朝猎栏方向看。这里沿用任务用语“幼兽”，避免精简字库缺少“崽”字的问题。章内的掠食者数量、近侧栏扣、奖励和存档凭证不变。
- 每句等玩家点击“继续”。空格、回车可推进，Esc 或右上“跳过”结束全段。战斗场景末页显示“返回战斗”。跳过与读完走同一套收尾逻辑。
- 两人对话使用较近的镜头。多人、相距较远或需要容纳完整队伍的段落会保留更宽的构图。沿用现有角色动画、骨骼、朝向与剧情特效。

## 布局

使用项目的宋体字库、底部渐变和金线。姓名与正文以画面中线为准，沿下缘为操作留出单独的触区。844 × 390 逻辑像素下，正文 20，行高 27，姓名 15.2，操作文字 13.5。长句按字宽分为一到两行，逐页推进。换句时文字交替淡入淡出。开启减少动态效果时跳过镜头和字幕缓动。

[布局与交互规范](../../../.agents/skills/singularity-ui-design/references/ui-layout-guidelines.md#剧情字幕与推进) · [过场实现](../../../src/cocos/assets/scripts/cinematics/runtime/CampaignPresentation.ts) · [第一章过场](../../../src/cocos/assets/scripts/data/chapters/chapter-01/Cinematics.ts)

## 来源及验证

确认稿使用项目 S08 实景和原有界面素材排版。正式界面由 Cocos 在运行时绘制，没有加入角色立绘或整张字幕位图。三种候选布局的原始对比和录屏保存在本机 `src/cocos/test-results/paused-story-ui/`。其中 `review-B.html` 和 `pause-B.mp4` 为设计演示，`ingame-B.mp4` 为接入后的 Web 版实景逐帧录制，采用独立的第六次击杀样本，按 30 帧每秒回放，点击时机仅作演示。

本地验证使用 Chrome 横屏预览。检查 S08 的击杀触发、计时暂停、换句、跳过、恢复操作及目标续接，并抽查 S02 渡口和 S01-T1 开场。检查中英文切换、横屏宽度变化、两行字幕和过场挂起恢复。尚未验证 TapTap 真机上的系统胶囊、触控、音频或切后台恢复。

## 早期对照参考

[三版对白](dialogue.jpg) · [含战斗 HUD 的对比](overview.jpg) · [幸存者参考头像](survivor.png) 仅作确认过程记录，头像未接入 B 版。

## 幸存者头像生成记录

输入为 `src/cocos/assets/resources/flat2d/npcs/hunting-survivor/idle-facings.png` 与 `src/cocos/assets/resources/portraits/raphael-hair-dante-v1.png` 的缩放副本。输出为同目录 `survivor.png`。

```text
Create ONE standalone portrait asset for the original mobile game Sword and Fire for a small speaker medallion in the in-game dialogue UI. The FIRST reference is the actual hunter survivor sprite turn-around. Draw that specific adult woman, not a lineup. The SECOND attached image is from the game's hero HUD and serves ONLY as a reference for painting style and surface detail, do not portray the man.
One beautiful finely hand-painted grounded medieval RPG character portrait with transparent background. Natural yet precisely illustrated oil-brush modeling in warm muted earth pigments and detailed textures, subtly stylized like a polished classic computer RPG inventory portrait; clean edge, no glow. One head-and-shoulders bust down to upper chest, single centered figure, square portrait. She is the brown-haired woman survivor from the 1st image, practical tied-up dark espresso brown messy bun with loose wisps, simple heavy umber-brown short hooded wool cloak across her collar, round tarnished bronze cloak pin at her shoulder, ochre hide jerkin underneath. Adult in her thirties, believable strong, healthy proportions, warm olive and wind-chapped light skin, sun freckles and a small dusty scratch at cheek, natural eyebrows, concerned warm brown eyes, slightly parted lips, making intent urgent eye contact with the listener just to the viewer's RIGHT. Subtle THREE QUARTER view, BOTH EYES visible, nose pointing 18 degrees toward image RIGHT, left cheek visible. A dignified ordinary woman who just escaped a dangerous hunt, exhausted but observant, no acting face. Soft neutral warm daylight from upper left, muted warm-brown shadows, tiny rim light on the top of hair and cloak. Balanced face, legible at small size. Real hand-painted detail, no glamour skin or makeup, no magic or accessories. Keep full top and sides of hair and bun inside canvas with margin. Face about 52 percent canvas height. Bust across lower edge. ONE subject. NO background, no type, no typography, no jewelry other than cloak clasp, no border or ring, no scenery, no oval crop, no medallion included, no weapons, no hands, absolutely nothing else. PNG with true transparency.
```

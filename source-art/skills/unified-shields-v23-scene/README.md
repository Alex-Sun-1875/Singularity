# 护幕设计 v23 · 浅石地对照

[局部前后对照及四系材质](shield-scene-comparison.jpg) · [雷光护幕完整实战视野合成](thunder-ward-in-scene.jpg)

截图中贴身的三道蓝白电弧来自主动技能「雷光护幕」`THU_06`。[现有绘制](../../../src/cocos/assets/scripts/features/combat/runtime/ThunderSupportEffects.ts#L37)以人物朝向为基准绘制三道电弧。技能提供三秒移动加速，并减轻下一次直接命中。该次减伤消耗后，加速持续到护幕结束。[技能逻辑](../../../src/cocos/assets/scripts/features/combat/common/PureCombat.ts#L492)

本稿在浅灰石地上用单层、低饱和薄幕表现防护，缩小持续高光的范围。内侧接近透明，形体由不连续的侧缘反光与轻微折射形成，下缘包住双脚。雷光护幕使用灰蓝，受击分镜仅在接触点出现短促冷白电光。火法师用焦铜琥珀，战士用灰银，弓系用灰苔绿。四种拟议配色使用同一个角色姿势对照。

## 来源与状态

- 底图来自用户提供的当前游戏截图。只把 530 × 560 的必要局部 [`reference-crop.png`](reference-crop.png) 交给云端 OpenAI `image_gen` 清除旧电弧和红框标记。生成结果为 [`raw-cleanup.png`](raw-cleanup.png)，完整指令见 [`prompt.txt`](prompt.txt)。
- 使用 Pillow 与 NumPy 仅在标记和电弧区域蒙版回贴清理像素，再在原画上以统一轮廓模拟边缘反光和折射。对照中的「当前实战」只清除了红框。新版各图均为静态合成，雷系受击为示意帧。
- 已查看实际场景构图、同机位对照和脚部包覆。待用户审阅。Cocos 运行、动效、受击状态与 TapTap 真机尚未接入或验收。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| `reference-crop.png` | 530 × 560 | `ECC1A1813DE00BBB6FBA42933BBA04ECA0F2C98DAA22ECCFBFAF32F174862F74` |
| `raw-cleanup.png` | 1220 × 1289 | `23F5E601ABCCFBB588686C4C9405E070D3466E71286359ECB421AC23C9BCF00D` |
| `shield-scene-comparison.jpg` | 1496 × 1120 | `9DF2B8BF517430B2F425858821B59025C4A6C8C97BBDBDC735044CA447BD2093` |
| `thunder-ward-in-scene.jpg` | 1280 × 636 | `D958E020095D95DF5F2A745617AE93A79539A85E68894911E16592CC0A959902` |

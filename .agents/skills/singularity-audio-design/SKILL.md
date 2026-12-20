---
name: singularity-audio-design
description: 设计、评审或排查《剑与火》的配乐、环境声、战斗和交互音效，处理声音与动作同步、重复疲劳、混音遮蔽、循环接缝和前后台恢复。适用于试听方案及 Cocos 手机端接入。
---

# 剑与火音乐与音效

先确定玩家在哪个动作或场景需要听见什么、何时收声、关掉声音后靠什么判断。区分试听、资源制作和运行接入。按[游戏入口](../../../src/cocos/assets/scripts/app/ChapterGame.ts)的事件与播放条件核实当前版本，历史小样只用于对照。

## 先听现有版本

| 场景 | 依据与需要保留的体验 |
| --- | --- |
| 职业出手 | [已选声音方向](../../../source-art/audio/release-only-v12/README.md)与[事件路由](../../../src/cocos/assets/scripts/audio/runtime/CombatAudio.ts)只给实际挥剑、放箭与法术释放配声。挥空有出手声，取消蓄势无释放声，命中、护甲、暴击和灼烧不追加声音 |
| 城镇、探索与战斗 | [《未熄的黎明 · 远路》](../../../source-art/audio/first-light-road-v12/README.md)由[背景音乐](../../../src/cocos/assets/scripts/audio/runtime/BackgroundMusic.ts)连续循环。检查切图、开战和脱战时的播放位置，以及菜单、对白和掷骰时的音量过渡 |
| 交互与环境 | 查实际触发事件、所属场景及退出清理。按[收益掷骰](../../../docs/design/standards/reward-dice.md)核对一次播放、跳过与回看。新增环境循环时确定进入、淡出与离开条件，避免跨图叠播 |

## 按听到的问题选改法

- **听起来单薄或刺耳。** 同一段操作对齐响度试听，分开比较起音、主体、尾音和静默间隙。例如剑声想更重，先试挥动气流的厚度和长度，保持命中静音。兼听单发、连续出手和带音乐的混合版。
- **连招密集或重播。** 顺着[职业与声音映射](../../../src/cocos/assets/scripts/audio/common/CombatAudioCues.ts)查施放 ID、段次和来源职业。核对变体轮换、重叠上限、优先级、丢弃和加载延迟。火墙释放后持续跳伤、切武器后旧弹道命中，都不应再补一声。
- **音乐盖住动作。** 分听各层，先减少抢占同一时刻的声音，再试短暂压低伴奏与平滑恢复。保留音乐和战斗音效各自的开关与偏好。只有需求涉及动态配乐时才比较同步分轨与乐句切换，明确切换条件、短暂脱战如何处理、循环与解码成本。
- **制作或替换资源。** 保留来源、许可和可编辑母稿。按[项目约定](../../../AGENTS.md)把试听候选放在仓库外，接入时复用 Cocos 音源、资源分包及平台适配。检查编码成品的峰值、削波、首尾爆音和循环接缝。

## 验收

用同一操作序列比较改前改后，记录实际听到的差别与时刻。对照游戏事件，查 `CombatAudio` 与 `BackgroundMusic` 实例的 `inspect()`，分别看载入、并发和丢弃，以及播放位置和音量。交互短音另查 `ChapterGame` 的播放调用。检查静音、首次触摸、切后台、恢复、切图和失败重试，迟到的资源不补播已结束的动作。分别说明文件分析、实际试听、Web 播放与 TapTap 真机外放结果。未听到音频时只报告可验证的状态。

方法参考　[Audio Design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/audio-design/SKILL.md) · [动态配乐](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/disciplines/audio-design/references/adaptive-music.md)

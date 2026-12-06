# TapTap 0.3.102 的 iPhone 11 性能实测

2026-12-05 晚，iPhone 11（iPhone12,1，iOS 27.2.1）通过 USB 运行 TapTap 内的《剑与火》0.3.102。Cocos 3.8.8，画布 1792×828，目标 60 FPS。采样场景是 U1-11 沉钟闸室，始末均有 1 个存活敌人。TapTap 客户端版本、亮度、低电量模式及初始温度未记录。系统探针在 22:37 读到电量 97%、USB 外接电源已连接、系统报告当时未充电。

本机源码版本是 0.3.101（`4664270e`）。热点依据从 0.3.102 真机容器导出的脚本定位，仓库文件仅用于指认相应业务路径。真机游戏脚本 `tjfs/index.js` 的 SHA-256 为 `e5bf70f0254fc0db797a3c4658536a688e665e177791466c9c5b95e605b093af`。

## 帧率

| 样本 | 平均 FPS | 最低完整滑动 1 秒 FPS | P95 / P99 帧间隔 | 最长帧间隔 | 每帧绘制调用中位数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20 秒，以移动为主，含少量动作 | 58.3 | 47 | 22 / 30.4 ms | 101 ms | 107 |
| 30 秒，原地交战 | 41.4 | 25 | 40 / 56.6 ms | 224 ms | 113 |
| 45 秒，移动与交战，仅开启 Memory 轨道 | 50.6 | 26 | 28 / 47 ms | 226 ms | 110 |

前两段仅采集 Cocos `EVENT_AFTER_DRAW`，前一段 1,167 帧中 962 帧有移动、163 帧有动作。原地交战 1,242 帧中 736 帧有动作，超过 50 ms 的相邻帧间隔有 17 次。两段的技能时序与温度条件不同，结果用于定位复现条件。上述 FPS 是引擎绘制回调节奏。最初的 20 秒原始目录名为 `standing`，表中按实际移动计数更正场景描述；最低一秒按仓库滑动窗口规则复算为 47 FPS。

## 内存

| 指标 | 中位数 | 最低至峰值 |
| --- | ---: | ---: |
| WebKit 分类内存合计 | 599.9 MiB | 585.9–627.1 MiB |
| JavaScript 分类，含 GC 堆及 GC 管理的内存 | 412.0 MiB | 375.1–453.0 MiB |
| Page 分类，含 WebKit 与系统分配器统计 | 130.9 MiB | 117.0–168.1 MiB |
| JIT | 23.9 MiB | 23.1–24.5 MiB |
| Other | 28.2 MiB | 27.6–30.8 MiB |

45 秒 Memory-only 窗口采到 90 条记录，JavaScript 分类约占 WebKit 分类合计的 69%（逐样本比例中位数）。合计从 627.1 MiB 回落到 589.2 MiB，本窗口未见持续上升。另一个启用 CPU 和 JS profiler 的短窗口合计峰值 641.1 MiB，单独保留。Cocos 计数中的纹理约 58.6–58.8 MiB，缓冲约 11.5 MiB，原地交战的纹理增长约 61 KiB。两种统计口径各自使用，避免把 Cocos 图形分配与 WebKit 分类合计相加。系统级 WebContent 进程内存和整机内存百分比待测。本机缺少 Xcode Instruments，iPhone 的开发者模式关闭，USB 与 RSD 均未提供 Instruments 采样服务。 [WebKit Memory 轨道实现](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/inspector/agents/InspectorMemoryAgent.cpp) · [TapTap iOS 进程内存测量说明](https://developer.taptap.cn/minigameapidoc/dev/tutorial/performance/performance-test/)

## CPU 热点与发热

独立的 12 秒原地交战 profile 采到 2,739 个 JS 栈。Web Inspector CPU 29 次读数的中位数 67.2%、均值 74.4%，以一个核为 100%，范围为当前检查目标，采样跨度略长于帧窗口。大量 JS 栈时间戳为 0，以下使用样本数；调用路径有重叠。

- `ChapterGame.update` 覆盖 1,188 个样本，其中 `Effects.update` 286、`GameSession.advance` 207、角色呈现 142、`Hud.update` 125。优先在同一套攻击下复测特效几何更新、战斗模拟及角色呈现的成本。 [主循环](../../src/cocos/assets/scripts/app/ChapterGame.ts#L1709) · [特效更新](../../src/cocos/assets/scripts/combat/runtime/Effects.ts#L465)
- Cocos `Root.frameMove` 覆盖 976 个样本，其中 UI Batcher 更新 261。69 个叶样本走 `Label` 的 Canvas 文字重绘与 `texSubImage2D` 上传路径。61 个叶样本落在 `bufferData`，其中 33 个到模型 UBO 更新，11 个到 UI 批次缓冲上传。应按 Label 实例和提交批次定位可复用的数据，保留文字表现与 60 FPS 目标。 [HUD 更新](../../src/cocos/assets/scripts/app/Hud.ts#L420)
- 92 个叶样本落在宿主 `send`，其中 85 个来自帧尾同步命令缓冲刷新。这个栈显示宿主桥接调用存在，GPU 时间和同步等待占比仍需独立测量。

这些路径显示单个敌人交战时，游戏更新与图形提交都有持续负载。当前没有可用的机身温度、系统热压力级别、GPU 硬件时间或功耗。15 秒系统日志只匹配到 WebKit `ProcessSuspension` 中的前台活动日志，无法据此判断热降频。后续热验证用同机同包同路线，记录可比的起始温度、亮度和供电状态，同时比较冷机与连续交战后的帧时间、进程内存及温度。

## 取证

原始记录位于本机 `src/cocos/test-results/performance/iphone11-0.3.102-20261205/`。各窗口有 `frames.json`、`events.json`、`metadata.json`、`analysis.json`。`profile/sources/index.json` 记录 0.3.102 脚本映射。`ios-system-probe.jsonl` 与 `thermal-log-filtered.jsonl` 记录系统取数结果。

用 `ios_capture.py capture` 获取两段帧基线与独立 `--profile --sources` 记录，使用 `analyze.py` 统计。45 秒窗口复用相同采集器，在临时副本中仅启用 WebKit `Memory` 轨道。各窗口报告 `collectorRemoved: true`、事件丢弃 0。CPU、Memory、ScriptProfiler 均收到停止事件，Safari 检查器已关闭。

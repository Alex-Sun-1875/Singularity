---
name: taptap-device-performance
description: 连接剑与火的 TapTap 小游戏真机，定位卡顿、发热或内存问题，对照网页、模拟器与 iPhone 或 Android 设备的性能回归。
---

# TapTap 性能调试与回归

## 目标

在相同帧率设置、画质与玩法下，证明目标场景的瓶颈或优化效果。连接任务交付可用的目标上下文，诊断任务交付可追溯的热点，优化任务交付改动和可比的复测数据。

## 采集入口

按实际环境选择，连接失败时用[连接准备与排错](references/connection.md)。确认当前构建、源码和目标容器，真机每次重新枚举调试页。需要人工操作手机时说明具体动作，继续可独立完成的检查。

| 环境 | 工具与用途 |
| --- | --- |
| 网页 | 用 Cocos HTML 预览复现[受影响的场景](../../../docs/performance/taptap-optimization-0.3.113.md#回归用例)，核对已加载版本。 |
| iPhone 与 Mac | 用 Safari 找到 TapTap 容器。USB WebInspector 辅助脚本 [ios_capture.py](scripts/ios_capture.py) 提供 `list`、`snapshot`、`capture` 和源码导出。 |
| Android 与 macOS 或 Windows | 用 `adb forward` 和 Chrome DevTools 连接，按需录制 Performance。 |
| 控制台与分析 | [console_snippet.py](scripts/console_snippet.py) 生成 `snapshot/start/take/cleanup` 操作，[collect.js](scripts/collect.js) 仅在调试器中采样，[analyze.py](scripts/analyze.py) 汇总帧间隔、渲染与可用的 CPU 数据。 |

## 验收标准

- 记录设备、系统、构建、画布、帧率、日志、热状态和实际玩法。通常先采 15–30 秒无 profiler 基线，再单独录制热点。脚本单次 1–60 秒。走打、静止和长时温升分别取证。
- 按[测量口径](references/measurement.md)把热点关联到本次源码或宿主桥接。[既有案例](references/project.md)用于定位。保持帧率上限不变，以同机同场景 A/B/A 或新旧包对照，保留低帧样本，差异异常时独立进程复测。
- 优化后复测实际改动的路径和对应计数，并核对画面、触控、恢复、存档或战斗等价性。跨模块改动覆盖相关场景与两种横屏尺寸。临时探针只用于归因，验收以移除探针后的候选构建为准。
- 保存原始数据、证据路径、关键数值与差值、未覆盖项和恢复结果。只对实测指标和环境下结论。保持真实存档不变，采样结束或失败时恢复临时改动，释放本次监听、profiler、连接和 ADB 转发。

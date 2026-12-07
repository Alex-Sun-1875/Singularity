# 北岗军寨群战渲染提交复查

## 走打时的绘制和上传

使用 Android 14 四核模拟器、Chrome 113 和硬件 GLES，在北岗军寨以弓手走打。独立探针记录了 390 帧。本表按 Cocos `command.draw` 的 CPU 侧直接调用时间排序，包含探针开销，用于定位热点。 [基线探针](../../src/cocos/test-results/performance/android-render-submit-20261208/upload-baseline-1-A-moving-render.json)

| 绘制 | 每帧提交次数 | 每帧调用时间 |
| --- | ---: | ---: |
| HUD 和界面批次 | 61.2 | 0.264 ms |
| 主角前向绘制 | 17.5 | 0.166 ms |
| 怪物 | 16.0 | 0.090 ms |
| 主角阴影 | 11.5 | 0.090 ms |
| 战斗特效 | 11.9 | 0.087 ms |
| 场景几何 | 6.7 | 0.048 ms |

前向阶段每帧约有 130 次 `bindBufferBase`、120 次 `bindTexture` 和 116 次 `bindVertexArray`。主角实时蒙皮每帧上传 9 个 12 KiB 的关节缓冲，合计 108 KiB，是最大的上传来源。共享 UI 顶点缓冲每帧约 32.7 KiB。战斗拖尾只上传约 2.1 KiB，但分成每帧约 5.4 次，探针测得直接调用时间约 0.027 ms/帧。 [缓冲与绑定数据](../../src/cocos/test-results/performance/android-render-submit-20261208/upload-baseline-1-A-moving-render.json)

## Web 蒙皮上传调整

Cocos 为每个关节缓冲预留 256 个槽位。调整后沿用这些缓冲及原索引，只上传到该缓冲最后一个实际写入的关节。蒙皮重新绑定时随新缓冲重建视图，每帧复用视图。iOS 的完整上传分支和关节纹理路径继续使用引擎原实现。 [Web 导出后处理](../../src/cocos/tools/compact-webgl-mesh-uploads.cjs)

优化版走打的 419 帧里，每帧关节缓冲上传仍为 9 次，传输量从 108.00 降至 12.98 KiB，减少 88.0%。在两段不同姿势中各回读一次主角的 9 个完整关节缓冲，共 18 次，GPU 与 CPU 对应数据逐字节一致，覆盖完整的 12 KiB 分配。 [优化版探针与回读](../../src/cocos/test-results/performance/android-render-submit-20261208/upload-candidate-1-B-moving-render.json)

## 同画质 Android 对照

基线是上轮已经接入静态碰撞同步优化的 Web test 构建。两版应用脚本和后处理前的 Cocos 引擎哈希分别一致。测试固定 1608×768、60 FPS 设置、WebGL 2、一级级联阴影、北岗军寨及 17 级弓手。按基线、优化、优化、基线交错，每个场景每版测两次 18 秒，关闭绘制探针和 GPU 回读。两版走打均移动约 62 米，每轮释放 10–11 次技能，走打绘制中位数为 125–127 次/帧。 [逐轮采样](../../src/cocos/test-results/performance/android-render-submit-20261208/abba-summary.json) · [汇总](../../src/cocos/test-results/performance/android-render-submit-20261208/comparison.json)

| 场景 | Chrome 总 CPU，四核归一化 | 渲染主线程 CPU | GPU 主线程 CPU，占一个逻辑核 | 平均 FPS |
| --- | ---: | ---: | ---: | ---: |
| 站桩 | 16.33% → 16.59%（+0.26 个百分点） | 3.67 → 3.73 ms/帧 | 23.55% → 23.25% | 60.00 → 59.99 |
| 走打 | 17.49% → 16.43%（−1.05 个百分点，约 −6.0%） | 4.05 → 3.90 ms/帧 | 23.80% → 21.75% | 59.91 → 59.99 |

两轮可比走打里，基线的 Chrome 总 CPU 在 16.93%–18.05%，优化版在 16.35%–16.52%。站桩两版范围有重叠，短测未测得下降。优化版另有一次站桩和一次走打分别只有 50.79 和 52.52 FPS，均保留原始记录，并独立补跑约 60 FPS 后用于本表。图形错误及构建并发检查通过。该环境没有 WebGL GPU 计时扩展，GPU 栏是 Chromium 提交线程 `CrGpuMain` 的 CPU 时间。手机温升和 TapTap 宿主表现待对应环境实测。 [低帧率记录](../../src/cocos/test-results/performance/android-render-submit-20261208/abba-rejected.json) · [图形与构建检查](../../src/cocos/test-results/performance/android-render-submit-20261208/abba-checks.json)

Web test 构建、TypeScript 检查和 255 项项目测试通过。 [构建补丁清单](../../src/cocos/build/concept-2d-render-submit/webgl-mip-fix.json)

## 30 秒复测

复用同一对构建和 Android 设置，按优化、基线、基线、优化交错，各场景每版采样两次。八个有效窗口均在 30.01–30.02 秒，画布均为 1608×768，单轮平均帧率为 59.10–60.01。四轮走打均移动约 104 米、释放 17 次技能，绘制中位数均为 126 次/帧。 [逐轮采样](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-summary.json) · [汇总](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-comparison.json)

| 场景 | Chrome 总 CPU，四核归一化 | 渲染主线程 CPU | GPU 主线程 CPU，占一个逻辑核 | 平均 FPS |
| --- | ---: | ---: | ---: | ---: |
| 站桩 | 15.77% → 17.71%（+1.93 个百分点） | 3.80 → 4.14 ms/帧 | 21.05% → 24.15% | 59.71 → 59.92 |
| 走打 | 17.27% → 16.89%（−0.39 个百分点，约 −2.2%） | 4.21 → 4.09 ms/帧 | 23.35% → 23.25% | 59.55 → 59.82 |

30 秒走打的两组差值方向相反，优化版的总 CPU 一组下降 1.53 个百分点，另一组上升 0.76 个百分点。站桩优化版分别为 14.72% 和 20.69%。两组走打均值的降幅小于前一次 18 秒采样，整场 CPU 收益仍有波动。 [逐轮线程与 CPU 数据](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-comparison.json)

基线走打有两次未达到帧率门槛，保留原始记录并使用后续补测。整轮并发检查记录了本机另一项 Creator 构建，日志变更在 01:19:27–01:20:51，落在两次被拒绝的尝试期间。较早的有效窗口在 01:18:46 前已写盘，随后第一个有效窗口在 01:21:06 才请求游戏脚本，采样还需经过 4 秒预热。八个用于表格的窗口均在这段已观察到的构建活动之外，原生 Chromium 图形错误为零。测试后已恢复模拟器亲和性并清理进程和转发端口。 [低帧率记录](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-rejected.json) · [构建检查记录](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-checks.json) · [基线服务器时间线](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-http-A-err.log) · [资源清理记录](../../src/cocos/test-results/performance/android-render-submit-20261208/thirty-cleanup.json)

## 30 秒五组复测

沿用同一对 Web test 构建，按基线先、优化先交替做五组。每组每版各测站桩和走打 30 秒，有效窗口共 20 个，实际为 30.00–30.02 秒、59.24–60.01 FPS、1608×768。走打每轮移动约 103 米，平均每帧绘制次数为基线 125.6、优化 125.0。所有有效窗口的四核配置、画布、游戏脚本及渲染配置一致。两版 Web 导出引擎文件的哈希分别与上轮一致。 [逐轮采样](../../src/cocos/test-results/performance/android-render-submit-20261208/five-summary.json) · [配对与线程数据](../../src/cocos/test-results/performance/android-render-submit-20261208/five-comparison.json)

| 组次 | 站桩总 CPU，基线 → 优化 | 走打总 CPU，基线 → 优化 |
| --- | ---: | ---: |
| 1 | 15.34% → 15.36% | 16.14% → 16.59% |
| 2 | 18.49% → 17.28% | 16.99% → 16.98% |
| 3 | 16.81% → 17.15% | 17.36% → 17.71% |
| 4 | 16.38% → 16.35% | 19.50% → 18.34% |
| 5 | 17.86% → 20.50% | 20.97% → 22.27% |
| 均值 | 16.98% → 17.33%（+0.35 个百分点） | 18.19% → 18.38%（+0.19 个百分点） |

| 场景 | 渲染主线程 CPU | GPU 主线程 CPU，占一个逻辑核 | 平均 FPS |
| --- | ---: | ---: | ---: |
| 站桩 | 3.85 → 3.85 ms/帧 | 22.98% → 24.88% | 59.90 → 59.97 |
| 走打 | 4.16 → 4.22 ms/帧 | 26.90% → 25.82% | 59.98 → 59.83 |

五组均值未复现此前的整场 CPU 下降。走打 GPU 主线程平均下降 1.08 个单核百分点，GPU 合成线程平均增加 0.90 个单核百分点。两场景的配对差值均有升有降，第 5 组对均值影响最大，按相同通过条件保留。 [配对与线程数据](../../src/cocos/test-results/performance/android-render-submit-20261208/five-comparison.json)

四次走打掉帧、一次构建重叠窗口和一次构建期间未开测的尝试按原条件补测。第 4 组中途重启 Chrome 调试会话，避免等候构建期间改变采样起点。每个有效窗口的构建日志检查均为零变化，前后会话未发现原生 Chromium 图形错误。测试结束后已清理本次模拟器、预览服务及 ADB 转发。 [补测记录](../../src/cocos/test-results/performance/android-render-submit-20261208/five-rejected.json) · [构建与图形检查](../../src/cocos/test-results/performance/android-render-submit-20261208/five-checks.json) · [资源清理记录](../../src/cocos/test-results/performance/android-render-submit-20261208/five-cleanup.json)

# 默认战士 WebGL 动态缓冲上传定位与复测

## 上传来源

沿用默认战士 W01 和上一轮的两组 20 怪场景。Android 14 四核模拟器运行 Chrome Web `test` 包，Cocos Creator 3.8.8，游戏画布 1608×768，帧率上限 60。按实际调用记录 WebGL 顶点、索引和 uniform 缓冲的上传字节，单独比较同一缓冲连续上传的内容。上传归属与 GPU 校验独立采样，CPU 和长帧计时窗口关闭诊断钩子。

| 原包上传项 | 持续移动靶场，每帧约 | 白桦猎场，每帧约 | 内容 |
| --- | ---: | ---: | --- |
| UI 共享顶点缓冲 | 78 KiB | 78 KiB | 主要由怪物名称和血量数字贡献，位置每帧变化 |
| UI 共享索引缓冲 | 6.3 KiB | 6.3 KiB | 两场景约 85% 的连续上传内容相同 |
| 主角骨骼与部件参数 | 110 KiB | 110 KiB | 衣装、手臂、头脸、发型等蒙皮矩阵及模型参数 |
| 箭迹等 Cocos Line 顶点 | 约 0 | 25 KiB | 默认按 100 个路径点容量上传，每次 8,800 B |
| 粒子动态顶点 | 1.3 KiB | 8.2 KiB | 白桦猎场主要来自烛火、受击火花和尘土 |
| 白桦猎场以实例化为主的其余顶点 | 少量 | 28 KiB | 主要是 Cocos Forward 实例批次，通常每次 2,048 B |

怪物头顶文字是 UI 共享批次最大的顶点来源。其顶点在两组中每帧变化，索引的重复上传可以独立消除。角色骨骼仍以变化的矩阵为主。本轮按实际线段、粒子和实例数提交有效顶点前缀，保留原先的绘制范围和容量。UI 索引仅在 GPU 缓冲、容量和实际内容一致时复用。iOS 继续走 Cocos 原有上传路径。两份正式 Web 测试包的主玩法脚本字节一致，差异集中于生成后的 Web 引擎块。[移动靶上传追踪](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/uploads-A/patrol.json) · [白桦猎场上传追踪](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/uploads-A/s05.json)

## 减少的上传量与 GPU 回读

| `bufferSubData` 每帧上传量 | 原包 | 优化包 |
| --- | ---: | ---: |
| 持续移动靶场，全部 | 213.3 KiB | 206.6 KiB |
| 白桦猎场，全部 | 285.9 KiB | 225.3 KiB |
| 白桦猎场，Cocos Line 顶点 | 25.3 KiB | 2.4 KiB |
| 白桦猎场，实例化顶点 | 27.6 KiB | 1.6 KiB |
| 白桦猎场，粒子动态顶点 | 8.2 KiB | 1.2 KiB |
| 白桦猎场，UI 索引 | 6.3 KiB | 1.3 KiB |

总量按绘制帧折算，移动靶场下降 3.1%，白桦猎场下降 21.2%。优化包将实例缓冲进一步归属到白桦、橡树、草、蕨类和石块等场景实例，以及弩箭的箭杆、箭头和尾羽。UI 索引平均每帧调用由 1 次降至 0.14 和 0.20 次。两场景在优化包分别回读了 32 和 82 个不同的有效缓冲范围，合计 327,328 字节。读出的 UI 索引、线、粒子及实例数据逐字节和同帧 CPU 源数据相同。[上传前后汇总](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/upload-comparison.json) · [优化包靶场回读](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/uploads-B/patrol.json) · [优化包白桦猎场回读](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/uploads-B/s05.json)

## 默认战士 CPU 和帧时间

两场景均按原包、优化包、优化包、原包各测 24 秒。每轮保持 20 只在场，每组都释放 20 次技能。移动靶场除每轮首帧外的 5,748 个可比帧均有 20 只同时移动。白桦猎场保留真实 AI 和击中反应，两包分别观察到 74 和 77 次怪物出招、942 和 1,006 次玩家命中。两份包均保留相同的 WebGL mip 修复和头顶跟随优化。计时窗口没有页面异常、Chromium 图形错误或 Creator 构建日志写入。

| 场景 | 主线程 CPU／帧 | Chrome 进程族 CPU | 平均 FPS | 帧间隔 P99 | 长帧超过 33.33 ms | 长帧超过 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 20 个持续移动靶 | 3.260 → 3.007 ms | 0.716 → 0.663 核 | 59.87 → 59.92 | 20.9 → 20.4 ms | 3 → 2 | 0 → 0 |
| 白桦猎场 20 怪实战 | 4.244 → 4.133 ms | 0.907 → 0.874 核 | 59.29 → 59.51 | 27.2 → 25.1 ms | 10 → 10 | 5 → 4 |

移动靶场主线程开销下降 7.8%，Chrome 进程族 CPU 下降 7.4%。原包两轮为 3.26 和 3.26 ms/帧，优化包为 3.05 和 2.97 ms/帧。白桦猎场汇总主线程开销下降 2.6%，Chrome 进程族 CPU 下降 3.6%，单轮结果有交叠。白桦猎场上传字节数降幅更大，主线程仍处理实战 AI、动画、绘制提交和变化中的骨骼数据。[移动靶 CPU 汇总](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/paired/patrol-comparison.json) · [实战 CPU 汇总](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/paired/s05-comparison.json) · [逐轮数据](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/paired/summary.json)

## 验证范围

两张地图共 32 个回放时点和 634 个头顶标记。名称与血条的锚点、比例、绘制顺序一致，出入视口和血条淡出也通过。两份 Web 构建、类型检查和全部 254 项项目测试通过，其中包含本次新增的缓冲回归用例。改动通过 Web 构建的引擎后处理接入，TapTap 包和真机温升待独立验收。已恢复模拟器 CPU 亲和性和原蓝牙状态，关闭本次启动的模拟器与本地服务，撤销两个 ADB 转发。[UI 回放](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/following/checks.json) · [测试日志](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/project-tests.log) · [环境清理](../../src/cocos/test-results/performance/android-warrior-buffer-upload-20261207/cleanup.json)

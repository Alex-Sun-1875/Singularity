# 默认战士普通怪血条和文字专用批次

## 实现和视觉验收

普通怪的血条继续使用原有圆角和边框网格，文字复用 Cocos 当前字形图集和本地顶点。每批最多八只怪，镜头或目标移动时更新锚点，血量及伤害尾条由着色器按参数缩放。数字变化后重建受影响的那一批网格。已经转入专用批次的 Label 释放原有 UI 缓冲占位。常规 20 怪画面为 8、8、4 三批。长名称、Boss 阶段文字和濒死淡出继续使用原有控件和绘制次序。

两张地图各核对 17 个相同运动时点，共 674 个头顶标记。锚点及名称和数字的相对位置偏差为 0，颜色、填充比例、节点次序以及飘字避让一致。白桦猎场最密时有 74 对标记重叠。混排回放中，18 个普通怪进入专用批次，加雷斯第三阶段标签和长名继续走 Label，位置和次序符合原包。回放也覆盖视口边缘、出入画面、掉至零血量、淡出和重现。截图对照中描边、圆角、血量颜色和叠放正常，包含抗锯齿及背景动画造成的像素级差异。

## WebGL 上传量

默认战士 W01，两场景各保持 20 只怪，Android 14 四核模拟器的 Chrome Web `test`，画布 1608×768，60 FPS 上限。两份包的 Cocos Creator 3.8.8 引擎文件相同，均保留上一轮 WebGL 动态缓冲和 mip 优化。原包上传基线采用上一轮相同构建文件、设备参数和采样场景的诊断记录；本轮重新采集优化包，按绘制帧归一。CPU 对照另行重跑两包，关闭上传诊断和缓冲回读。

| 场景 | `bufferSubData` 全部上传 | UI 共享顶点上传 | 专用批次网格和参数 |
| --- | ---: | ---: | ---: |
| 20 个持续移动靶 | 206.6 → 150.7 KiB/帧（降 27.1%） | 78.5 → 25.2 KiB/帧 | 2.6 KiB/帧 |
| 白桦猎场 20 怪实战 | 225.3 → 171.3 KiB/帧（降 24.0%） | 77.3 → 25.2 KiB/帧 | 4.8 KiB/帧 |

旧包每帧提交 1,664 个头顶文字顶点至通用 UI 批次，两组优化包均为零。两场景分别更新专用网格 13 和 29 次，位置参数继续逐帧更新。读取 12 段专用顶点及索引缓冲，共 286,608 字节，逐字节和源缓冲一致。

## CPU 和长帧

优化前后按 A/B/B/A 交替采集，两张地图交替进场。每个场景每个构建采集两个 24 秒窗口，约 48 秒。两场景均保持至少 20 个目标。靶场每个有效移动帧都覆盖 20 个移动靶，白桦猎场保持正常 AI，前后分别记录到 76 和 75 次敌人攻击及预警，战士均释放 20 次技能。主线程 CPU 采用 Chrome CDP `TaskDuration` 线程 CPU 时间增量，按绘制帧归一。Chrome 总 CPU 以单核为单位，包含渲染、GPU 等进程。长帧按相邻绘制间隔统计。

| 场景 | 主线程 CPU（ms/帧） | Chrome 总 CPU（核） | 平均 FPS | 绘制次数中位数（次/帧） |
| --- | ---: | ---: | ---: | ---: |
| 20 个持续移动靶 | 3.93 → 3.74（降 4.7%） | 0.958 → 0.897（降 6.4%） | 59.67 → 59.82 | 139 → 102 |
| 白桦猎场 20 怪实战 | 5.17 → 4.84（降 6.3%） | 1.192 → 1.106（降 7.3%） | 58.83 → 59.14 | 177–178 → 140 |

| 场景 | >33.33 ms | >50 ms | P99 间隔 | 最长间隔 |
| --- | ---: | ---: | ---: | ---: |
| 20 个持续移动靶 | 3 → 2 | 1 → 0 | 22.4 → 21.5 ms | 55.5 → 38.2 ms |
| 白桦猎场 20 怪实战 | 16 → 11 | 5 → 4 | 31.5 → 27.6 ms | 90.2 → 113.1 ms |

两场景主线程平均每帧分别节省 0.18 和 0.33 ms，且两轮优化包结果均低于同场景的两轮基准。靶场原先只有 3 个长帧，单次差异较小。实战的长帧总数和 P99 间隔下降，优化包仍出现一次 113.1 ms 的长帧，本次采样未定位该帧的原因。Chrome GPU 进程主线程的 CPU 用量从 0.275 降至 0.236 核、从 0.370 降至 0.341 核，与绘制提交和上传量的下降方向一致。

TypeScript 检查及现有 254 项测试通过。Web A/B 运行无浏览器脚本或图形错误，测量窗口内没有 Creator 构建日志写入。以上结果来自 Android 模拟器的 Chrome WebGL2，TapTap 宿主和真机的功耗、温度仍需单独测量。

## 本地采样文件

- 回放记录见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/following/checks.json`。
- 靶场截图对照见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/following/TRAINING-comparison.png`。
- 实景混排截图对照见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/following/S05-comparison-mixed.png`。
- 上传汇总见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/upload-comparison.json`。
- 移动靶原始上传记录见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/uploads-B/patrol.json`。
- 实战原始上传记录见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/uploads-B/s05.json`。
- 构建对照见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/build-comparison.json`。
- 靶场采样见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/paired/patrol-comparison.json`。
- 白桦猎场采样见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/paired/s05-comparison.json`。
- 测试日志见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/project-tests.log`。
- 浏览器诊断见 `src/cocos/test-results/performance/android-warrior-retained-head-batch-20261207/paired/graphics.json`。

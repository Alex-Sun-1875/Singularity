# 默认战士普通怪血量数字局部上传

## 实现和对照口径

将兼容的普通怪头顶标记合到一个最多 20 只的批次。批次里的每只怪预留 11 个字形四边形，即 44 个顶点和 2,112 字节。数字变化只上传对应的顶点区间，位数变少时清空余下的顶点。索引、名字网格和血条网格继续复用。移动、血条和伤害尾条通过材质参数更新。成员变化、名称变化及绘制顺序改变时会重建批次。长名、Boss 以及与浮动文字交错时，沿原绘制顺序拆批。

基准为原有 8、8、4 批次，候选为 20 只单批加局部更新。两份 Web `test` 包使用同一个 Cocos Creator 3.8.8 引擎文件和相同的 mip 及动态缓冲修复。游戏脚本中只有头顶批次模块发生变化。测试设备为 Android 14 四核模拟器，Chrome WebGL2，1608×768 画布，60 FPS 上限。两场景使用默认战士 W01，维持 20 个目标。上传探针及 GPU 回读与 CPU 和长帧对照分开运行。

## 绘制与回读

两张地图各回放 17 个相同时间点，共核对 674 个头顶标记。锚点、样式状态和绘制顺序一致。两场景都验证了血量变为 `999/25208`、显示零血、淡出、移出视口和重现。靶场密集画面对照中，覆盖头顶标记的 400,950 个像素逐个一致。白桦猎场混排回放中，第三阶段加雷斯和长名称沿用原 Label，18 个普通怪在它们前后分为 8 和 10。

使用上传探针分别观察到 20 和 39 次数字区间写入，所有写入均从正确的非零字节偏移发送 2,112 字节。两个采样窗口内均没有头顶整批顶点或索引重传。对 27 段数字区间和两份完整更新后的头顶顶点缓冲执行 GPU 回读，共 322,368 字节，与 CPU 源数据逐字节一致。此前把 20 只合为一批且整批更新时，单次顶点上传约 129.6 KiB。

## WebGL 上传量

关闭 GPU 回读后另采集每场景约 8 秒。全场景上传包含 `bufferSubData` 的顶点、索引和 uniform，头顶网格上传包含专用顶点及索引。基准分别重传 15 和 31 次头顶批次。候选分别上传 21 和 54 次数字区间，两场景的头顶整批重传均为零。

| 场景 | WebGL 总上传（KiB/帧） | 头顶网格上传（KiB/帧） |
| --- | ---: | ---: |
| 20 个移动靶 | 150.69 → 148.96（降 1.1%） | 1.58 → 0.09（降 94.3%） |
| 白桦猎场 20 怪实战 | 172.26 → 168.24（降 2.3%） | 3.34 → 0.23（降 93.0%） |

## CPU 和长帧

按 A/B/B/A 交替采集，每包每场景两段各 24 秒。移动靶场的 20 只靶子持续运动，战士在两个构建中均记录到 492 次命中。白桦猎场基准和候选分别记录到 79 和 75 次敌人攻击及预警，战士分别命中 911 和 902 次。主线程 CPU 为 Chrome CDP `TaskDuration` 的线程时间增量，Chrome 全进程 CPU 为 Android 进程 CPU 时间，两者均按实际绘制帧数归一。

| 场景 | 主线程 CPU（ms/帧） | Chrome 全进程 CPU（ms/帧） | 平均 FPS | 绘制次数中位数（次/帧） |
| --- | ---: | ---: | ---: | ---: |
| 20 个移动靶 | 3.31 → 3.07（降 7.3%） | 11.18 → 10.73（降 4.1%） | 57.83 → 59.83 | 102 → 100 |
| 白桦猎场 20 怪实战 | 4.34 → 4.13（降 4.8%） | 15.14 → 14.24（降 6.0%） | 57.27 → 59.43 | 139–141 → 138–139 |

| 场景 | >33.33 ms | >50 ms | P99 帧间隔 | 最长帧间隔 |
| --- | ---: | ---: | ---: | ---: |
| 20 个移动靶 | 12 → 2 | 0 → 0 | 32.3 → 20.7 ms | 47.4 → 40.4 ms |
| 白桦猎场 20 怪实战 | 22 → 7 | 5 → 4 | 32.8 → 24.1 ms | 91.8 → 93.9 ms |

两轮候选采样中的长帧数量均低于各场景的两轮基准。白桦猎场仍出现 93.9 ms 的单帧尖峰，本次采样未定位其原因。当前代码保留 20 只单批和血量数字局部更新。TypeScript 检查和 254 项测试通过，CPU 对照无脚本或图形错误。TapTap 宿主和真机功耗尚待单独验证。

## 本地采样文件

- 构建对照见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/build-comparison.json`。
- 回放记录见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/following/checks.json`。
- 截图对照见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/following/paired-preview.png`。
- 移动靶回读见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/uploads-B/patrol.json`。
- 实战回读见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/uploads-B/s05.json`。
- 上一轮 20 只整批上传见 `src/cocos/test-results/performance/android-warrior-head-batch-capacity-20261207/capacity-upload-comparison.json`。
- 无回读上传对照见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/upload-no-readback-comparison.json`。
- 移动靶样本见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/paired/patrol-comparison.json`。
- 实战样本见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/paired/s05-comparison.json`。
- 测试日志见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/project-tests.log`。
- 浏览器诊断见 `src/cocos/test-results/performance/android-warrior-head-readout-ranges-20261207/paired/graphics.json`。

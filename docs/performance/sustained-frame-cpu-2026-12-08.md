# 普通跑图与战斗的持续 CPU 开销

## 基线

基于 TapTap 0.3.116 上传包对应的玩法脚本，使用同一台 Mac、Chrome 158、Cocos Creator 3.8.8 的 Web test 产物复查北岗军寨。横屏逻辑视口 844×390，画布 1688×780，目标 60 FPS，按正常测试档运行战士走打。用于定位的 12 秒独立 V8 采样中，`GameSession.advance` 约占 293 ms，角色表现更新约 170 ms，战斗特效约 162 ms。其中玩家移动路径约 88 ms，平面角色更新约 107 ms。各数值为调用栈包含时间，可以重叠。 [基线调用栈](../../src/cocos/test-results/performance/sustained-cpu-20261208/cpu-B-844.json)

单独的六秒调用计数样本里，北岗军寨经过 6,819 次敌方步进，判断起手距离 1,639 次，涉及两组招式及移动方式。三誓阵 401 次距离检查涉及五组参数。同时观察到北岗军寨 348 次任务标记更新共读取 1,740 次地形高度，其中同一帧重复读取 1,044 次。这部分采样启用了调用计数，不用于整场 CPU 耗时判断。 [调用计数](../../src/cocos/test-results/performance/sustained-cpu-20261208/ai-and-caption.json)

## 改动

- 平面敌人与 NPC 复用最近解析出的动作片段。场内敌人引用相同时复用索引。普通待机与行走直接沿用动画时钟，攻击、受击及 Boss 所需阶段仍由原采样公式计算。 [角色呈现](../../src/cocos/assets/scripts/actors/runtime/FlatActors.ts)
- 静态招式定义以移动与站桩两种情况分别复用起手范围。移动敌人继续取第一段，站桩敌人仍检查完整招式。 [起手距离](../../src/cocos/assets/scripts/combat/common/EnemyCombat.ts)
- 任务标记为玩家和目标各采一次地形高度，同一对高度用于视线、楼层差和投影。标记原有字体和屏幕净空判断继续生效。 [任务标记](../../src/cocos/assets/scripts/journey/runtime/TaskPresence.ts)

## 角色回放

844×390 与 932×430 逻辑视口分别运行固定步回放。每种尺寸覆盖北岗军寨 420 帧、三誓阵 360 帧、奈洛斯 600 帧，共 2,760 帧有效角色样本。对照保存了每帧角色坐标、大小、朝向、帧序号、动作片段、Boss 阶段姿态和游戏事件。两版逐项一致。北岗军寨覆盖同 ID 换入新敌人引用、死亡与清退。奈洛斯用测试血线覆盖三个阶段，保留原招式输出与伤害事件。

| 用例 | 解析动作调用 | 新建的解析结果 | 敌人索引写入 |
| --- | ---: | ---: | ---: |
| 北岗军寨 | 14,616 → 7,516 | 14,616 → 30 | 7,910 → 37 |
| 三誓阵 | 11,333 → 5,997 | 11,333 → 34 | 6,120 → 0 |
| 奈洛斯 | 1,336 → 1,308 | 1,336 → 5 | 600 → 0 |

[844×390 逐帧对照](../../src/cocos/test-results/performance/sustained-cpu-20261208/actors-B-844.json) · [932×430 逐帧对照](../../src/cocos/test-results/performance/sustained-cpu-20261208/actors-B-932.json) · [奈洛斯实景](../../src/cocos/test-results/performance/sustained-cpu-20261208/actors-B-932-nailos.png)

## 出招距离与任务标记

逐项遍历 Cocos 实际加载的攻击配置。移动与站桩合计 422 组距离结果一致，每组重复查询也得到相同结果。合并版用北岗军寨、三誓阵与奈洛斯重新回放，角色快照与游戏事件继续逐帧对齐。 [合并版回放](../../src/cocos/test-results/performance/sustained-cpu-20261208/actors-B-844-combined.json)

任务标记在 844×390 与 932×430 两种横屏尺寸下，分别核对普通文字标记、隐藏状态、目标交互占位、恢复及真实 Bullet 障碍遮挡。两版的标题、距离、屏幕位置和显示状态一致。可见标记的固定回放每帧地形查询从 3 次降到 2 次。被墙挡住的用例继续隐藏。 [844×390 记录](../../src/cocos/test-results/performance/sustained-cpu-20261208/waymark-B-844.json) · [932×430 记录](../../src/cocos/test-results/performance/sustained-cpu-20261208/waymark-B-932.json) · [场景截图](../../src/cocos/test-results/performance/sustained-cpu-20261208/waymark-B-932.png)

合并版源码清单与已上传的 0.3.116 仅差上述三份业务脚本。对比用的两份 Web 构建使用字节一致的 Cocos 引擎。TypeScript、核心类型、256 项现有测试和 Web test 导出检查通过。 [构建](../../src/cocos/test-results/performance/sustained-cpu-20261208/build.json) · [现有测试](../../src/cocos/test-results/performance/sustained-cpu-20261208/tests.log)

独立调用计数复测中，北岗军寨的 1,299 次出招距离查询有 1,297 次命中缓存，三誓阵为 396 / 401 次。不同实时窗口的敌我动作数有波动。北岗军寨的任务标记地形查询稳定为 2 次/帧，对照样本为 5 次/帧，减少 60%。石桥镇本身已是每帧 2 次，两个采样一致。 [合并版调用计数](../../src/cocos/test-results/performance/sustained-cpu-20261208/ai-and-caption-candidate.json)

## 无探针走打对照

按基线、候选、候选、基线启动独立 Chrome 进程。固定 1688×780、ANGLE Metal、北岗军寨及 60 FPS 设置，每次约 16 秒。使用正常施法与战斗规则，初始生命夹具用于维持这些采样窗口。主线程使用 CDP `ThreadTicks`，Chrome 总 CPU 按本机 12 个逻辑核归一化。候选第二轮只有 46.24 FPS，低于项目 50 FPS 门槛。原始窗口保留，并独立补测得到 59.69 FPS。

| 近 60 FPS 的窗口 | 基线两次 | 候选两次 |
| --- | ---: | ---: |
| 主线程 CPU 毫秒/帧 | 6.65、6.69 | 5.82、6.55 |
| Chrome 总 CPU | 9.12%、9.16% | 9.00%、9.03% |
| 平均 FPS | 59.77、59.75 | 59.75、59.69 |
| P99 帧间隔 | 23.4、22.9 ms | 22.1、22.4 ms |
| 走打距离 | 52.90、52.09 米 | 55.97、54.08 米 |
| 命中事件 | 72、75 | 59、67 |
| 每帧绘制次数中位数 | 103、102 | 99、102 |

近 60 FPS 的四个窗口中，主线程均值 6.67 → 6.18 ms/帧，约少 7.3%。Chrome 总 CPU 均值 9.14% → 9.01%，少 0.13 个百分点。实时战斗的命中、施法和到场位置存在差异，这些短窗口只提供方向，逐路径调用数的下降由固定回放单独验证。独立网页进程仍曾出现低帧率窗口，TapTap 真机功耗和持续温升待同设备验证。玩家胶囊移动、战斗特效和 Cocos 渲染提交仍占基线的较大份额。 [交错采样](../../src/cocos/test-results/performance/sustained-cpu-20261208/abba.log) · [低帧率原始数据](../../src/cocos/test-results/performance/sustained-cpu-20261208/perf-B-2.json) · [补测原始数据](../../src/cocos/test-results/performance/sustained-cpu-20261208/perf-B-4.json)

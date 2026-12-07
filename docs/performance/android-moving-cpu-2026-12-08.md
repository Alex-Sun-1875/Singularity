# 北岗军寨移动战斗 CPU 复查

## 复查上一轮的上涨

沿用 Android 14 四核模拟器、Chrome 113、硬件 GLES、1608×768 画布及 60 FPS 设置。先用上轮射线优化前后的两份 Web test 产物，各走打 18 秒。双方观测到约 62 米移动、62 次命中、26 次敌方攻击释放，每帧绘制中位数均为 125 次。Chrome 进程族 CPU 按四核归一化从 21.39% 到 21.93%，主线程从 4.43 到 4.55 ms/帧。线程快照里，渲染主线程约从 0.325 到 0.335 核，GPU 主线程约从 0.249 到 0.257 核。增量涉及多个线程，单组短测无法确定哪项代码造成了上涨。 [无探针短测](../../src/cocos/test-results/performance/android-moving-cpu-20261208/old-vs-current-summary.json) · [线程与调用栈](../../src/cocos/test-results/performance/android-moving-cpu-20261208/attribution.json)

独立的 15 秒 V8 采样里，经过视线查询的栈样本时间约从 162 降到 32 ms，走打胶囊移动路径则从约 177 到 260 ms。主要开销在 Bullet 胶囊移动和渲染提交，包含状态绑定和上传。带采样器的窗口中 Chrome 总 CPU 的变化方向与无探针短测相反。这些数据用于定位调用成本，整场 CPU 的比较使用关闭采样器的窗口。 [旧版调用栈](../../src/cocos/test-results/performance/android-moving-cpu-20261208/moving-profile-1-O-moving.cpuprofile.json) · [射线优化版调用栈](../../src/cocos/test-results/performance/android-moving-cpu-20261208/moving-profile-2-A-moving.cpuprofile.json)

## 玩家胶囊的物理同步

玩家移动原先在每次胶囊查询前都会把整个场景同步到 Bullet。普通横屏地图已经由 `SceneBuilder.move` 在静态碰撞发生变更时同步。新实现仅在新胶囊首次移动时提交它的碰撞过滤设置，保留场景变更触发的同步，并沿用石桥镇共享场景和非平面模式的全量同步。角色胶囊仍以原有起点和位移交给 Bullet。 [玩家移动实现](../../src/cocos/assets/scripts/app/ChapterGame.ts#L196)

Web 回放覆盖北岗军寨、白桦猎场、峭壁洞窟、U1-06、石桥镇、旅店，以及返回北岗军寨。4,713 个移动样本的实际 X/Z、胶囊高度和接地状态在两版逐个相同，其中 1,864 个样本被障碍限制，1,216 个经过有高差的地面。独立地图共 3,555 次移动，原版全场同步 3,555 次，优化版只在五次场景进入后的首次移动各同步一次。两个石桥镇共享场景继续每步同步。两次进入北岗军寨后新增同样的墙，优化版均立即同步并停止在与原版相同的位置。 [胶囊移动回放和短段计时](../../src/cocos/test-results/performance/android-moving-cpu-20261208/capsule-replay.json)

北岗军寨固定输入回放的单步平均耗时中位数从 10.59 降到 9.97 微秒，包含原地形和 Bullet 胶囊调用。 [回放汇总](../../src/cocos/test-results/performance/android-moving-cpu-20261208/comparison.json)

## 改动后的 Android 对照

基线为已接入射线优化的构建。所有对比样本为 1608×768，平均帧率约 60，每场每版两轮各 18 秒。站桩沿用提高初始生命的独立夹具，走打各移约 62 米并释放 10 次技能。原顺序为优化、基线、基线、优化。有一轮基线站桩画布变为 1608×720，平均 49.02 FPS，有一轮优化走打保持画布但平均为 50.63 FPS。保留两轮记录，分别使用新浏览器会话补测同一场景后再计算接近 60 FPS 的对照。补测前的空 WebGL 检查分别为 59.69 FPS。 [原始逐轮记录](../../src/cocos/test-results/performance/android-moving-cpu-20261208/new-android-summary.json) · [基线站桩补测](../../src/cocos/test-results/performance/android-moving-cpu-20261208/retest-A-stationary-summary.json) · [优化走打补测](../../src/cocos/test-results/performance/android-moving-cpu-20261208/retest-B-moving-summary.json)

| 场景 | Chrome 总 CPU 均值，基线 → 优化 | 主线程 CPU 均值，基线 → 优化 | 平均 FPS，基线 → 优化 |
| --- | ---: | ---: | ---: |
| 站桩输出 | 21.38% → 21.89%，+0.51 个百分点 | 4.26 → 4.43 ms/帧 | 59.85 → 59.89 |
| 移动走打 | 22.10% → 22.17%，+0.07 个百分点 | 4.52 → 4.69 ms/帧 | 60.01 → 59.92 |

Chrome 总 CPU 按四核归一化。同一基线的两轮可比走打在 21.51% 和 22.70%，相差 1.19 个百分点，超过上一轮测到的 0.66 个百分点。优化版两轮走打在 22.13%–22.22%，整场 CPU 尚未测得下降。此次改动的收益已在静态碰撞同步次数和相同输入的胶囊回放中验证。TypeScript、254 项现有测试、Web test 构建以及原生 Chromium 图形检查均通过。测试结束已恢复模拟器亲和性并释放端口。 [CPU 汇总](../../src/cocos/test-results/performance/android-moving-cpu-20261208/comparison.json) · [类型检查](../../src/cocos/test-results/performance/android-moving-cpu-20261208/check.log) · [项目测试](../../src/cocos/test-results/performance/android-moving-cpu-20261208/tests.log) · [清理记录](../../src/cocos/test-results/performance/android-moving-cpu-20261208/cleanup.json)

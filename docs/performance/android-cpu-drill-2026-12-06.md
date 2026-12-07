# Android CPU 热点复查

## 同一构建的短窗口

用当前工作区新建 Cocos Creator 3.8.8 Web `test` 包，保留 WebGL 矩形 ASTC mip 上传修复。Android 14 四核模拟器运行 Chrome，画布 1608×768，目标 60 FPS，宿主 RTX 3080 用 OpenGL ES 转译。表内帧数据来自未开启 V8 Profiler 的窗口。主线程指标取 CDP `ThreadTicks` 的 `TaskDuration`，Chrome 进程及线程的用量以 Android `/proc` CPU 秒折合为核。[构建与设备信息](../../src/cocos/test-results/performance/android-cpu-drill-20261206/environment.json)

| 用例 | 窗口 | 平均 / 最低滑动 1 秒 FPS | 主线程 ms/帧 | Chrome 进程 CPU 核 | 绘制调用中位数/帧 | 最大帧间隔 ms / 超过 33.33 ms 次数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| H12 弓手走打，1 秒刷怪 | 18 秒 | 59.81 / 57 | 5.87 | 1.05 | 162 | 47.9 / 2 |
| U1-06 火法原地战斗 | 16 秒 | 59.91 / 57 | 7.36 | 1.07 | 99 | 46.5 / 2 |
| 赫拉格第三阶段 | 16 秒 | 60.01 / 59 | 4.03 | 0.80 | 94 | 28.1 / 0 |

H12 在热身中观察到实际刷新，表内窗口移动 62 米、命中 58 次。赫拉格经 Ⅰ→Ⅱ→Ⅲ 后进入采样，表内释放 11 段，玩家与 Boss 都触发 1 HP 下限并以 1 HP 结束。本轮补采用于定位 CPU，1 秒刷怪的长期覆盖及四位 Boss 的掉帧对比沿用上一轮报告。[WebGL 修复前后回归](android-webgl-mip-and-boss-atlas-2026-12-06.md)

构建日志监视在热身中记录到另一路 Creator 构建，最后一次写入先于 H12 热身结束。三个计时窗口内未观察到 Creator 构建日志写入。原生 Chromium 日志仍有 GL 错误输出限流提示。[构建日志监视](../../src/cocos/test-results/performance/android-cpu-drill-20261206/host-builds.json) · [图形日志](../../src/cocos/test-results/performance/android-cpu-drill-20261206/graphics.json)

## 火法地面投影

独立 20 秒 V8 采样中，4,266 个活跃调用栈样本里 1,434 个经过 `FireMageEffects`（33.6%），1,129 个经过 `SceneBuilder.visible`（26.5%）。两者调用栈重叠。烈焰喷流和焚焰火域均会随动画更新地面网格，地形高度与部分遮挡结果能跨帧复用。独立 6.5 秒计数窗口中，173,320 次 `visible` 调用里 147,773 次曾在前一帧或更早收到完全相同的坐标、目标类别和高度参数。重复输入未发现结果差异。该窗口还记录了 172,083 次 Bullet 射线调用，平均每帧 441 次。[火法 CPU 采样](../../src/cocos/test-results/performance/android-cpu-drill-20261206/fire-field-profile.cpuprofile) · [独立调用计数](../../src/cocos/test-results/performance/android-cpu-drill-20261206/fire-field-counts.json) · [Chrome CPU 采样说明](https://developer.chrome.com/blog/profiling-cpu)

在 U1-06 用实际地图、Bullet 碰撞体和构建内的几何生成器运行诊断原型。逐帧比对位置、UV、颜色、透明度和索引，355 帧全部一致，并覆盖了被墙遮挡的顶点。喷流用例包含扩张和转向，射线从 18,096 次降至 5,850 次（−67.7%）。两处火域用例包含扩张和冷却，射线均从 24,071 次降至 3,286 次（−86.3%）。这些是指定回放的调用数降幅，整场主线程耗时和低帧变化留待实现后 A/B/A 复测。[回放原始计数](../../src/cocos/test-results/performance/android-cpu-drill-20261206/fire-exact-projection.json) · [回放脚本](../../src/cocos/test-results/performance/android-cpu-drill-20261206/fire-projection.cjs)

优先在喷流裂缝和火域底层网格里复用高度与遮挡。缓存随单次特效持有，记录投影参数与地图碰撞版本。扩张、转向、坐标变化或物理场景更新时重算受影响的顶点，透明度和动画继续逐帧计算。保持战斗命中和世界通用射线接口的现有行为。[喷流裂缝](../../src/cocos/assets/scripts/combat/runtime/FireMageEffects.ts#L297) · [火域底层](../../src/cocos/assets/scripts/combat/runtime/FireMageEffects.ts#L358) · [世界可见性](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts#L1249)

## H12 渲染提交和游戏逻辑

H12 计时窗口里，Android `CrRendererMain` 约 0.41 核，`CrGpuMain` 约 0.33 核，`CompositorGpuTh` 约 0.10 核。独立 22 秒 V8 采样中，WebGL 状态绑定函数、`bufferSubData`、`bindVertexArray` 分别有 167、115、51 个叶样本。`bufferSubData` 的上游含模型 UBO 更新和 Cocos `Line` 动态几何。可以先对移动箭迹的光晕、主体和亮芯按材质和排序层统计绘制与上传，再验证能否合批，保留警示和投射物遮挡顺序。旧版同模拟器的 `simpleperf` 中，GPU 进程有 64.05% 样本落在 `goldfish_pipe_read_write`。该数字对应当时的模拟器 OpenGL 命令传输路径，真机渲染耗时需另测。[H12 CPU 采样](../../src/cocos/test-results/performance/android-cpu-drill-20261206/h12-stress-profile.cpuprofile) · [箭迹绘制](../../src/cocos/assets/scripts/combat/runtime/Effects.ts#L375) · [上一轮原生调用栈](android-full-0.3.110-2026-12-06.md#cpu-调用栈与渲染提交)

游戏侧有 757 / 3,445 个活跃样本经过 `GameSession`（22.0%），其中怪物步进所在模块有 285 个栈样本，重点包括 `step` 和 `moveToward`。短计数窗口约每帧 35 次物理射线、12 次移动碰撞查询；完全相同的可见性跨帧输入只占 0.9%。先检查同一模拟步的追击、战斗接敌和视觉查询重复，以及射线前的距离筛选。保持遮挡检查和移动碰撞的等价性。[怪物追击与寻路](../../src/cocos/assets/scripts/combat/common/EnemyCombat.ts#L290) · [战斗接敌](../../src/cocos/assets/scripts/core/GameSession.ts#L539) · [独立调用计数](../../src/cocos/test-results/performance/android-cpu-drill-20261206/h12-stress-counts.json)

## 赫拉格第三阶段

独立 20 秒 V8 采样中，`HragEffects` 占 228 / 2,218 个活跃栈样本，`BossGroundEffects.grid` 占 68 个叶样本，`BossGroundMesh.end` 只出现于 1 个活跃栈样本。若后续需要进一步压 CPU，可先验证固定地面特效的高度与遮挡复用，保留随招式增长或移动的采样。整套动态 Mesh 上传改造的优先级靠后。[赫拉格 CPU 采样](../../src/cocos/test-results/performance/android-cpu-drill-20261206/hrag-phase-iii-profile.cpuprofile)

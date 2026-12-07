# 20 个持续移动目标的火法地面贴花 CPU 复测

## 热点

沿用普通怪短名称合批后的 Web 构建。Android 14 四核模拟器上，20 个靶子沿固定路线持续移动，玩家按固定路线边走边施放火法技能。画布为 1608×768，帧率上限为 60，图形后端采用宿主 OpenGL ES 转译。定位阶段与无 profiler 的前后计时分开采集。

19 秒定位采样中，2,765 个非空闲 V8 样本有 340 个经过 `SceneBuilder.visible`，其中火法减速贴花 `slow`、`slit` 和 `stamp` 所在调用链共出现 298 个样本。两个计数有交集。其他值得继续定位的路径包括怪物表现的 `FlatActors`（187 个调用栈样本），以及 `bufferSubData`（87 个叶节点样本）。[V8 原始采样](../../src/cocos/test-results/performance/android-moving-feedback-20261207/patrol/patrol-profile.cpuprofile.json)

短贴花先按自身覆盖范围和射线起点查询已同步的静态场景碰撞体。确认覆盖区域为空时跳过逐顶点射线，继续逐点采样地形高度和落差。碰撞范围相交、碰撞体状态无法确认，或处于共享场景碰撞的石桥镇时，沿用逐点查询。实测包均包含相同的 WebGL mip 修复和短名称合批。编译产物的 477 个玩法模块只有 `FireMageEffects`、`Effects`、`SceneBuilder` 和 `StonebridgeBlock` 存在差异。

## 遮挡和地形回放

方格靶场、白桦猎场（S05）、双裂采坑（U2-01）合计 842 帧。逐帧哈希覆盖发往渲染器的网格坐标、UV、RGBA 和索引。包含连续移动的减速贴花、接近真实碰撞盒边缘的贴花、运行时新增墙体和切回共享场景的逐点查询。所有帧的哈希一致，包括 30,117 个透明遮挡顶点。实时加入的墙改变了相邻帧的遮挡结果，两包的结果一致。

| 回放 | 前后原生射线数 | 对比帧数 |
| --- | ---: | ---: |
| 三张地图的开阔区域移动贴花 | 428,142 → 0 | 396 |
| 两张实景地图的墙边 | 49,280 → 47,828 | 320 |
| 三张地图加墙与回退 | 5,544 → 3,960 | 126 |

[逐帧哈希和射线计数](../../src/cocos/test-results/performance/android-moving-feedback-20261207/stamp-geometry.json)

另在优化包用一段人工抬高 1.8 米的地形验证落差裁切。开阔区域启用和关闭射线跳过时，45 个顶点的颜色一致，落差一侧的 15 个顶点均被裁为透明。[落差检查](../../src/cocos/test-results/performance/android-moving-feedback-20261207/patrol-optimized/slope-mask-check.json)

## 20 个目标同时移动

按原包、优化包、优化包、原包各测 24 秒。两组玩法指纹相同，均释放 18 次技能，玩家分别移动约 112 米。共有 5,711 个可比较的绘制帧，每个都记录到全部 20 个目标同时移动。两组分别产生 758 和 754 次命中。窗口内没有记录到页面异常、Chromium 图形错误或 Creator 构建日志写入。

| 指标 | 原包 | 优化包 |
| --- | ---: | ---: |
| 主线程 CPU / 绘制帧 | 5.34 ms | 4.86 ms |
| Chrome 进程族 CPU | 1.109 核 | 1.076 核 |
| Chrome 进程族 CPU / 绘制帧 | 18.66 ms | 18.05 ms |
| FPS | 59.39 | 59.61 |
| 帧间隔 P99 | 26.2 ms | 24.0 ms |
| 帧间隔超过 33.33 ms | 10 | 5 |
| 帧间隔超过 50 ms | 1 | 0 |
| 每帧绘制调用中位数 | 139 | 139 |

两个优化包窗口分别为 4.95 和 4.78 ms/帧，两个原包窗口分别为 5.27 和 5.42 ms/帧。合计主线程省 0.48 ms/帧（9.0%），Chrome 进程族每秒累计 CPU 降 2.9%。两组 Chrome 图形进程主线程均约为 0.278 核。长帧计数来自各组约 48 秒的采样。[逐轮数据](../../src/cocos/test-results/performance/android-moving-feedback-20261207/paired/summary.json) · [汇总数据](../../src/cocos/test-results/performance/android-moving-feedback-20261207/paired/comparison.json)

## 白桦猎场 20 怪实战

使用实景地图原有地形和碰撞，保留敌人追击、出招、命中和受击。双方初始生命值提高以保持场上 20 只怪，两组均释放 14 次技能，玩家各移动约 93 米。原包和优化包记录到 62 和 64 次怪物出招。仍采用原包、优化包、优化包、原包的顺序，每轮 20 秒，窗口内没有记录到页面异常、Chromium 图形错误或 Creator 构建日志写入。

| 指标 | 原包 | 优化包 |
| --- | ---: | ---: |
| 主线程 CPU / 绘制帧 | 6.11 ms | 5.78 ms |
| Chrome 进程族 CPU | 1.199 核 | 1.203 核 |
| Chrome 进程族 CPU / 绘制帧 | 21.58 ms | 20.86 ms |
| FPS | 55.56 | 57.65 |
| 帧间隔 P99 | 34.1 ms | 31.7 ms |
| 帧间隔超过 33.33 ms | 36 | 14 |
| 帧间隔超过 50 ms | 5 | 2 |
| 每帧绘制调用中位数 | 176 | 176 |

主线程汇总省 0.34 ms/帧（5.5%）。每秒 Chrome 进程族 CPU 基本持平。原包两个窗口的 FPS 分别为 52.61 和 58.50，优化包两轮为 57.19 和 58.11。首轮原包出现 27 个长帧，其余三轮分别为 9、5、9。长帧降幅属于本轮观测值，波动仍需通过更多窗口和 TapTap 真机长跑复核。[逐轮数据](../../src/cocos/test-results/performance/android-moving-feedback-20261207/real-map-paired/summary.json) · [汇总数据](../../src/cocos/test-results/performance/android-moving-feedback-20261207/real-map-paired/comparison.json)

## 剩余热点

在相同移动靶脚本下独立录制优化包的 19 秒 V8 profile。经过 `SceneBuilder.visible` 的非空闲样本份额由 340/2,765 降至 118/2,258，减速贴花 `stamp` 经过的样本由 298 降至 20。样本数用于定位，CPU 降幅采用上面的无 profiler 对照。

优化包仍有 169 个调用栈样本经过 `EnemyCombatFeedback`，其中 `update` 占 156 个，画面投影占 30 个。`FlatActors` 有 106 个调用栈样本。`bufferSubData` 有 67 个叶节点样本，Cocos 渲染状态绑定有 62 个。后续优先隔离血条和名称在持续移动时的屏幕投影与节点更新，再按调用栈拆分动态缓冲上传来自哪些网格。两组的 139 和 176 次绘制提交中位数均维持原有水平。[优化包 V8 原始采样](../../src/cocos/test-results/performance/android-moving-feedback-20261207/patrol-optimized/patrol-profile.cpuprofile.json)

两份 Web `test` 构建、项目类型检查和现有 253 项测试通过。采样采用 Android 模拟器内的 Chrome。TapTap 客户端的持续功耗、温升和降频仍待用真机复测。已恢复模拟器 CPU 亲和性和测试前蓝牙状态，撤销两个测试端口并关闭本轮模拟器和服务。[测试日志](../../src/cocos/test-results/performance/android-moving-feedback-20261207/project-tests.log) · [环境清理记录](../../src/cocos/test-results/performance/android-moving-feedback-20261207/cleanup.json)

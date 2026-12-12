# 画外角色与帧内 CPU 开销复测

## 功能回归

在 macOS 26.3 的 Chrome 158 Web 预览中，用 844×390 和 932×430 两种横屏尺寸各回放 420 帧北岗军寨雷法战斗。回放每 30 帧切换镜头位置，包含转镜、连续移位和动作推进。每种尺寸对照每帧玩家与敌人位置、血量、敌人阶段、战斗事件和可见怪物的动作、朝向、图集帧及尺寸。两个版本使用同一份不透明小地图图集。两种尺寸的可见表现和战斗结果逐项一致。候选版本每种尺寸记录到 65 次角色回镜，最多有 16 只普通怪同时跳过画外表现更新。具名首领及复杂角色素材继续走原有表现路径。

| 回放指标 | 改动前 | 改动后 |
| --- | ---: | ---: |
| 420 帧普通怪表现刷新次数，每种尺寸 | 7,980 | 2,310 |
| 80 帧交互提示 HUD 遮挡检查次数 | 375 | 35 |
| 80 帧特殊任务提示写入次数 | 80 | 3 |
| 固定重复查询回放的原始地形采样次数 | 576 | 144 |

普通怪表现刷新在回放中减少 71.1%。交互提示验证覆盖镜头变化、目标内容变化、自动战斗按钮展开、语言变化和提示隐藏后恢复。雷法固定回放对照了 84 帧的电弧顶点、颜色、UV、索引、包围盒及手部挂点，输出一致。70 帧沿用了上一次提交的 UV 和索引数组。两份 TypeScript 检查和现有 256 项测试通过，两种尺寸无网页错误。 [回放日志](../../src/cocos/test-results/performance/offscreen-cpu-20261208/verify-B.log) · [844×390 实景](../../src/cocos/test-results/performance/offscreen-cpu-20261208/scene-B-844.png) · [932×430 实景](../../src/cocos/test-results/performance/offscreen-cpu-20261208/scene-B-932.png)

## 整场 CPU 对照

在 MacBookPro16,1 上以 844×390 逻辑视口和 1688×780 画布跑北岗军寨 20 级雷法走打，按原版、改动版、改动版、原版分别启动 Chrome。每段预热后采 18 秒，各释放 8 次技能，移动 66.7–70.6 米，每段最低一秒绘制帧率均为 57 FPS。

| 指标 | 第一对 原版 → 改动版 | 第二对 原版 → 改动版 |
| --- | ---: | ---: |
| 平均 FPS | 59.87 → 59.97 | 59.87 → 59.82 |
| P99 帧间隔 | 20.3 → 20.6 ms | 20.0 → 20.1 ms |
| 主线程 CPU | 5.22 → 6.91 ms/帧 | 4.91 → 4.73 ms/帧 |
| 浏览器各进程 CPU 合计，按 12 逻辑核归一 | 8.09% → 9.19% | 7.19% → 7.13% |
| 每帧绘制次数中位数 | 77 → 77 | 77 → 77 |

两组 CPU 对照方向不同。专项回放确认减少了画外表现刷新，整场 CPU 收益还需在 TapTap 同设备、同路线和同画质下验证。 [四段原始采样](../../src/cocos/test-results/performance/offscreen-cpu-20261208/ab.log)

石桥镇驻足的首次候选样本为 46.82 FPS，P99 为 33.8 ms。用独立浏览器进程各补采 18 秒，原版与改动版分别为 59.93、59.64 FPS，P99 为 20.1、20.0 ms。主线程 CPU 分别为 5.24、4.92 ms/帧，浏览器进程总 CPU 分别为 8.98%、9.20%。驻足复测保留两种 CPU 口径供后续对照。 [首次采样](../../src/cocos/test-results/performance/offscreen-cpu-20261208/town-baseline.json) · [独立进程复测](../../src/cocos/test-results/performance/offscreen-cpu-20261208/town-ab.log)

## 剩余 CPU 热点

- **画外怪的头顶信息。** 北岗军寨雷法走打采了 346 个绘制帧。血条、名称和战斗文字共请求 7,098 次投影，其中 5,536 次（78.0%）来自已延后绘制、且头顶投影最终被拒绝的角色。可以复用画外判断，给血条和名称保留独立的画边余量，再核对回镜首帧、伤害飘字和死亡淡出。同一窗口 11,122 次高度查询实际触发 6,480 次地形采样。 [北岗军寨计数](../../src/cocos/test-results/performance/offscreen-cpu-20261208/thunder-counts.json) · [头顶信息更新](../../src/cocos/assets/scripts/combat/runtime/EnemyCombatFeedback.ts#L392)
- **城镇动态点光重复提交。** 石桥镇驻足的 264 帧渲染记录中，动态点光每帧额外绘制主角与装备 16 次，重绘 37,766 个三角形。采样场景有一处炉火和四处烛光使用点光。先单灯核对受光范围，验证光照范围裁剪与减少受光子网格能省多少提交。用靠近火源、昼夜切换和进出室内的回放检查光照。 [城镇渲染通道](../../src/cocos/test-results/performance/offscreen-cpu-20261208/town-render.json) · [点光池](../../src/cocos/assets/scripts/world/runtime/EnvironmentPresentation.ts#L17)
- **驻足时的任务标记与法术挂点。** 城镇 339 个绘制帧里任务标记只呈现一种状态。约 10 秒的独立调用栈中，任务标记更新累计 54 ms，含子调用。可用玩家与目标位置、相机、HUD 布局和遮挡版本作为更新条件。同一计数窗口，法术挂点回调在 339 帧均无待处理施法或弹道，可以在读取手部矩阵前返回。 [城镇计数](../../src/cocos/test-results/performance/offscreen-cpu-20261208/town-counts.json) · [城镇调用栈](../../src/cocos/test-results/performance/offscreen-cpu-20261208/town-profile.json) · [施法挂点](../../src/cocos/assets/scripts/combat/runtime/Effects.ts#L60)

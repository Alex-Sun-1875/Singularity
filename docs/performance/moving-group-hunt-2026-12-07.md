# 北岗军寨移动刷群怪性能分析

使用 0.3.113 校色后的网页预览、Cocos Creator 3.8.8，Mac Chrome ANGLE Metal / Intel UHD 630。逻辑横屏 844×390，实际画布 1688×780，目标 60 FPS。采用北岗军寨 H12 的 17 级弓手 W07 夹具，关闭游戏自动挂机，沿正常输入路径移动、选敌、普攻和施放技能。场景有 19 个敌人，采样时主角 18 米内最多有 8 只活怪。保留小地图迷雾、画质、战斗、掉落和刷新规则。

## 连续走打基线

120 秒实际移动 411.54 米，记录 245 条命中、69 条技能释放、130 条敌人攻击释放和 6 条击败事件。角色保持可玩状态。猎群自然刷新需从击败起等待 5 分钟，且受出生点距离限制。本窗口覆盖多怪追击、施法、击败与掉落。

| 指标 | 120 秒走打 |
| --- | ---: |
| 平均 FPS / 最低滑动 1 秒 FPS | 59.94 / 56 |
| 帧时间 P95 / P99 | 18.40 / 19.90 ms |
| 全帧绘制 / 三角形中位数 | 128 / 98,232 |
| 主线程 CPU 时间 | 5.73 ms/帧 |
| Chrome 进程族 CPU | 0.91 个核心当量，按 12 个逻辑核归一化为 7.58% |
| Cocos 纹理分配 | 180.69 → 182.00 MiB |
| Cocos 图形缓冲 | 11.13 → 11.17 MiB |

基线未启用 CPU 或堆分配分析器。主线程时间取 Chrome DevTools 的 TaskDuration，Chrome 进程族 CPU 为各进程的 CPU 时间差。 [基线和逐帧记录](../../src/cocos/test-results/performance/group-hunt-20261207/baseline-BOW-120-hunt-1796645914263/)

同地图同入口的驻足对照中，角色持续受到敌人攻击。用正常血瓶再测后，截取驻足和走打都存活的前 9 秒，绘制中位数为 126 → 130 次/帧。驻足完整窗口后来进入死亡状态，整段 CPU 不做差值比较。 [驻足逐帧](../../src/cocos/test-results/performance/group-hunt-20261207/baseline-BOW-16-idle-potions-1796648003896/)

## 渲染与 GPU

走打中用 WebGL2 查询独立采样，整帧 GPU 时间中位数 11.81 ms、P95 13.08 ms，共 97 个有效查询。另一段走打按渲染阶段采样，世界正向渲染中位数 6.34 ms、HUD 4.22 ms、世界阴影 2.84 ms。分阶段和全帧来自不同窗口，查询期间帧率低于常规基线，各阶段中位数不相加。 [GPU 查询数据](../../src/cocos/test-results/performance/group-hunt-20261207/gpu-BOW-12-hunt-1796646353459/report.json)

独立交战快照中 HUD 约 60 次、世界正向绘制约 65 次、世界阴影约 11 次。世界正向绘制里识别出约 17 次普通怪表现、17 次主角模型和 8 次战斗特效。阴影主要来自主角模型及装备。 [按阶段和节点的绘制计数](../../src/cocos/test-results/performance/group-hunt-20261207/trace-BOW-24-hunt-1796646117365/render-census.json)

冻结同一个交战画面，保持镜头和玩法状态一致，每次只隐藏一类渲染，再恢复全量。各行 GPU 数字取约 4 秒窗口的中位数，正常画面的重复测量范围为 10.24–10.47 ms。

| 暂时隐藏的部分 | 每帧绘制数量 | 与前后恢复窗口平均值相比的 GPU 时间 |
| --- | ---: | ---: |
| 怪物头顶血条、文字和战斗飘字 | 130 → 107 | 减约 0.48 ms |
| 世界战斗特效 | 130 → 121 | 减约 0.48 ms |
| 实时阴影 | 130 → 118 | 减约 0.13 ms |

关阴影减少约 3.38 万三角形，整帧 GPU 差值仍在常态波动范围内。头顶界面与战斗特效各有约 0.5 ms 的可见差值，适合作为保留画面下的优化目标。 [冻结画面及恢复记录](../../src/cocos/test-results/performance/group-hunt-20261207/isolate-BOW-4-hunt-1796646522389/)

## 世界地表着色优化

在冻结的 H12 交战画面里临时隐藏各类世界渲染。地表约减 0.52 ms；地面接触装饰少 7,632 个三角形，GPU 时间仍在常态波动内；隐藏普通怪表现少 16 次绘制，约减 0.24 ms。 [地表及世界物件拆测](../../src/cocos/test-results/performance/group-hunt-20261207/world-isolate-BOW-4-hunt-1796649715273/report.json)

将平铺坐标和纹理扰动相位放在顶点阶段插值，纹理扰动的非线性计算仍在像素阶段完成。日间地表省去洞窟专用的脱色和有色反光计算。北岗军寨 H12、石桥镇 S01、峭壁洞窟 S17 的同机位地表截图中，最大 RGB 通道差均为 1/255。洞窟的独立着色分支确认已编译和渲染。TypeScript、核心类型及 250 项现有检查通过。 [同机位画面及着色器](../../src/cocos/test-results/performance/group-hunt-20261207/ground-qa-BOW-1-hunt-1796650173145/) · [着色实现](../../src/cocos/assets/resources/flat2d/terrain-v1/painted-ground-v3.effect)

同一 WebGL2 上下文、1688×780 全屏、相同贴图和参数，单独交替绘制旧版和新版地表着色器。单次全屏绘制的 GPU 中位耗时从 0.88 降至 0.76 ms，约 14%。北岗军寨用弓手按旧、新、新、旧顺序走打，四轮在整帧采样窗口各移动约 34.4 米，世界正向阶段中位数的两轮范围为旧版 5.51–5.75、新版 5.31–5.77 ms。整帧 GPU 时间范围也有重叠。当前确认着色器局部收益和画面一致性，整场收益与真机温升另测。 [交替走打数据](../../src/cocos/test-results/performance/group-hunt-20261207/ground-comparison-1796650078710/report.json) · [着色器对照](../../src/cocos/test-results/performance/group-hunt-20261207/ground-comparison-1796650078710/shader-only.json)

## 场景火焰与普通怪着色

场景火焰采用 Cocos 粒子视锥剔除，镜头外停止渲染提交，粒子继续模拟。给灯笼、蜡烛和火盆的粒子包围盒留出余量。H12 交战快照里火焰绘制从 6 次降到 1 次，整帧绘制从 129 次降到 124 次。实测火焰离开镜头、返回、移动到新光源以及停用后重启。可见状态下火焰正常提交，镜头外仍有粒子，点光源一直启用。 [火焰实现](../../src/cocos/assets/scripts/world/runtime/EnvironmentPresentation.ts) · [Cocos 粒子剔除接口](https://docs.cocos.com/creator/3.8/api/en/class/ParticleSystem?id=name)

普通怪材质把主光方向、高光半角与主光颜色的固定计算移到顶点阶段，每个像素继续按原有法线和纹理采样计算明暗。H12 的 5 套普通怪图集在固定动作帧下逐像素一致，截图分辨率为 844×390。TypeScript、核心类型、250 项现有检查及网页预览构建通过。 [材质实现](../../src/cocos/assets/resources/materials/enemy-relief.effect) · [绘制计数、换位检查与截图对照](../../src/cocos/test-results/performance/group-hunt-20261207/world-effects-comparison-1796652706749/report.json)

北岗军寨按旧、新、新、旧各走打 14 秒，每轮移动 47.69–47.95 米、释放 8 次技能。两轮的统计范围如下。

| 指标 | 旧版 | 新版 |
| --- | ---: | ---: |
| 全帧绘制中位数 | 131–132 次 | 126–127 次 |
| 环境火焰提交中位数 | 6 次 | 1 次 |
| 主线程 CPU | 8.42–9.37 ms/帧 | 8.47–9.36 ms/帧 |
| Chrome 进程族 CPU，按 12 个逻辑核归一化 | 11.58%–12.09% | 11.86%–12.35% |
| 帧时间 P99 | 23.6–25.7 ms | 25.0–35.2 ms |

绘制数量稳定减少。主线程耗时范围重叠，新版一轮长帧增多，整场 CPU 和帧时间的改善尚未验证。单次冻结快照的 GPU 中位数为 11.57 → 12.75 ms，两版冻结时的镜头位置相差约 0.5 米，该窗口记录仅用于观察。单独在同一 WebGL2 上下文交替绘制新旧怪物材质，240×240 和 780×780 两档的中位耗时差都小于 1%。当前确认火焰提交减少和材质画面对等，真机温升待测。 [四轮走打及冻结快照](../../src/cocos/test-results/performance/group-hunt-20261207/world-effects-comparison-1796652706749/report.json) · [怪物材质单独采样](../../src/cocos/test-results/performance/group-hunt-20261207/world-effects-comparison-1796652706749/shader-only.json)

## CPU 与内存归因

- 走打的独立方法探针中，每帧渲染管线提交约 0.80 ms，UI 遍历与合批约 0.50 ms，玩法逻辑约 0.68 ms，角色表现约 0.39 ms，战斗特效更新约 0.28 ms。玩法逻辑中敌人 AI 和攻击约 0.25 ms。方法计时包含其子调用，嵌套项不相加。24 秒 CPU 栈采样中，WebGL 的两种缓冲上传函数共占约 521 ms 的叶子样本时间，分布在渲染常量、UI 缓冲、模型及特效的更新路径。 [CPU 与堆分配源文件统计](../../src/cocos/test-results/performance/group-hunt-20261207/trace-BOW-24-hunt-1796646117365/analysis.json)
- 平均每帧约 26 次可见性查询和 20 次物理射线。射线主要见于敌人追击和攻击、交战判断、部分弹道和特效。输入夹具决定何时攻击时也会查询目标视线，计数包含这部分。现有 SceneBuilder.visible 有按帧缓存，适合进一步查缓存未命中的请求和调用者。单独的移动碰撞约 0.05 ms/帧。 [移动和视线实现](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts)
- 15 秒独立堆分配采样中，主要临时分配来自 SceneBuilder 的可见性和 Bullet 桥接，其次是 Effects、GameSession、FlatActors 和 EnemyCombatFeedback。采样包含随后回收的对象。两分钟基线中 JS 堆最高观测约 170 MiB，回收后降到约 80 MiB，结束约 86 MiB。图形分配累计增加约 1.35 MiB。 [内存时间序列](../../src/cocos/test-results/performance/group-hunt-20261207/baseline-BOW-120-hunt-1796645914263/report.json)
- 网页图形常驻量以纹理为主。识别到的怪物图集约 34.72 MiB，灰烬喷囊兽和棘犬图集各 6 MiB。网页纹理分配与 TapTap 的 ASTC 真机占用分别验收。 [纹理资产数据](../../src/cocos/test-results/performance/group-hunt-20261207/trace-BOW-24-hunt-1796646117365/render-census.json)

优先验证群怪血条与战斗文字的提交、短命特效的动态缓冲、以及视线查询的重复调用和临时分配。整个世界通道负担较大，可另按实际可见的场景与角色图层做剥离对照。手机温升、功耗、GPU 时间和跨自然刷新周期的内存留存需要同负载真机验证。

[原始采样脚本、帧数据、CPU profile、GPU 查询和截图](../../src/cocos/test-results/performance/group-hunt-20261207/)。

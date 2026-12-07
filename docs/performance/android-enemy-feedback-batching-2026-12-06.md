# 安卓群怪头顶文字合批

## 实现

普通小怪的短名称与相邻的血量数字复用 Cocos 的 `CHAR` 字形图集。保留原节点树的顺序，血条底、受击延迟条、名称、血量、飘字依旧按原顺序提交。补偿逐字缓存附加的描边边距，维持短名称的基线和占宽。过长、复杂字形、图集容量不足或字符未完整生成时使用原来的整行布局。首领、精英、特殊称号和濒死渐隐沿用原路径。新增名称字形有单独预算，血量数字和 HUD 的其他文字继续共享原图集。[头顶反馈实现](../../src/cocos/assets/scripts/combat/runtime/EnemyCombatFeedback.ts) · [Cocos 3.8 文字缓存](https://docs.cocos.com/creator/3.8/manual/en/ui-system/components/editor/label.html) · [Cocos 2D 合批规则](https://docs.cocos.com/creator/3.8/manual/en/ui-system/components/engine/ui-batch.html)

## 20 怪复测条件

Android 14 四核模拟器、Chrome、1608×768 画布、60 FPS、宿主 OpenGL ES 转译。复用「群怪实战」的 20 只近战怪、盾兵和远程怪，默认火法按固定路线走打。夹具提高双方初始生命以固定在场数量，继续运行实际 AI、攻击、受击和技能。两份包均为 Cocos Creator 3.8.8 Web `test` 档，采用同一 WebGL mip 修复和 Legacy Forward 渲染器。两份主脚本的 477 个模块中只有 `EnemyCombatFeedback` 不同。[上一轮头顶反馈定位](android-horde-cpu-2026-12-06.md)

## 画面与边界核对

冻结同一套 20 怪编队和多档血量后对照实际 Android 画面。20 个头顶标记的名称、数字、血量比例、锚点、颜色和节点顺序完全一致。检查截图中的名称基线和密集重叠区，逐字抗锯齿与整行绘制存在细微差异。走对应反馈入口验证暴击、受到伤害与 MISS 的内容、位置和显示状态，结果一致。补测濒死渐隐时零血量条的透明度，两包一致。切换英文后，存活的 19 个长名称使用原整行布局。[画面数据](../../src/cocos/test-results/performance/android-enemy-feedback-20261206/visual-final/visual.json) · [头顶局部对照](../../src/cocos/test-results/performance/android-enemy-feedback-20261206/visual-final/crowd-comparison.png)

同一冻结画面的 10 帧里每帧均由 152 次绘制降到 132 次，和 20 个已入图集名称逐个合批的预期一致。两份构建及项目类型检查通过，现有 253 项测试全部通过。[项目测试日志](../../src/cocos/test-results/performance/android-enemy-feedback-20261206/project-tests.log)

## 实际走打对照

按原包、优化包、优化包、原包各测 24 秒，各组汇总约 48 秒。实际玩法指纹一致。两组全程保持 20 只存活、平均约 19.3 只处于非待机状态，均移动约 112 米并释放 18 次技能。敌人出招数为 78 和 76 次。采样期间未记录 Creator 构建日志写入、页面异常或 Chromium 图形错误。[逐轮报告](../../src/cocos/test-results/performance/android-enemy-feedback-20261206/paired/summary.json) · [汇总](../../src/cocos/test-results/performance/android-enemy-feedback-20261206/paired/comparison.json)

| 指标 | 合批前 | 合批后 |
| --- | ---: | ---: |
| 绘制调用中位数/帧 | 167 | 147 |
| 页面主线程 CPU ms/帧 | 5.62 | 5.28 |
| Chrome 进程族 CPU 核 | 1.150 | 1.094 |
| Chrome 图形提交主线程 CPU 核 | 0.301 | 0.282 |
| 平均 FPS | 59.54 | 59.35 |
| 超过 33.33 ms 的帧间隔 | 8 | 3 |
| 超过 50 ms 的帧间隔 | 1 | 0 |
| P99 帧间隔 ms | 26.8 | 27.3 |

每轮均稳定少 20 次绘制调用（12.0%）。主线程按帧加权平均少 0.34 ms（6.1%），Chrome 进程族 CPU 平均少 4.8%，两个优化包窗口的主线程和进程族用量均低于两次原包。长帧样本较少，P99 持平附近。这里的图形提交线程指标按 CPU 时间统计，实际 TapTap 手机的温升和长时间降频仍待单独测量。

## 持续移动靶子补测

复用相同的两个 Web 构建。测试脚本让靶场的 20 个目标按同一组交叉椭圆路线持续移动，玩家仍按原路线走打、使用真实技能和伤害反馈。靶子采用预设轨迹，测试夹具接管其追击。按原包、优化包、优化包、原包各测 24 秒。排除每轮没有前一帧可比的首帧，其余 5,388 个采样绘制帧均观察到 20 个靶子同时位移。两包均释放 18 次技能，记录到的命中事件分别为 705 和 708 次。[逐轮数据](../../src/cocos/test-results/performance/android-moving-targets-20261206/summary.json) · [汇总](../../src/cocos/test-results/performance/android-moving-targets-20261206/comparison.json)

| 指标 | 合批前 | 合批后 |
| --- | ---: | ---: |
| 绘制调用中位数/帧 | 159 | 139 |
| 页面主线程 CPU ms/帧 | 5.14 | 5.32 |
| Chrome 进程族 CPU 核 | 1.076 | 0.978 |
| 平均 FPS | 59.16 | 53.11 |
| 超过 33.33 ms 的帧间隔 | 4 | 169 |
| P99 帧间隔 ms | 28.2 | 35.9 |

逐帧合批效果仍为少 20 次绘制。此组样本中，优化包每秒绘制帧数也更少；Chrome 进程族按绘制帧折算的累计 CPU 从约 18.2 ms 升至 18.4 ms。观察到的每秒 CPU 降幅与帧率变化同时出现。窗口内未记录 Creator 构建日志写入、页面异常或 Chromium 图形错误。[采样记录](../../src/cocos/test-results/performance/android-moving-targets-20261206/host-builds.json)

另按 12 个相同轨迹时点对照画面，共核对 240 次头顶锚点。渲染节点与锚点一致，前后最大锚点偏移为 0；名称、血量、颜色、绘制顺序和可见飘字一致。最密时有 44 对相近血条，仍复核了相同的叠放顺序。[移动跟随校验](../../src/cocos/test-results/performance/android-moving-targets-20261206/following/checks.json) · [重叠画面对照](../../src/cocos/test-results/performance/android-moving-targets-20261206/following/moving-comparison.png)

为独立复核较大的帧率差，同一优化包页面继续使用同样的施法与移动脚本，按开启、关闭、关闭、开启顺序切换名称合批，各测 18 秒。关闭时通过诊断钩子使普通名称走整行布局。此对照的平均帧率为关闭 53.80、开启 53.10，未复现两份构建间约 6 FPS 的差距。开启后绘制仍由 159 降至 139，主线程由 5.12 升至 5.28 ms/帧，超过 33.33 ms 的帧间隔由 27 增至 38。关闭、开启各有 569、607 次命中，技能释放为 14、13 次，实际战斗开销仍有一定差异。当前结果确认移动跟随及绘制降幅，尚未确认持续移动时的 CPU 或帧率收益。[同页开关复测](../../src/cocos/test-results/performance/android-moving-targets-20261206/toggle/comparison.json)

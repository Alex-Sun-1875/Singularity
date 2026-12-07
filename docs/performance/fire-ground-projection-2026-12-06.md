# 烈焰喷流与焚焰火域地面投影缓存

两项技能按特效记录复用已缓存的世界坐标、地面高度和遮挡结果。烈焰喷流覆盖前摇预警、裂缝和地面喷口辉光，焚焰火域覆盖底层网格。起点、中心、角度、尺寸、展开进度或场景碰撞版本改变时，重算对应投影。颜色、透明度、混帧与升腾仍随动画更新。战斗逻辑继续使用原有世界查询。[火法特效](../../src/cocos/assets/scripts/combat/runtime/FireMageEffects.ts) · [碰撞版本](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts#L1244)

## Android 复测环境

以两个重新构建的 Cocos Creator 3.8.8 Web `test` 包做对照。前后包共 477 个游戏模块，仅 `Effects`、`FireMageEffects`、`NativeSkillVfx` 和 `SceneBuilder` 的相关模块发生变化。两包使用相同的 WebGL 矩形 ASTC mip 修复和 Legacy Forward 渲染路径。设备为 Android 14 四核模拟器，宿主 RTX 3080 OpenGL ES 转译，Chrome 画布 1608×768、目标 60 FPS。复用 `oath-stationary-FIR` 用例，U1-06、15 级火法原地实际战斗，使用同样的技能轮转和受击、补给规则。以 CDP `ThreadTicks` 计页面主线程任务 CPU，帧间隔来自 Cocos `EVENT_AFTER_DRAW`。计时期间关闭 V8 采样。[原 CPU 诊断](android-cpu-drill-2026-12-06.md) · [逐轮数据与构建哈希](../../src/cocos/test-results/performance/fire-ground-projection-20261206/frame-comparison.json)

## 主线程与长帧

主对比采用宿主稳定的四个窗口，顺序为优化前、优化后、优化后、优化前，每包各约 48 秒。两包均释放 21 次技能，喷流覆盖 1,954 / 1,942 个绘制帧，火域覆盖 1,422 / 1,420 个绘制帧。逐帧加权主线程 CPU 下降 1.72 ms（26.6%）。[主对比汇总](../../src/cocos/test-results/performance/fire-ground-projection-20261206/rollups-selected.json)

| 指标 | 优化前 | 优化后 |
| --- | ---: | ---: |
| 主线程 CPU ms/绘制帧 | 6.48 | 4.76 |
| Chrome 进程族 CPU 核 | 0.99 | 0.88 |
| 平均 FPS | 59.84 | 59.72 |
| P95 / P99 帧间隔 ms | 19.3 / 21.5 | 19.1 / 23.7 |
| 超过 25 ms | 14 帧 | 25 帧 |
| 超过 33.33 ms | 2 帧 | 0 帧 |
| 超过 50 ms | 0 帧 | 0 帧 |
| 最大帧间隔 ms | 43.3 | 32.7 |

主线程开销在两个优化窗口都低于两次原包。超过 33.33 ms 的长帧样本很少，P99 和超过 25 ms 的帧有所增加，这组对比支持 CPU 降幅，帧间隔的整体改善仍待更长窗口验证。完整六轮数据含两个与另一路宿主 Creator 进程活动重叠的窗口。分别在优化后和优化前记录到 707.6 ms、431.4 ms 峰值，这两个窗口留在原始结果中。Android TapTap 真机仍需独立验收。[完整六轮汇总](../../src/cocos/test-results/performance/fire-ground-projection-20261206/rollups.json) · [宿主进程记录](../../src/cocos/test-results/performance/fire-ground-projection-20261206/host-creator.jsonl)

## 遮挡复核

在两份构建各自运行同样的 U1-06 确定性回放，逐帧比对地面与空中特效网格的位置、UV、颜色、透明度及索引。全部 350 帧的原始缓冲区 SHA-256 一致。回放覆盖喷流预警展开、持续喷流、脉冲、转向、重叠火域、扩张和冷却。额外在已经缓存的固定范围中插入碰撞体，插入当帧两包都产生了相同的遮挡变化。[逐组回放结果](../../src/cocos/test-results/performance/fire-ground-projection-20261206/geometry-comparison.json)

| 独立几何回放 | 原包 Bullet 射线 | 优化包 Bullet 射线 | 几何差异帧 |
| --- | ---: | ---: | ---: |
| 喷流预警与持续喷流 | 34,376 | 9,585 | 0 / 120 |
| 火域扩张、重叠与冷却 | 51,828 | 10,118 | 0 / 144 |
| 固定喷流和火域中途加入碰撞 | 43,508 | 1,436 | 0 / 86 |

项目类型检查通过，现有 253 项测试全部通过。两个 Web 测试包均正常构建，采样日志未记录页面异常或 Chromium 图形错误。[图形及页面日志](../../src/cocos/test-results/performance/fire-ground-projection-20261206/graphics.json)

## 内存补测

仍用上述两份构建和 U1-06 原地火法用例，交错执行 A/B/B/A。每轮重启模拟器中的 Chrome，在进入战斗后约 6、11、16、21 秒取快照。每包 8 个读数。Chrome 进程族按 `/proc/*/smaps_rollup` 汇总 PSS，页面用 CDP `Runtime.getHeapUsage` 读取已用堆，图形分配取 Cocos 运行统计。采样期间沿用正常垃圾回收。[原始快照](../../src/cocos/test-results/performance/fire-ground-projection-20261206/memory-samples.json) · [汇总](../../src/cocos/test-results/performance/fire-ground-projection-20261206/memory-summary.json)

| 内存指标（MiB） | 优化前中位数（范围） | 优化后中位数（范围） |
| --- | ---: | ---: |
| Chrome 进程族 PSS | 458.5（445.4–478.9） | 452.9（446.7–467.8） |
| 页面 JS 已用堆 | 70.9（64.0–80.9） | 66.8（59.4–75.1） |
| Cocos 纹理分配 | 184.32（184.32–184.43） | 184.32（184.32–184.43） |
| Cocos 缓冲分配 | 10.93（10.92–10.94） | 10.93（10.92–10.94） |

两个优化包窗口中，活跃特效持有的投影 `Float64Array` 峰值都为 24,640 字节（24.1 KiB），对应最多 3 个活跃特效记录和 8 个投影数组。该数字只计投影数组的有效数据。Chrome PSS 的两次原包运行中位数相差 10.4 MiB，超过前后包中位数的 5.6 MiB 差值。实测 PSS 和已用堆的范围重叠，当前短窗口支持缓存额外用量为 KiB 量级的结论。

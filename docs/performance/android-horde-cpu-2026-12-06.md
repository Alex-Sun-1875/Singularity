# Android 群怪实战 CPU 复测

## 场景与口径

使用 `test` 档实际技能靶场的「群怪实战」，按 5、10、20 只近战怪、盾兵和远程怪分档。沿固定小圈走打，使用默认火法、正常 AI、碰撞、技能输入和受击效果。夹具提高双方初始生命以稳定同屏数量，普通游戏数据和伤害规则照常。另以同一 20 怪编成在 S05 实景地图走打，覆盖有障碍和更多场景绘制的情况。[采集脚本](../../src/cocos/test-results/performance/android-horde-cpu-20261206/run.cjs)

Android 14 四核模拟器、Chrome、画布 1608×768、60 FPS、宿主 OpenGL ES 转译。页面主线程取 CDP `ThreadTicks` 的任务时间，Chrome 进程与线程取 Android `/proc` 的 CPU 时间，换算等效核数。预算窗口关闭 V8 采样，另开窗口定位调用栈。模拟器 Android Thermal HAL 只提供测试温度读数，TapTap 真机温升与长时降频仍需设备采样。[设备与构建环境](../../src/cocos/test-results/performance/android-horde-cpu-20261206/environment.json)

## 热点

宿主无并行构建的原包复跑中，怪数增加时绘制提交和主线程开销一起上升。5、10 怪各记录 16 秒；20 怪汇总两轮各 24 秒的波形，仍处于相同靶场和画布。首次摸底中出现 580–1,704 ms 停顿，覆盖另一路 Creator 构建活动，独立保留该批原始窗口。[复跑逐轮结果](../../src/cocos/test-results/performance/android-horde-cpu-20261206/paired/summary.json) · [首次摸底宿主记录](../../src/cocos/test-results/performance/android-horde-cpu-20261206/host-builds.json)

| 存活怪数 | 主线程 ms/帧 | Chrome CPU 核 | 绘制调用中位数/帧 | 平均 FPS |
| --- | ---: | ---: | ---: | ---: |
| 5 | 3.82 | 0.74 | 87 | 59.96 |
| 10 | 3.92 | 0.77 | 113 | 60.02 |
| 20 | 4.88 | 0.89 | 166–167 | 59.65 |

原包 20 怪独立 V8 窗口保留 20 只存活、平均 19.27 只处于非待机状态，记录到 31 次敌人出招和 7 次技能释放。2,512 个活跃样本中，`GameSession` 出现 643 次，`SceneBuilder.visible` 344 次，`GameSession.enemyStep` 208 次，`SceneBuilder.move` 85 次。火法 `slow → slit → stamp` 有 153 个重叠样本，成群减速时仍会额外刷新地面贴花投影。样本是可重叠的调用栈计数。[20 怪 CPU Profile](../../src/cocos/test-results/performance/android-horde-cpu-20261206/hotspots/profile-20.cpuprofile.json)

WebGL 状态提交和缓冲更新也出现在叶节点，WebGL 状态绑定函数有 74 个叶样本，`bufferSubData` 有 58 个。同期 S05 实景地图以 20 怪走打 16 秒，主线程 5.34 ms/帧、Chrome 进程族约 1.06 核、每帧中位绘制 195 次、平均 59.35 FPS。[S05 原包复核](../../src/cocos/test-results/performance/android-horde-cpu-20261206/hotspots/real-map-20.json)

## 改动

- 移动碰撞只取 `x/z`，减少用整份敌人状态构造临时坐标的开销。能确定一步完成的短位移直接走单步，其余位移沿用原碰撞分段。[移动碰撞](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts#L1246)
- 接敌判定在怪物已进入追击且处于威胁距离内时直接返回。原规则下这样的怪物已满足接敌条件，因而可省去重复可见性查询。[接敌判定](../../src/cocos/assets/scripts/core/GameSession.ts#L510)
- 传统怪物与配置化怪物复用攻击名额检查。可出招时才扫描队列，任一上限用尽即退出。全场 3 槽、同群同时 2 次攻击的限制沿用原规则。[攻击名额](../../src/cocos/assets/scripts/combat/common/EnemyCombat.ts)

## 20 怪交错对照

前后 Web 包只有 `EnemyCombat`、`GameSession`、`SceneBuilder` 三个游戏模块不同，已加载玩法指纹相同。按原包、优化包、优化包、原包各测 24 秒。双方均保持 20 怪存活、实际走打约 112 米、释放 18 次技能、玩家受击 6 次。敌人出招计数为 79 次和 75 次。两个计时窗口组都没有 Creator 构建日志写入或页面错误。[逐组汇总](../../src/cocos/test-results/performance/android-horde-cpu-20261206/paired/comparison.json)

| 指标 | 优化前 | 优化后 |
| --- | ---: | ---: |
| 页面主线程 CPU ms/帧 | 4.88 | 4.69 |
| Chrome 进程族 CPU 核 | 0.89 | 0.86 |
| Chrome 图形提交主线程 `CrGpuMain` 核 | 0.275 | 0.275 |
| 平均 FPS | 59.65 | 59.52 |
| 超过 33.33 ms 的帧间隔 | 3 | 5 |
| P99 帧间隔 ms | 25.4 | 25.1 |

观察均值主线程每帧少 0.19 ms（3.9%），Chrome 进程 CPU 少约 3.0%。两次原包本身相差 0.33 ms/帧，短窗口的结果支持继续观察这项小改动。实际绘制次数、图形提交线程用量和帧率基本一致。项目类型检查和 253 项现有测试全部通过。[测试日志](../../src/cocos/test-results/performance/android-horde-cpu-20261206/project-tests.log)

固定输入回放分别覆盖靶场传统怪与 H12 模板配置怪，各 20 只、1,800 步。优化前后的出招、命中、位置和状态摘要逐项一致，两组均观察到最多 3 个攻击槽同时占用。传统怪的世界可见性查询从 76,689 次降到 51,171 次，配置怪从 94,857 次降到 69,143 次。另以 S05 实景碰撞执行 4,000 个移动样本，含 768 个受阻样本，前后返回坐标完全一致。[确定性回放](../../src/cocos/test-results/performance/android-horde-cpu-20261206/replay-check.json)

## 渲染拆分

用同一个原包对 20 怪做四个独立 13 秒窗口。临时停止对应视觉层，继续运行 AI、伤害、技能和输入。采样结束恢复视觉层，排查脚本仅供诊断。[渲染拆分原始数据](../../src/cocos/test-results/performance/android-horde-cpu-20261206/render-probes/summary.json)

| 条件 | 主线程 ms/帧 | Chrome CPU 核 | 绘制调用中位数/帧 |
| --- | ---: | ---: | ---: |
| 正常视觉，首尾两个窗口 | 4.56–5.05 | 0.87–0.95 | 166 |
| 停止绘制头顶反馈层 | 4.47 | 0.85 | 106 |
| 停止火法减速贴花视觉 | 4.72 | 0.99 | 166 |

头顶反馈层贡献约 60 次绘制调用，应优先验证名称、血条和飘字的批次能否合并，并核对重叠排序与颜色。慢速贴花有射线采样热点，但单独停绘没有给出持续 CPU 降幅。原包和优化包的 `CrGpuMain` 用量接近，本轮游戏侧改动对这部分开销影响有限。

# 12 月 6 日 0.3.110 到 0.3.117 的累计 CPU 对照

12 月 6 日北岗军寨原始报告使用 Android 14 四核模拟器和 1608×768 的画布。当天另有 iPhone 14 Pro 的 0.3.108 奈洛斯原地战斗采样。两份记录保留各自的平台和统计范围。此次在一台 Mac 上重新导出 0.3.110，以便和 0.3.117 直接对照。 [前天北岗军寨记录](android-h12-0.3.110-2026-12-06.md) · [前天 iPhone 记录](iphone14pro-current-cpu-0.3.108-2026-12-06.md)

0.3.110 使用提交 `03e2087e`。其 473 份源文件与归档 TapTap 包的 `source-after.json` 逐文件 SHA-256 完全一致。独立工作树以正常玩法的 Web test 档导出。0.3.117 沿用今天测试的 `concept-2d-visible-feedback`，两版使用各自的有效资源。 [历史源码哈希清单](../../src/out/taptap/0.3.110/logs/source-after.json) · [重建日志](../../src/cocos/test-results/performance/cumulative-cpu-20261208/dec06-build.log)

在同一台 MacBookPro16,1、Chrome 158、ANGLE Metal、1688×780 画布和 60 FPS 设置下，交错启动独立浏览器进程。每段预热后记录约 16 秒。北岗军寨用 17 级弓手 W07 走打，石桥镇用 16 级战士 W01 驻足。按宿主 12 个逻辑核归一化 Chrome 进程族总 CPU，主线程 CPU 按实际绘制帧数归一化。 [逐项哈希核对](../../src/cocos/test-results/performance/dec06-cumulative-cpu-20261208/source-audit.json) · [本轮采样](../../src/cocos/test-results/performance/dec06-cumulative-cpu-20261208/compare.log)

| 场景 | Chrome 总 CPU，前天版 → 最新版 | 相对降幅 | 主线程 CPU | 平均 FPS | 两轮每帧绘制中位数的均值 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 北岗军寨弓手走打 | 11.06% → 6.78% | 38.7% | 8.89 → 4.98 ms/帧 | 59.92 → 59.93 | 141 → 119.5 |
| 石桥镇驻足 | 10.84% → 9.14% | 15.6% | 6.11 → 5.13 ms/帧 | 58.97 → 59.51 | 132 → 107 |
| 两个场景等时加权 | 10.95% → 7.96% | 27.3% | | | |

北岗军寨每个有效窗口实际移动 54.38–54.71 米并释放 9 次技能。旧版敌方攻击释放两轮各 20 次，最新版各 19 次。进程族总 CPU 的两轮范围为 10.98%–11.13% 和 5.37%–8.19%。石桥镇对应范围为 10.48%–11.19% 和 7.95%–10.33%。保留最低一秒低于 50 FPS 的三个观察窗口，以及石桥镇 Chrome 增建进程后缺少起始 CPU 计数的窗口，其余用于表格的场景每版各有两段。最后一次驻足补测使用 4.5 秒预热。所有有效样本无网页错误。两场景等时降幅约 2.99 个百分点，TapTap 真机累计 CPU 降幅待对应测量。 [逐窗口汇总](../../src/cocos/test-results/performance/dec06-cumulative-cpu-20261208/summary.json) · [独立补测](../../src/cocos/test-results/performance/dec06-cumulative-cpu-20261208/retest.log) · [驻足补测](../../src/cocos/test-results/performance/dec06-cumulative-cpu-20261208/retest-process.log)

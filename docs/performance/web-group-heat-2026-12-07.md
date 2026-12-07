# 群怪站桩与走打的 Web 性能复测

## 视线查询

普通怪追击、攻击、弹道和部分特效使用同一个视线入口。沿用地面贴花已有的 2 米静态障碍格，将视线投影到地面。只有能确认整段视线周围无障碍时才跳过 Bullet 射线。遇到占用格、较大查询范围或未登记的活动碰撞体时，继续执行原有射线。石桥镇街道及同场景的室内区域沿用原路径。新增障碍在下一次查询前同步物理、重建索引并清空当帧视线缓存。 [视线与障碍索引](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts)

在 932×430 网页视口进入 H12 北岗军寨、S05 白桦猎场、S13 旧石场、S17 峭壁洞窟、S01 石桥镇和 S01-T1 旅店，再返回 H12。19,327 个查询均与直接调用 Bullet 一致，覆盖短距离、零长度、擦边、NPC 肩部高度和显式高度。在两次进入 H12 后均用同一对端点复验，原本畅通的视线加入障碍后立即变为遮挡。石桥镇与旅店均未启用静态索引。 [逐地图计数与加墙验证](../../src/cocos/test-results/performance/web-group-heat-20261207/visibility-final.json)

第一份候选构建在单独回放中有效，经正常场景重建后则一直回退到 Bullet。Cocos 在帧末销毁旧节点，重建期间旧碰撞体仍可能参与查询。最终构建在卸载时立即停用旧场景根节点，正常进入狩猎场后实测索引生效。 [第一份候选实战记录](../../src/cocos/test-results/performance/web-group-heat-20261207/profile-summary.json) · [最终实战记录](../../src/cocos/test-results/performance/web-group-heat-20261207/verified-profile-summary.json)

## 对照环境

使用 Windows 11、i9-12900KF、RTX 3080、Chrome 158.0.8127.108（ANGLE D3D11）和 Cocos Creator 3.8.8 的 Web test 导出。基线从本轮开工的源码重新构建。Chrome 模拟 844×390 横屏，DPR 2，实际画布 1688×780，游戏设置 60 FPS。每轮从独立浏览器进程进入 H12，用同一个 17 级弓手和相同路线或站位。走打使用现有采样入口的移动、选敌、普攻和技能输入。站桩使用同一入口的攻击输入，夹具初始生命提高到十二倍以覆盖连续怪物出招，仍结算实际受击、击退和伤害。测试使用隔离的内存会话。

## 实战射线与回放

射线计数来自两版各自独立的 16 秒定位窗口，整场 CPU 比较时关闭计数和 V8 profiler。两种场景均有 19 只活怪，主角 18 米内最多有 8 只。站桩每轮释放 10 次技能并触发 33–34 次怪物出招。走打实际移动约 55 米，释放 10 次技能并触发 19–20 次怪物出招。 [基线站桩](../../src/cocos/test-results/performance/web-group-heat-20261207/profile-1-A-stationary.json) · [基线走打](../../src/cocos/test-results/performance/web-group-heat-20261207/profile-1-A-moving.json) · [最终版两场景](../../src/cocos/test-results/performance/web-group-heat-20261207/verified-profile-summary.json)

| 16 秒实战 | 原生射线／帧，基线 → 优化 | 降幅 |
| --- | ---: | ---: |
| 站桩输出 | 13.23 → 1.00 | 92% |
| 移动走打 | 15.23 → 0.98 | 94% |

用相同的 180 帧输入回放真实战斗记录。站桩的 3,152 个请求和走打的 3,754 个请求在两版间逐个得到相同结果。基线实发 2,634 与 2,768 条原生射线，优化版两种场景均为 180 条。两轮各九次已预热的回放里，单次查询平均耗时的中位数，站桩从 0.865 降至 0.093 微秒，走打从 0.757 降至 0.087 微秒。 [同输入回放](../../src/cocos/test-results/performance/web-group-heat-20261207/sight-timing-final.json)

## 整场 CPU 与帧时间

按优化版、基线、基线、优化版的顺序，每轮每场景测 15 秒。走打四轮各移动约 51 米、各释放 9 次技能，19 只怪持续在场，怪物攻击释放 18–21 次。站桩各释放 9 次技能，怪物出招 31–32 次。性能计时期间均无页面错误。 [整场逐轮汇总](../../src/cocos/test-results/performance/web-group-heat-20261207/verified-compare-summary.json)

| 场景 | 平均 FPS，基线 → 优化 | 帧间隔 P99，基线 → 优化 | 主线程 CPU／绘制帧，基线 → 优化 |
| --- | ---: | ---: | ---: |
| 站桩输出 | 56.81–56.84 → 56.90–56.97 | 20.1–20.2 → 19.7–20.0 ms | 2.55–2.70 → 2.55–2.61 ms |
| 移动走打 | 55.91–56.93 → 56.83–56.88 | 19.5–19.7 → 19.3–19.8 ms | 2.66–2.83 → 2.92–3.02 ms |

站桩整场 CPU 范围有重叠，走打两轮优化版主线程读数均更高。绘制中位数仍为每帧约 125–128 次。原版走打有一个最低滑动 1 秒帧率为 42 FPS 的窗口，保留在原始数据中。已确认的收益集中在视线查询。综合 CPU、功耗和持续温升需要各自测量。

单独使用 WebGL2 GPU 计时查询，两版每场各测约 11 秒。站桩 GPU 中位耗时 2.94 → 2.95 ms（各 79 个有效查询），走打 3.15 → 3.26 ms（各 78 个有效查询）。这两组 GPU 样本仍在相近范围，走打 P95 分别为 17.36 与 17.21 ms。 [GPU 原始样本及逐轮汇总](../../src/cocos/test-results/performance/web-group-heat-20261207/verified-gpu-summary.json)

最终版在同一 H12 夹具连续走打 90 秒，移动 308.22 米、释放 51 次技能、触发 106 次敌方攻击、出现 285 次命中及 4 次击败。平均 56.73 FPS，最低滑动 1 秒 52 FPS，帧间隔 P99 为 19.6 ms。角色保持可玩，窗口内无页面错误。90 秒窗口未覆盖自然刷新周期。 [连续走打、帧数据和图形分配](../../src/cocos/test-results/performance/web-group-heat-20261207/verified-sustain-1-B-moving.json)

最终源码通过 TypeScript 和 254 项现有测试，Cocos Web test 构建通过编译档位及渲染管线校验。目标手机的 TapTap 功耗、温升与降频仍待真机采样。 [类型检查](../../src/cocos/test-results/performance/web-group-heat-20261207/check-final.log) · [项目测试](../../src/cocos/test-results/performance/web-group-heat-20261207/tests-final.log)

## 2026-12-08 Android 模拟器复测

ADB 未枚举到真机，使用本机专用四核 Android 14 x86_64 模拟器。两份 Web test 构建沿用桌面对照的同一产物，Chrome 113.0.5672.136 经 RTX 3080 硬件 GLES 转译。游戏画布为 1608×768，60 FPS 设置，Cocos 使用移动端渲染分支。空 WebGL 样本为 60 FPS，当前 Android Chrome 未提供 WebGL2 GPU 计时扩展。首轮尝试为 1072×560 内部画布，调回模拟器原始显示规格后重新跑完整对照。 [环境记录](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-compare-environment.json) · [空画布检查](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-compare-empty-webgl.json)

仍用北岗军寨 17 级弓手，沿用桌面站桩生命夹具。基线、优化、优化、基线各测一轮，每轮分别记录 15 秒站桩和 15 秒走打。四轮走打都移动约 51 米、释放 8 次技能、触发 19 次敌方攻击。两种场景均有 19 只活怪，主角 18 米内最多有 8 只。 [逐轮帧时间、CPU 和 Chrome 进程族 PSS](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-compare-summary.json)

| 场景 | 平均 FPS，基线 → 优化 | 主线程 CPU／帧，基线 → 优化 | Chrome 进程族峰值 PSS，基线 → 优化 |
| --- | ---: | ---: | ---: |
| 站桩输出 | 58.37–60.00 → 59.96–59.97 | 3.38–4.16 → 3.46–3.81 ms | 494–526 → 498–503 MB |
| 移动走打 | 59.80–60.01 → 59.98–60.00 | 3.83–3.90 → 3.78–4.14 ms | 498–501 → 511–521 MB |

优化版四轮的最低滑动 1 秒帧率为 59 FPS。基线一轮站桩在 1 秒窗口内降到 37 FPS，原始样本保留。两版的主线程时间范围有重叠，走打新版的 PSS 观测值略高，本轮未验证到整场 CPU 降幅。没有观察到页面或 Android Chromium 图形错误。 [低帧窗口](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-compare-4-A-stationary.json) · [原生图形与构建干扰检查](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-compare-checks.json)

另外各跑 11 秒带射线计数的实战窗口。站桩每帧原生射线从 13.75 降到 1.00，走打从 15.24 降到 0.97。两版分别获得 24 次站桩敌方出招和 15 次走打敌方出招，走打距离均约 37 米。带探针的原版站桩平均 48.69 FPS，该窗口用于观察射线调用。按每 100 次视线请求统计，站桩原生射线从 76.1 降到 6.2，走打从 73.2 降到 4.6。 [射线诊断原始汇总](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-rays-summary.json)

优化版连续走打 60 秒，移动 205 米、释放 33 次技能、产生 209 次命中并击败 2 只怪。平均 59.94 FPS，最低滑动 1 秒 57 FPS，P99 为 20.7 ms，Chrome 进程族峰值 PSS 为 517 MB。全程角色存活，无页面或原生图形错误。模拟器结束后恢复宿主亲和性，撤销两个测试端口并关闭模拟器。TapTap 客户端及手机温升仍待真机验证。 [连续走打原始数据](../../src/cocos/test-results/performance/android-group-heat-20261208/android-display-sustain-1-B-moving.json) · [环境清理记录](../../src/cocos/test-results/performance/android-group-heat-20261208/cleanup.json)

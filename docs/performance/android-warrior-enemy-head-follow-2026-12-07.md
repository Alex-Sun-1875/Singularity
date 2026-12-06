# 默认战士 20 怪头顶反馈性能复测

## 改动与测试环境

怪物名称、血条和血量数字继续共用同一个头顶节点。复用同帧的头顶投影和已经定位的血条槽位，减少回收、占用及显示时的重复查询。头顶处于视口内时直接定位，只有在上下边缘才投影脚底，以保留原有的部分可见判断。角色图集按朝向复用待机帧提供的头顶高度，实时读取怪物和镜头的变换。血量条只在透明度、状态或位置变化时写入对应节点，飘字的避让复用已计算的名称和数值宽度。

Android 14 四核模拟器的 Chrome Web `test` 构建，Cocos Creator 3.8.8 Legacy Forward，固定 1608×768 游戏画布和 60 FPS 上限。两份包均包含 WebGL mip 修复及前一轮火法贴花优化，477 个玩法模块中只有 `Actors`、`ChapterGame`、`EnemyCombatFeedback`、`FlatActors` 和 `Player3DActors` 存在差异。

通过游戏的职业配置入口切换到默认战士和 W01，保持战士的默认四个主动技能。沿用 20 个目标持续移动的固定路线，以及白桦猎场的 20 怪编成和原有 AI。两组都用隔离靶场的战斗会话提高初始生命值，维持 20 只在场。按原包、优化包、优化包、原包采样，每个场景每轮 24 秒。CPU 计时使用 CDP 主线程 CPU 时钟，Chrome 整体用量来自 Android 进程累计 CPU。正式计时窗口关闭 JS profiler 和投影计数。

## 20 个持续移动目标

两包各释放 20 次技能，命中数分别为 484 和 482，玩家移动约 116 米。除每轮第一帧外，其余 5,736 个采样绘制帧全部记录到 20 个目标同时移动。

| 指标 | 原包 | 优化包 |
| --- | ---: | ---: |
| 主线程 CPU / 绘制帧 | 3.286 ms | 3.236 ms |
| Chrome 进程族 CPU | 0.699 核 | 0.690 核 |
| 平均 FPS | 59.82 | 59.73 |
| 帧间隔 P99 | 20.9 ms | 21.2 ms |
| 帧间隔超过 33.33 ms | 2 | 2 |
| 帧间隔超过 50 ms | 0 | 0 |

主线程汇总省 0.05 ms/帧（1.5%）。单轮结果有交叠，长帧数量持平。

## 白桦猎场 20 怪实战

两包各释放 20 次技能，玩家分别移动约 113 米。怪物分别出招 75、72 次，均造成 6 次玩家受击。两包分别记录到 1,040、1,015 次命中。

| 指标 | 原包 | 优化包 |
| --- | ---: | ---: |
| 主线程 CPU / 绘制帧 | 4.414 ms | 4.186 ms |
| Chrome 进程族 CPU | 0.921 核 | 0.884 核 |
| 平均 FPS | 59.14 | 59.06 |
| 帧间隔 P99 | 27.9 ms | 27.8 ms |
| 帧间隔超过 33.33 ms | 12 | 10 |
| 帧间隔超过 50 ms | 5 | 4 |

主线程汇总省 0.23 ms/帧（5.2%），Chrome 进程族 CPU 下降 3.9%。原包两个窗口为 4.16 和 4.67 ms/帧，优化包为 4.31 和 4.06 ms/帧。长帧计数和整体 CPU 降幅随窗口波动。两场景均未记录到页面异常、Chromium 图形错误或 Creator 构建日志写入。

## 头顶位置和重叠顺序

在靶场和白桦猎场各回放 16 个相同的移动时点。先更新相机矩阵，再记录实际绘制节点的信息。累计核对 634 个头顶标记，前后最大锚点偏移为 0，名称和数字的相对位置、血量比例、颜色及节点绘制顺序一致。密集处分别记录到最多 41 和 72 对重叠标记。边缘部分可见、离开后重入、见底后淡出和目标重现均通过，现有飘字的遮挡避让也一致。

同一回放中，靶场原生相机投影调用由 649 次降至 326 次，白桦猎场由 647 次降至 381 次。另以移动和伤害反馈脚本单独计时，从独立的 180 帧窗口取预热后的中位数，头顶反馈更新在靶场由 0.063 降至 0.045 ms/次，在白桦猎场由 0.075 降至 0.044 ms/次。两场景的前后截图均检查了密集重叠区，方格靶场的对应裁切逐像素一致。

两份 Web 测试构建、TypeScript 检查和现有 253 项测试通过。数据来自 Android 模拟器的 Chrome，TapTap 真机的长时功耗和温升待测。已恢复测试前蓝牙状态和原 CPU 亲和性，撤销两个 ADB 转发并关闭本轮服务和模拟器。

## 本地采样文件

- 汇总数据见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/paired/patrol-comparison.json`。
- 实战汇总见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/paired/s05-comparison.json`。
- 全部逐轮数据见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/paired/summary.json`。
- 跟随和投影原始记录见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/following/checks.json`。
- 方格靶场截图见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/following/TRAINING-comparison.png`。
- 白桦猎场截图见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/following/S05-comparison.png`。
- 项目测试日志见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/project-tests.log`。
- 环境清理记录见 `src/cocos/test-results/performance/android-warrior-head-follow-20261207/cleanup.json`。

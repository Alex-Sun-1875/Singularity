# 石桥镇驻足 HUD 分组与字形合批

## 采样条件

MacBookPro16,1、macOS 26.3、Chrome 158、ANGLE Metal / Intel UHD 630。使用 0.3.117 的左上状态区合批 Web 预览。HUD、主循环、小地图及其相关界面脚本与 0.3.120 TapTap 打包快照一致。两份源码清单的差异只有生成的版本信息与主线 Boss 数据。固定石桥镇 S01 出生点 (0, −12)、16 级战士，无移动或战斗。844×390 逻辑视口实际画布为 1688×780，目标 60 FPS。预览启动时打开图片缓存清理并核对动态图集关闭。 [分组探针](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/probe.cjs)

## 按区域定位

每个 CPU 开关窗口 12 秒，前后恢复相同机位。引擎绘制计数由单独一轮探针采集。左侧合计人物状态区、任务栏与摇杆，右上包含小地图和周边入口。

| 临时诊断 | HUD 绘制 / 帧 | 整帧绘制 | UI 渲染组件遍历 / 帧 |
| --- | ---: | ---: | ---: |
| 原画面 | 35 | 108 | 99 |
| 跳过 HUD 主更新函数 | 35 | 108 | 99 |
| 隐藏左侧三组 | 24 | 97 | 76 |
| 隐藏右下战斗按钮组 | 31 | 104 | 67 |
| 隐藏右上小地图与入口 | 21 | 94 | 68 |
| 隐藏整个 HUD | 0 | 73 | 0 |

右上组少 14 次绘制的那一段维持约 60 FPS，主线程 **4.18 ms/帧**，两侧基线为 **3.94、3.84 ms/帧**。这次隐藏右上组未观察到主线程 CPU 下降。全关 HUD 和随后恢复的窗口分别约 53 与 50 FPS。整轮 Chrome 总 CPU 基线在 4.90% 至 9.80% 之间变化，因此保留原始数据与绘制归因，CPU 降幅留待同档帧率下复测。 [CPU 窗口](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/main-cpu.json) · [按节点绘制统计](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/main-render.json)

另跑两个 5 秒窗口计时，HUD 主更新函数为 0.134–0.180 ms/帧，包含的小地图更新为 0.018–0.023 ms/帧。引擎全部 UI 的逐帧遍历、合批为 0.540–0.782 ms/帧，随后上传缓冲为 0.064–0.079 ms/帧。方法计时含探针开销，小地图用时属于 HUD 主更新。 [方法计时](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/hud-method-timings.json)

## 原位试做

保持单 Canvas 与原节点位置，在运行时把罗盘 N/E/S/W 从独立位图改为 Cocos CHAR 字形缓存。用同一方法另试任务栏，并恢复各 Label 原有缓存。两种横屏的提交结果一致。

| 方案 | HUD 绘制 / 帧 | 整帧绘制 |
| --- | ---: | ---: |
| 原版与恢复后 | 35 | 108 |
| 只合批四个罗盘字母 | 32 | 105 |
| 只合批任务栏文字 | 33 | 106 |
| 两者一起 | 30 | 103 |

罗盘改动保留了四个字母的字号与节点布局，截图差异集中在字形笔画。任务栏 CHAR 方案改变了任务标题和进度文字的实际字号，保留为成本对照。建议先验证罗盘字形合批，再处理任务栏的字体和长文本。当前结果来自临时网页注入，运行时代码保持原样，TapTap 真机的显示与 CPU 待测。 [844×390 对照](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/glyphs-render.json) · [932×430 对照](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/glyphs-932-render.json) · [截图差异](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/glyph-pixels.json)

## 罗盘合批 CPU 复测

在相同 844×390 视口和石桥镇机位，先预热两种字形缓存，随后按原版、合批、原版交替采七个 12 秒窗口。整帧绘制稳定为 108 → 105，两个较稳对照均维持约 60 FPS。表中原版取每次合批前后基线均值，Chrome 总 CPU 按 12 个逻辑核归一。首个原版的 CPU 为 10.55%，与首个恢复窗口的 6.95% 相差较大，包含这两段的第一组仅保留原始读数。

| 对照 | 主线程 CPU，原版 → 合批 | Chrome 总 CPU，原版 → 合批 |
| --- | ---: | ---: |
| 第二组 | 4.17 → 3.97 ms/帧 | 7.04% → 6.42% |
| 第三组 | 4.39 → 4.25 ms/帧 | 7.54% → 7.15% |

第二、三组的主线程差值约 0.14–0.19 ms/帧。第三组合批窗口比相邻的前一原版窗口略高。单独计时的 UI 合批函数两组结果方向不同。当前网页样本显示可能有小幅收益，幅度仍受基线波动影响。探针已恢复，TapTap 真机待测。 [七个 CPU 窗口](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/compass-cpu-results.json) · [方法计时](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/compass-cpu-methods.json) · [探针恢复](../../src/cocos/test-results/performance/hud-layer-opportunities-20261209/compass-cpu-restored.json)

## 单 Canvas 与多 Canvas 对照

沿用同一网页构建、石桥镇夹具和静态图集设置。原版使用一个 Canvas 和原罗盘文字。单 Canvas 方案只合批四个罗盘字母。多 Canvas 方案使用相同的字形合批，将人物状态区、小地图及周边入口、七个战斗按钮及角标移入三个并列的 Canvas，任务栏、弹窗和其余 UI 留在原 Canvas。两种方案共用现有 UI 相机，四个渲染根同帧提交。 [可恢复的对照探针](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/compare.cjs)

| 方案 | 启用的 Canvas | HUD 绘制 / 帧 | 整帧绘制 / 帧 | UI 渲染组件遍历 / 帧 |
| --- | ---: | ---: | ---: | ---: |
| 原版 | 1 | 35 | 108 | 99 |
| 单 Canvas + 罗盘合批 | 1 | 32 | 105 | 99 |
| 多 Canvas + 罗盘合批 | 4 | 32 | 105 | 99 |

数据在 844×390 和 932×430 两种横屏一致。单 Canvas 与多 Canvas 之间，人物状态区、小地图、技能区的截图像素一致，触控坐标一致。两宽度均用真实触摸打开人物页和地图，并触发普攻和技能的按下路径。932×430 还确认地图页拦住了底层普攻输入。 [844×390 绘制](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/check-844-visuals.json) · [844×390 触控](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/check-844-interactions.json) · [932×430 绘制和触控](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/verify-all-932-interactions.json) · [像素对照](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/pixel-comparison.json)

每段 CPU 采样 12 秒。表内取单 Canvas 与两次分 Canvas 相邻的中间窗口，并列两次分 Canvas 的均值。两侧单 Canvas 窗口含短时掉帧或预热波动，全部保留在原始记录。932×430 的 Mac 网页在约 46 FPS 下运行，帧率设置仍为 60 FPS。CPU 比较在各自分辨率内进行。

| 逻辑视口 | 实测 FPS | 单 Canvas 主线程 | 多 Canvas 主线程 | Chrome 总 CPU，单 → 多 |
| --- | ---: | ---: | ---: | ---: |
| 844×390 | 约 60 | 3.70 ms/帧 | 3.74 ms/帧 | 7.52% → 7.56% |
| 932×430 | 约 46 | 6.46 ms/帧 | 6.38 ms/帧 | 8.27% → 8.09% |

拆 Canvas 的差值方向随视口变化，主线程均值差在 0.1 ms/帧以内。保留单 Canvas 即可获得相同的绘制次数，且沿用现有尺寸适配和触控层级。试验已恢复节点父级、绘制顺序与字形缓存，运行时源码与已打包快照一致。结果覆盖固定横屏的网页驻足，真机与战斗 CPU 需另测。 [844×390 CPU](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/cpu-844-cpu.json) · [932×430 CPU](../../src/cocos/test-results/performance/hud-canvas-comparison-20261209/verify-all-932-cpu.json)

## 罗盘合批接入与小地图缓存试做

已在单 Canvas 布局中把罗盘四个 Label 切为 Cocos 字形缓存。保留原节点、字号、方位投影和地图热区。研发变更已登记。 [实现](../../src/cocos/assets/scripts/navigation/runtime/MiniMap.ts#L96)

试验中使用 Cocos RenderTexture 在单独一帧缓存小地图的圆形窗口，包含地图、迷雾和标记。完成后关闭离屏相机，以一个 Sprite 显示缓存，罗盘边框、方位字母和周边入口继续由原 UI 相机绘制。驻足夹具下，844×390 和 932×430 的 HUD 绘制均为 **32 → 26**，整帧 **105 → 99**，遍历 UI 组件 **99 → 86**。静态截图最大通道差 3/255，恢复后与初始截图一致。两种尺寸下均可触摸小地图打开日志地图并返回。 [844×390 原始计数](../../src/cocos/test-results/performance/hud-render-cache-20261209/check-844-visuals.json) · [932×430 原始计数](../../src/cocos/test-results/performance/hud-render-cache-20261209/check-932-visuals.json) · [截图像素比较](../../src/cocos/test-results/performance/hud-render-cache-20261209/pixel-checks.json)

日志地图使用透明底幕，截图中窗口周边仍可见场景与 HUD。保留完整背景绘制可维持这张画面的边缘内容。缓存试验的离屏目标为 241×241 或 265×265 像素。实际接入需在地图中心、镜头方向、标记、迷雾或尺寸改变时恢复实时显示，待画面稳定后再重建缓存。现有原型验证固定机位的复用阶段，移动与真机另测。 [日志地图截图](../../src/cocos/test-results/performance/hud-render-cache-20261209/check-932-journal.png)

更新后的 0.3.120 网页构建通过类型检查、256 项现有测试和 Cocos 导出。运行时直接读取四个罗盘 Label，确认使用 CHAR 模式。新构建进一步交替采五个 12 秒驻足窗口，完整保留各窗口。整帧绘制稳定在 105/99 两档，实测帧率约 47–60 FPS；相邻两个接近 60 FPS 的窗口，主线程为 4.91 → 5.13 ms/帧，Chrome 总 CPU 为 8.57% → 8.80%。当前确认缓存降低绘制次数，尚未重复测得 CPU 下降。缓存保留为网页试验。 [构建日志](../../src/cocos/test-results/performance/hud-render-cache-20261209/build.log) · [五段 CPU 原始数据](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-cpu.json)

## 小地图缓存长窗口复测

沿用 0.3.120 网页构建、静态图集设置和石桥镇同一驻足机位。逻辑视口 844×390，实际画布 1688×780，目标 60 FPS。两个独立 Chrome 进程分别按原版、缓存、原版、缓存及反向顺序采样。每段 45 秒，共 8 段、6 分钟。每次切换均在计时前完成离屏截图和稳定等待。原版已有罗盘合批。两种状态的整帧绘制持续为 105 和 99。

| 进程、相邻对照 | FPS，原版 → 缓存 | 主线程 CPU，原版 → 缓存 | Chrome 总 CPU，原版 → 缓存 |
| --- | ---: | ---: | ---: |
| 正向第一组 | 59.73 → 60.02 | 5.34 → 4.04 ms/帧 | 9.86% → 7.72% |
| 正向第二组 | 49.64 → 57.11 | 3.62 → 4.23 ms/帧 | 5.25% → 6.36% |
| 反向第一组 | 59.91 → 51.62 | 4.52 → 3.88 ms/帧 | 7.70% → 5.42% |
| 反向第二组 | 60.00 → 60.00 | 4.53 → 4.34 ms/帧 | 8.29% → 6.88% |

Chrome 总 CPU 按 12 个逻辑核归一。以平均帧率差不超过 1 FPS、两个窗口最低一秒均不低于 55 FPS 为较稳对照，反向第二组的两套窗口满足条件。这组主线程少 0.19 ms/帧，帧时间 P99 由 21.20 ms 降到 18.60 ms。正向第一组包含最低一秒 53 FPS 的原版窗口，其余两组平均帧率相差约 7–8 FPS。整场 CPU 的可靠幅度仍需结合重复的稳态窗口。 [正向原始窗口](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-long-a-cpu.json) · [反向原始窗口](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-long-b-cpu.json) · [逐组汇总](../../src/cocos/test-results/performance/hud-render-cache-20261209/long-comparison.json)

另外在同一画布临时停用世界相机，仅绘制 HUD，游戏更新循环继续运行。按原版、缓存、缓存、原版顺序各测 30 秒，共 2 分钟。四段都接近 60 FPS，最低一秒 58–59 FPS。两种状态仍为 32 → 26 次绘制，帧时间 P99 均为 19.0 ms。

| HUD 隔离对照 | 原版两段 | 缓存两段 |
| --- | ---: | ---: |
| 主线程 CPU | 2.07、1.94 ms/帧 | 1.95、1.98 ms/帧 |
| Chrome 总 CPU | 3.53%、3.33% | 3.33%、3.42% |

主线程均值为 2.00 → 1.96 ms/帧，Chrome 总 CPU 为 3.43% → 3.38%。基线自身的波动大于均值差。完整场景与 HUD 隔离合计 12 段、8 分钟，确认缓存复用稳定少 6 次绘制，尚未确认稳定的整场 CPU 收益。诊断已恢复世界相机和正常小地图渲染，移动状态和缓存重建成本留待另测。 [HUD 隔离原始窗口](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-hud-only-cpu.json) · [隔离数据汇总](../../src/cocos/test-results/performance/hud-render-cache-20261209/hud-only-summary.json) · [恢复状态](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-hud-only-restored.json)

## 完整场景追加复测

沿用相同构建、机位、画布、60 FPS 目标和静态图集设置。三组对照各含原版与缓存各一段，每段 45 秒，总计 270 秒。第二组反转顺序。每段连续记录三个 15 秒片段，期间保持同一模式。缓存每段开始前重建，计时覆盖复用。所有采样起止点的小地图中心、朝向、标记和迷雾状态一致。原版每帧 105 次绘制，缓存版 99 次。

| 45 秒对照 | 平均 FPS，原版 → 缓存 | 主线程 CPU，原版 → 缓存 | Chrome 总 CPU，原版 → 缓存 |
| --- | ---: | ---: | ---: |
| 第一组 | 59.96 → 54.58 | 4.12 → 3.88 ms/帧 | 7.07% → 6.06% |
| 第二组 | 59.98 → 52.94 | 3.83 → 3.79 ms/帧 | 6.37% → 5.45% |
| 第三组 | 59.72 → 59.98 | 3.90 → 4.23 ms/帧 | 6.51% → 6.93% |

以组内同一时间序号配对，要求两段平均都至少 59 FPS、差不超过 1 FPS，且最低一秒均不低于 55 FPS。9 对 15 秒片段中有 3 对满足，每种模式各计 45 秒。按实际帧数和时长归一，主线程 **3.92 → 4.13 ms/帧**，Chrome 总 CPU **6.50% → 7.05%**。三对总 CPU 都上升，主线程一对近似持平、两对上升。第一、二组的整段 CPU 随帧率变化，第三组平均帧率接近且 CPU 上升。稳定少绘制 6 次，完整场景 CPU 优势仍未复现。原型已恢复，未改动运行时代码。 [18 个原始片段](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-repeat-15s-cpu.json) · [配对汇总](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-repeat-15s-comparison.json) · [恢复状态](../../src/cocos/test-results/performance/hud-render-cache-20261209/cpu-844-repeat-15s-restored.json)

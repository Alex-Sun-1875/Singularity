# 石桥镇驻足 CPU 归因

0.3.117 的上一轮同机对比中，石桥镇驻足的 Chrome 总 CPU 为 9.14%，北岗军寨弓手走打为 6.78%。页面主线程分别用 5.13 和 4.98 ms/帧，两处均接近 60 FPS。石桥镇每帧提交约 17.4 万个三角形，北岗军寨约 8.6 万个。这次固定石桥镇的角色和镜头，分别拆测绘制路径。 [石桥镇和北岗军寨对照](cumulative-cpu-from-dec06-2026-12-08.md)

## 采样条件

0.3.117 Web test 预览，MacBookPro16,1、macOS 26.3、Chrome 158、ANGLE Metal 和 Intel UHD 630。固定为 S01 默认出生点 `(0, -12)`，16 级战士、W01、无移动、无战斗，横屏逻辑视口 844×390，原始画布 1688×780，目标 60 FPS。仅改变画布分辨率的一组降到 1266×585，像素总量减少 43.75%，相机和 HUD 的逻辑尺寸相同。每次只切换一个因素，随后恢复基线。CPU 由 Chrome 进程累计 CPU 时间差得到，按 12 个逻辑核归一。页面主线程时间按实际绘制帧数归一。GPU 时间在另一轮以 WebGL 计时查询每六帧取一次，各组有 16 个有效样本。 [采样脚本](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/probe.cjs) · [初筛 CPU 原始数据](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/screen-cpu.json) · [渲染通道和 GPU 时间](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/screen-render.json)

## CPU 交错复测

以另一个 Chrome 进程复测，场景加载后预热 11 秒，每段约 14 秒。表内基线取该项前后两段的均值，以减少同一浏览器运行期间的负载波动。Chrome 图形进程 CPU 用单核等价量表示。 [复测原始数据](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/confirm-cpu.json)

| 诊断开关 | Chrome 总 CPU，前后基线均值 → 开关生效 | 主线程 CPU | 图形进程占用的等价核心数 |
| --- | ---: | ---: | ---: |
| 隐藏整个 HUD | 8.45% → 5.30% | 4.42 → 3.03 ms/帧 | 0.533 → 0.298 |
| 画布宽高各降至 75% | 8.90% → 6.93% | 4.81 → 3.36 ms/帧 | 0.537 → 0.389 |
| 隐藏场景美术层 | 8.28% → 7.13% | 4.42 → 3.63 ms/帧 | 0.534 → 0.471 |
| 关闭环境点光 | 8.23% → 7.60% | 4.35 → 3.98 ms/帧 | 0.533 → 0.494 |

隐藏整个 HUD 的总 CPU 差最大，隐藏世界美术层在 GPU 计时中差最大。降低分辨率在两轮都使总 CPU 下降约 1.9–2.0 个百分点，同时保持同样的绘制数量、镜头和逻辑布局。上述复测窗口平均 59.76–60.05 FPS，最慢的一秒为 56 FPS。实时阴影的末段基线最低一秒降到 46 FPS，初筛末尾也出现过低帧率基线，原始记录均保留。各开关成本有重叠，场景开销需要按组合候选重新运行。

## 绘制归因

| 诊断开关 | 每帧减少的绘制 | 每帧减少的三角形 | GPU 用时中位数 |
| --- | ---: | ---: | ---: |
| 基线 | | | 14.32 ms |
| 隐藏场景美术层 | 24 | 66,668 | 10.13 ms |
| 画布宽高各降至 75% | 0 | 0 | 10.30 ms |
| 隐藏整个 HUD | 34 | 4,636 | 12.54 ms |
| 关闭环境点光 | 14 | 37,766 | 13.75 ms |
| 关闭实时阴影 | 8 | 22,287 | 13.98 ms |
| 阴影图从 1024 降至 512 | 0 | 0 | 14.20 ms |
| 隐藏环境火焰粒子 | 2 | 20 | 14.33 ms |
| 强制主角切换烘焙待机 | 0 | 0 | 14.35 ms |

绘制差取 CPU 窗口内 Cocos 计数的中位数。渲染通道的计数确认点光重复提交角色和武器，阴影通道另有 8 次绘制。 [绘制通道原始数据](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/screen-render.json)

### 街区地表和单盏灯

`TownGround` 把一整张地图的补充铺装按材质合到 7 个透明网格，驻足画面每帧提交 39,192 个三角形。其中院落石板 10,182 个、岸缘铺装 10,080 个、落叶 6,840 个、街巷 6,768 个。单独隐藏这 7 个网格后，GPU 中位数从前后基线均值 14.71 ms 降到 10.56 ms，独立进程复测为 14.57 → 10.66 ms。分别隐藏 17,280 个三角形的接触阴影层或两段水面网格，GPU 读数仍处于两次基线之间。 [逐模型绘制计数和 GPU 查询](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/detail-render.json) · [独立 GPU 复测](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/target-render.json)

最后一个进程还采了单独隐藏地表网格与右上角小地图及周边入口的 CPU。地表组 CPU 为 5.49%，开关前后基线分别为 10.38% 和 7.49%。前一窗口有浏览器、音频和网络的额外活动，后一窗口最低一秒降至 46 FPS，因此只保留原始读数。小地图组使 UI 绘制从 34 次降至 23 次、GPU 中位数由 14.57 降至 13.42 ms。小地图组 CPU 为 7.87%，恢复后稳定基线为 7.56%，单独隐藏小地图没有观察到 CPU 下降。 [地表和小地图的 CPU 复测](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/target-cpu.json)

只关闭篝火点光，角色和装备的全部 14 次附加绘制、37,766 个三角形消失。只关四盏烛灯，附加通道的绘制数量相同。火焰粒子在两种单灯对照中均保留。 [灯光拆测](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/detail-render.json)

## 优化顺序

1. 先将 `TownGround` 铺装按空间拆分，复用地形已有的视锥剔除思路。用原顶点、UV 和每层顺序做第一版，核对可见三角形和新增 Draw Call 的取舍。仍有明显像素开销时，再把重合的静态地表颜色按区预合成，保留高差、铺装边缘和地图底图共用关系。走查集市、桥头、河岸及出入室内，核对画面和包体开销。 [地表网格](../../src/cocos/assets/scripts/world/runtime/PaintedTerrainDetails.ts#L97) · [底层地形的分块](../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts#L376)
2. 按 HUD 区域继续找常驻提交。沿用已有图集和绘制顺序，挑选仍分批的静态元素成组提交，动态地图标记、技能反馈、冷却和文字保持独立更新。用真实触控和战斗时的状态切换验证。 [HUD 构建](../../src/cocos/assets/scripts/app/Hud.ts#L386) · [既有 UI 合批记录](web-ui-batching-census-2026-12-07.md)
3. 将附近实际影响角色的点光合入角色和装备的主绘制通道。复用当前光色、衰减和范围，保留火焰粒子及地面暖光，省去受光模型的第二轮绘制。近火、离开、换装和进出客栈都要用实际游戏画面对照。 [环境光源实现](../../src/cocos/assets/scripts/world/runtime/EnvironmentPresentation.ts#L28)
4. 将只缩放世界画面作为设备档位候选，HUD、文字及操作区保留原有渲染分辨率。整张画布的降幅给出像素成本的参考，候选实现还要计入世界画面的合成开销，并验收线条和角色边缘的清晰度。

各开关仅在本地预览临时注入，测试结束后恢复了镜头、画布、点光、实时阴影、HUD、美术层和主角动画模式。归因数据均来自 Mac Chrome。 [初筛恢复状态](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/screen-restored.json) · [专项恢复状态](../../src/cocos/test-results/performance/town-cpu-breakdown-20261208/target-restored.json)

## 街区分块试做

**24 米分块试做已回退。** 同一浏览器复测中，整帧少提交约 20.4% 的三角形，Chrome 总 CPU 增加约 0.72 个百分点。本机保留了候选构建、源码补丁和原始采样。 [分块补丁](../../src/cocos/test-results/performance/town-ground-chunks-20261208/chunks-24m.patch)

试做以 `TownGround` 原网格单元的中心归并到以出生点为锚的 24 米街区，沿用原顶点、UV、法线和颜色。Cocos 按各块的网格边界剔除镜头外的块。材质优先级固定为原游玩视角下的叠放顺序，避免块边界改变半透明铺装的顺序。整个区域仍有 39,192 个三角形，网格从 7 个增至 167 个，跨块共用的边缘顶点复制到相邻块，顶点总数由 23,536 增至 25,661。 [原版源码哈希](../../src/cocos/test-results/performance/town-ground-chunks-20261208/source-baseline.json) · [分块版源码哈希](../../src/cocos/test-results/performance/town-ground-chunks-20261208/source-chunks.json)

同一组机位用 844×390 和 932×430 横屏各跑一遍。以下是 `TownGround` 专项绘制统计，两种尺寸测得相同的中位数。为对齐画面，截图隐藏了主角、HUD 和环境粒子。 [844×390 基线](../../src/cocos/test-results/performance/town-ground-chunks-20261208/verify-A-844.json) · [844×390 分块版](../../src/cocos/test-results/performance/town-ground-chunks-20261208/verify-B-844.json) · [932×430 基线](../../src/cocos/test-results/performance/town-ground-chunks-20261208/verify-A-932.json) · [932×430 分块版](../../src/cocos/test-results/performance/town-ground-chunks-20261208/verify-B-932.json)

| 机位 | 铺装三角形，分块前 → 后 | 铺装绘制，分块前 → 后 |
| --- | ---: | ---: |
| 出生点 | 39,192 → 3,678 | 7 → 10 |
| 市集 | 39,192 → 3,814 | 7 → 11 |
| 桥头 | 39,192 → 4,496 | 7 → 15 |
| 客栈入口 | 39,192 → 3,832 | 7 → 11 |
| 果园 | 39,192 → 3,400 | 7 → 12 |
| 田地 | 37,558 → 4,540 | 6 → 16 |
| 北侧街道 | 37,558 → 1,470 | 6 → 5 |
| 跨块边缘 | 39,192 → 5,114 | 7 → 15 |

两份构建的 39,192 个索引三角形按材质对比哈希一致。两种横屏的 16 组游玩画面对照中，12 组逐像素相同，其余 4 组只有 8–15 个像素的单通道差值为 1。地点图与小地图继续共用同一张实景底图。俯视底图沿用固定材质叠放顺序后，544,512 个像素中有 3,548 个变化，占 0.65%，平均每像素最大通道差为 0.12。 [逐像素统计](../../src/cocos/test-results/performance/town-ground-chunks-20261208/visual-summary.json) · [游玩实景](../../src/cocos/test-results/performance/town-ground-chunks-20261208/B-844-live.png)

0.3.117 原版与分块版均通过 Cocos Web test 导出和 256 项既有测试。分块版通过独立 TypeScript 检查。两份构建各按同一路径进入六个场景，覆盖 44,208 个碰撞对照样本。镜头、视线、网格索引检查通过，切图后小地图迷雾正常。 [分块版构建日志](../../src/cocos/test-results/performance/town-ground-chunks-20261208/build-chunks.log) · [测试明细](../../src/cocos/test-results/performance/town-ground-chunks-20261208/tests-chunks.log) · [世界回归](../../src/cocos/test-results/performance/town-ground-chunks-20261208/world/report.json)

### 整场驻足 CPU 和 GPU

以同一台 Mac、相同角色和游戏状态，按原版、分块、分块、原版交错启动独立 Chrome 进程。使用 1688×780 画布正常运行，预热后测 16 秒。CPU 按 12 个逻辑核归一，GPU 查询在 CPU 窗口结束后单独采集。 [独立进程采样](../../src/cocos/test-results/performance/town-ground-chunks-20261208/ab.log)

| 构建 | 平均 FPS | 最低一秒 FPS | Chrome 总 CPU | 主线程 CPU | GPU 帧时间中位数 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 原版第一轮 | 55.83 | 41 | 11.71% | 6.79 ms/帧 | 16.00 ms |
| 分块第一轮 | 59.04 | 51 | 10.33% | 5.52 ms/帧 | 14.85 ms |
| 分块第二轮 | 47.61 | 42 | 6.66% | 4.21 ms/帧 | 14.78 ms |
| 原版第二轮 | 59.42 | 55 | 9.81% | 5.01 ms/帧 | 14.72 ms |

最低一秒帧率在 50 以下的窗口保留作记录。达到帧率门槛的各一段中，正常运行的整帧三角形从 173,963 降到 145,220，绘制由 107 次增到 111 次。独立进程读数暂无法确认整场 CPU 或 GPU 时长下降。

单个 Chrome 进程内另跑原版、分块、原版、分块、原版，临时切换两组网格。每段约 14.5 秒，镜头与站位完全相同。首段发生浏览器子进程退出，后四段都可比，平均帧率 59.98–60.03，最低一秒均为 59 FPS。两段有效原版与两段分块分别取均值。 [同浏览器开关原始采样](../../src/cocos/test-results/performance/town-ground-chunks-20261208/same-browser-cpu.json)

| 指标 | 原版 | 24 米分块 |
| --- | ---: | ---: |
| 整帧三角形 | 173,963 | 138,449 |
| 整帧绘制 | 107 | 110 |
| Chrome 总 CPU | 6.87% | 7.58% |
| 主线程 CPU | 4.25 ms/帧 | 4.81 ms/帧 |

两个分块窗口的总 CPU 都高于两个有效原版窗口。分块裁掉了画外几何，场景模型和每帧绘制提交增加。画内透明铺装仍需混合。这版作为实验归档，工作区恢复原版源码和发布条目，未制作 TapTap 包。

## 静态铺装预合成试做

在同一份 0.3.117 Cocos Web test 构建中，用临时摄像机把石桥镇局部 32×32 米的六层静态铺装烘到一张 2048×2048 渲染纹理。按原游玩顺序合成街巷、落叶、湿岸、菜地、麦地和院落。保持集市石板、基础地形、道路、水面和物件的原有绘制。合成图以预乘透明度复用，直接采样已经调色的结果，避免重复调色。正常驻足窗口中，烘焙摄像机关闭。 [Cocos 渲染纹理](https://docs.cocos.com/creator/3.8/manual/zh/asset/render-texture.html) · [预览实验脚本](../../src/cocos/test-results/performance/town-ground-bake-20261208/probe.cjs)

出生点静态画面对照中，`TownGround` 的绘制由 7 次变成 2 次，三角形由 39,192 个变成 3,682 个。原型正常驻足时的整帧绘制由 107 次变成 102 次，三角形由 173,963 个变成 138,453 个。844×390 的同机位截图平均单通道绝对差值为 0.72，最大差值为 111，约 4.46% 像素的最大通道差超过 4。 [原版实景](../../src/cocos/test-results/performance/town-ground-bake-20261208/bytes-spawn-A.png) · [预合成实景](../../src/cocos/test-results/performance/town-ground-bake-20261208/bytes-spawn-B.png) · [首轮驻足 A/B 原始数据](../../src/cocos/test-results/performance/town-ground-bake-20261208/ab-cpu.json)

### 驻足性能

原版和预合成在同一个 Chrome 进程中以 A/B/A/B/A 交错采样，每段 15 秒。镜头、站位、HUD 和 1688×780 画布相同，CPU 按 12 个逻辑核归一。首轮后两段平均都接近 60 FPS，进程组总 CPU 为 8.38% → 8.32%。复测在两种模式均预热后，采用第二段连续稳定的预合成窗口及其前后基线均值。另一段预合成最低一秒降至 45 FPS，原始采样保留。 [预热后的 CPU 复测](../../src/cocos/test-results/performance/town-ground-bake-20261208/confirm-cpu.json)

| 预热复测 | 原版前后基线均值 | 预合成 |
| --- | ---: | ---: |
| 平均 FPS | 59.99 | 59.91 |
| Chrome 总 CPU | 6.37% | 6.01% |
| 页面主线程 CPU | 3.84 ms/帧 | 3.57 ms/帧 |
| 另轮 GPU 查询的帧时间中位数均值 | 14.29 ms | 13.73 ms |

两个可比窗口的总 CPU 差分别约 0.05 和 0.35 个百分点。GPU 首轮预合成的两次读数一高一低，预热后的另轮查询中，预合成两次均低于原版。此次只验证 Mac Chrome 的石桥镇局部原型。 [首轮 GPU 查询](../../src/cocos/test-results/performance/town-ground-bake-20261208/ab-gpu.json) · [预热后的 GPU 查询](../../src/cocos/test-results/performance/town-ground-bake-20261208/confirm-gpu.json)

### 画面、覆盖与恢复

修正换街区时采样区域与网格的位置同步后，对比 844×390 和 932×430 下的出生点、街市、客栈、果园、桥头、田地及两处移动机位。两种横屏各有 5 个机位完整落在 32 米贴图范围内，平均单通道绝对差为 0.21–1.38 个色阶。扩大镜头或超出单块时使用原铺装。常规输入走完约 61.9 米时，745 帧里有 29 帧落在最初那块的安全覆盖范围，记录到进出范围并回切的状态。该原型的 2048×2048 RGBA8 颜色目标本身需 16 MiB，另有默认深度附件。跨街区自动更新、贴图预算和 TapTap 真机收益待验收。所有诊断恢复了原铺装和渲染状态，实验保存在本地预览。 [两种横屏逐像素对照](../../src/cocos/test-results/performance/town-ground-bake-20261208/visual-summary.json) · [移动记录](../../src/cocos/test-results/performance/town-ground-bake-20261208/walk-movement.json) · [恢复记录](../../src/cocos/test-results/performance/town-ground-bake-20261208/retile932-restored.json)

## 左上状态区合批

左上角色状态区复用原有 512×512 HUD 面板图集。将原底板逐像素放入图集空位，将原角花曲线按三倍采样制成九宫格。底板、角花和现有的两根资源条连续提交。头像扣边、经验圈、资源填充及文字继续按原有节点和数据更新。原图集区域逐像素一致，沿用现有 ASTC 4×4 压缩配置。 [HUD 布局](../../src/cocos/assets/scripts/app/Hud.ts#L406) · [图集生成与来源](../../src/cocos/assets/resources/ui/quiet-bronze/hud-panel-atlas-v1.provenance.json)

0.3.117 Web test 预览在 844×390 和 932×430 横屏的石桥镇驻足时，HUD 每帧绘制由 34 次降到 32 次，整帧由 107 次降到 105 次。两种横屏各核对了正常状态、部分血量和护盾、空资源三组截图，血量和资源条的位置、读数、颜色及可见状态一致。画面差异集中在四角细线的抗锯齿，截图平均通道差低于一个色阶。实际触摸头像能打开角色页，两组关闭后能返回游戏。构建和 256 项现有测试通过。 [844×390 原版](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-A-844.json) · [844×390 合批版](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-B-844.json) · [932×430 原版](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-A-932.json) · [932×430 合批版](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-B-932.json) · [像素对照](../../src/cocos/test-results/performance/hud-status-batch-20261208/pixels.json) · [构建日志](../../src/cocos/test-results/performance/hud-status-batch-20261208/build.log)

在两个预览入口从启动时开启图片缓存清理，确认 Cocos 动态图集关闭。相同 844×390 逻辑视口下，HUD 绘制由 37 次降至 35 次，头像触控和资源条检查通过。该验证覆盖静态图集路径，TapTap 真机的 CPU 和显示仍待验收。 [关闭动态图集的基线](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-policy-A-844.json) · [合批结果](../../src/cocos/test-results/performance/hud-status-batch-20261208/verify-policy-B-844.json)

在同一 Chrome 进程恢复旧状态区、启用合批并重复交错，每段 12 秒，整帧绘制稳定为 107 → 105。各段平均 FPS 在 55.65–59.98 之间，有一个窗口最低一秒为 40 FPS。独立的 UI 遍历和缓冲计时每组各有 216 个绘制帧，均值变化小。整场 CPU 采样有波动，当前确认的是每帧少提交两次。 [驻足 CPU 原始数据](../../src/cocos/test-results/performance/hud-status-batch-20261208/ab-cpu.json) · [UI 提交计时](../../src/cocos/test-results/performance/hud-status-batch-20261208/ab-batcher.json) · [恢复检查](../../src/cocos/test-results/performance/hud-status-batch-20261208/ab-restored.json)

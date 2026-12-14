# 第三章五张实景 · 2026-12-14

[主线和战斗](../../../docs/design/chapter-three-riverbend.md) · [原画汇总](../oathfall-atlas-v3/03-paintings.jpg) · [实景对照](field-review.jpg)

在 dev 或 test 的常规旅程中，完成第二章并达到 20 级后，经北岸风道进入第三章。五张图分别接到原有地点编号。任务、回程、自动寻路和战斗使用同一个 GameSession，地点图和圆形小地图共用本次进入场景加载的 chart。保留 20 个地标坐标用于每张图的布局和走查，主线出入口以 [RiverFields.ts](../../../src/cocos/assets/scripts/chapters/chapter-03/data/RiverFields.ts) 为准。原画评审页和 2026-12-13 的试走说明仅供历史对照。

| 区域和地点 | 原画 | 实景 | 走查重点 |
| --- | --- | --- | --- |
| 风暴河湾 B03 归帆镇 | [河谷](../../../src/cocos/assets/resources/atlas/riverbend.png) | [总览](../../../src/cocos/assets/resources/expedition/3/chart.jpg) | 北桥分岔、镇口、灯塔与万丧钟堂。保留已验收的地表和独立景物。 |
| 雾灯外海 B04 余烬灯坊 | [礁岛](../oathfall-atlas-v3/03-shoals.png) | [总览](../../../src/cocos/assets/resources/expedition/31/chart.jpg) | 西侧石阶沿岛北上到旧雾灯，中央多座石桥连通东西两翼，东南可转船坞。 |
| 听骨湿地 B13 芦苇迷湾 | [湿地](../oathfall-atlas-v3/03-fen.png) | [总览](../../../src/cocos/assets/resources/expedition/32/chart.jpg) | 麦田紧邻苇席村，沿田埂与木桥进入南岸。蛙鸣台和筐灯岗各有一群游荡兽。 |
| 潮闸船坞 B11 天钩吊臂台 | [双渠](../oathfall-atlas-v3/03-dockyard.png) | [总览](../../../src/cocos/assets/resources/expedition/33/chart.jpg) | 北部干船台、仓区和中央过水桥。到东侧吊塔清场开闸，前往怒潮码头。 |
| 沉钟禁域 U2-05 沉钟下殿 | [环廊](../oathfall-atlas-v3/03-sanctum.png) | [总览](../../../src/cocos/assets/resources/expedition/34/chart.jpg) | 西南旧居、北侧档案廊、东侧检修道互通。下殿的铜钟立在南侧环廊中央。 |

## 制作与导出

- 外海、湿地、船坞和禁域沿用已有区域原画及[地标测绘](../oathfall-atlas-v3/painted_paths.py)。分开描岸线、桥面、地表权重、阴影和景物落点。沉钟禁域另绘的[铜钟](sunken-bell.png)参照原画局部，见[生成记录](sunken-bell.json)。
- 五图均为 360×240 米，沿用游戏镜头、人物比例和按米取样的近景材质。四张地表图共享河湾一份 4096×2048 景物图集。地宫使用单独的 2048×1024 图集。新图的 768×512 控制图负责地表混合，768×512 的 chart 供导航使用。
- 在仓库根目录执行 `python -B source-art/maps/riverbend-field-v1/districts_export.py`，依赖现有 Python、NumPy、Pillow 和 Cocos 工程依赖。脚本重建 31 至 34 的内容，调用 `bake-walk.py`，同步五张图供主线使用的坐标。单图调试可以在命令后加编号。若重新导出主图的共享景物图集，随后须重新导出上述三张地表图。
- 用同一张岸线蒙版和同一组桥面四角生成每格半米的通行数据，扣除桥沿及物件占地。树木和火盆只挡根部。实景在场景切换时加载并随地图释放。保留在源目录的原画、旧室内及离线制图素材不在五个运行时分包内。

## 复查

每张图 20 个地标间的 380 条有向路径均可达。沿路线按不超过 0.1 米的间隔检查 0.32 米角色半径。修正半米网格简化路径时过于贴近拐角的问题后，五图共 1,900 条路径没有出现碰撞。已有地形检查加载实际矩形数据，用 0.6 米半径核对出生、任务、敌人、出口和回程落点。

实际平台的纹理、切图耗时和运行内存仍需 TapTap 真机确认。

在 Cocos 3.8.8 的 test Web 导出中，用 844×390 横屏视口加载五个地点，复核实际角色、猎群、任务位置、地标、传送阵与导航底图。截图使用拉远的游戏镜头，方便对照街巷和战斗空间。复查修正了过图时的旧场景引用、阴影参数和禁域地砖的边缘拉伸。通过实际导航、移动碰撞和出口交互验证 B03 → B04 → B11 → B13 → B03 → U2-05 → B03。分段推进位置以复核通行，不计为耗时实测。

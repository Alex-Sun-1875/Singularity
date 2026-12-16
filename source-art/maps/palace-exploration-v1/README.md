# 宫殿与地下室 · 2026-12-13

## 原画与实景

[河湾和黑冠的剖面原画](palaces-concept.png)沿用河湾钟堂的红瓦与黑冠内堡的中轴。上层以双钟、御座辨认，地下分别用葬船与链轮定位。[引光环廊原画](sunwell-concept.png)承接[誓火深城东侧圆炉](../../../src/cocos/assets/resources/atlas/undercity.png)。这两张原画用于构图和地标对照。

| 地点 | 正厅与下层 | 实际走法 |
| --- | --- | --- |
| 天火引辉宫 | [宫殿模型](../../../src/cocos/assets/scripts/world/runtime/PalaceArchitecture.ts) · [引光环廊](../../../src/cocos/assets/scripts/data/world/PalaceDungeons.ts) | 第二章天火深炉，走进白铜拱门下的石阶。地下一层沿井壁分左右两路，磨镜坊和值簿室分别有刻度铜盘和薄镜，北侧有返照镜座。南阶回到原来的宫内。 |
| 沉钟会盟殿 | [外景](river-front.png) · [正厅](bell-hall.png) · [沉舟墓室](bell-crypt.png) | [河湾试走](http://127.0.0.1:7469/?view=2d&player=3d&expedition=3)到万丧钟堂，选择入殿。东翼旋梯下楼，绕过水池看西侧石棺与东侧摆渡簿。 |
| 黑冠敕令宫 | [外景](crown-front.png) · [正厅](crown-hall.png) · [锁链密库](crown-vault.png) | [黑冠试走](http://127.0.0.1:7469/?view=2d&player=3d&expedition=6)到金鹰门。御座东侧双狮暗阶下楼，跨过配重井上的石桥，到档案库查阅守闸人手记。 |

## 资源与通行

- [生成记录](artwork.json)记录云端 OpenAI image_gen 的参考裁区、提示词和输出。先检查剖面与井室原画，再以剖面为参考分别绘制正厅和地下层。两处外景只对试走图中的宫殿地段使用新画面，区域原稿保留。
- 从仓库根目录运行 `python source-art/maps/palace-exploration-v1/export_palaces.py`，导出宫殿实景及两张带新建筑的试走底图。运行 `python source-art/maps/oathfall-atlas-v3/bake-walk.py 3 6` 更新入口和路径。小游戏沿用 ASTC 4×4 预设。
- [分层布局](../../../src/cocos/assets/scripts/data/world/ExpeditionPalaces.ts)分别标出可站立点、点按范围与碰撞。地图与小地图共用当前楼层画面。试走中上楼返回下楼时的楼梯口，出殿才回到区域传送阵。各层访问进度按完整路径区分，离开试走后清除。

## 实景检查

[横屏走查](walkthrough.jpg)取自 Web 测试档，844 × 390 逻辑视口，三倍像素密度。第二章用开发定位到天火深炉，检查宫内石阶、绕井寻路、三处调查与南阶回程。两处试走从区域进入，检查进殿与跨区选项、上下楼、调查和原门返回。两座试走宫殿共 17 处调查点，另有 6 个楼层出入口。两区仍沿用测试档的临时旅程。尚未做 TapTap 真机验收。

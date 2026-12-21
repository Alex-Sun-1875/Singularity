# 剑与火 · 八章地图索引

[世界图](../../src/cocos/assets/resources/atlas/world.jpg) · [第三至八章互动图册](../../source-art/maps/oathfall-atlas-v3/index.html) · [地点与遭遇](campaign-chapters-03-08.md) · [宫殿与地宫](late-game-palaces.md) · [地图制作流程](map-art-style-v1.md)

按[旅程配置](../../src/cocos/assets/scripts/data/journey/ChapterJourney.ts)区分开放范围。测试版可按主线走完前三章，正式版开放前两章。第四至八章供地图设计和路线检查使用。互动图册可在本地浏览器打开，选择只保留在页面里。

## 第一至三章

| 章节 | 区域图 | 地点和路线 |
| --- | --- | --- |
| 一 · 兽潮之夜 | [边境](../../src/cocos/assets/resources/atlas/stonebridge.png) · [白鹿桥镇](../../src/cocos/assets/resources/atlas/stonebridge-town.jpg) · [誓火深城](../../src/cocos/assets/resources/atlas/undercity.png) | [边境道路、城镇和地下入口](../../src/cocos/assets/scripts/data/chapters/chapter-01/Areas.ts) · [护送路线](../../src/cocos/assets/scripts/data/chapters/chapter-01/EggRoad.ts) · [住屋](../../src/cocos/assets/scripts/data/chapters/chapter-01/Visits.ts) |
| 二 · 群山战火 | [断岳高地](../../src/cocos/assets/resources/atlas/highlands.png) · [誓火深城](../../src/cocos/assets/resources/atlas/undercity.png) | [高地与地下层](../../src/cocos/assets/scripts/data/chapters/chapter-02/MapCatalog.ts) · [建筑布局](../../src/cocos/assets/scripts/data/world/HighlandSites.ts) · [住屋](../../src/cocos/assets/scripts/data/chapters/chapter-02/Visits.ts) |
| 三 · 沉钟回响 | [风暴河湾](../../src/cocos/assets/resources/atlas/riverbend.png) · [沉钟禁域](../../src/cocos/assets/resources/atlas/necropolis.png) | [地点目录](../../src/cocos/assets/scripts/data/chapters/chapter-03/MapCatalog.ts) · [五张实景与原画](../../source-art/maps/riverbend-field-v1/chapter-three.md) · [主线入口和落点](../../src/cocos/assets/scripts/data/chapters/chapter-03/RiverFields.ts) |

第一章从白鹿桥镇出发，在关外驯兽营交差后前往断岳山驿。第二章交接完成并达到 20 级后，测试版可经北岸风道进入第三章。第三章的五张实景沿用原地点编号，分别为 [B03 风暴河湾](../../src/cocos/assets/resources/expedition/3/plan.json)、[B04 雾灯外海](../../src/cocos/assets/resources/expedition/31/plan.json)、[B13 听骨湿地](../../src/cocos/assets/resources/expedition/32/plan.json)、[B11 潮闸船坞](../../src/cocos/assets/resources/expedition/33/plan.json)和 [U2-05 沉钟禁域](../../src/cocos/assets/resources/expedition/34/plan.json)。

## 第四至八章

下表的配置包含出生点、据点、道路和碰撞。按[区域通道](../../src/cocos/assets/scripts/data/world/ExpeditionAreas.ts)检查跨图落点，按[互动图册](../../source-art/maps/oathfall-atlas-v3/index.html)预演剧情分歧。区域图和角色尺度的实景分别维护。

| 章节 | 地图配置 | 原画和试走用图 | 路线要点 |
| --- | --- | --- | --- |
| 四 · 沉没王座 | [灰烬王城](../../src/cocos/assets/resources/expedition/4/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v3/04-cinders.png) · [试走](../../src/cocos/assets/resources/expedition/4/painting.png) | 从沉钟禁域进入旧都，穿过王陵抵达指挥井。 |
| 五 · 诸城烽火 | [诸城平原](../../src/cocos/assets/resources/expedition/50/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v3/05-plains.png) · [试走](../../src/cocos/assets/resources/expedition/50/painting.png) | 随粮车入山。 |
| 五 · 诸城烽火 | [赤焰山脉](../../src/cocos/assets/resources/expedition/51/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v2/03-anvil-heart.png) · [试走](../../src/cocos/assets/resources/expedition/51/painting.png) | 从炉城出发前往黑冠外集。 |
| 六 · 黑冠围城 | [黑冠城域](../../src/cocos/assets/resources/expedition/6/plan.json) | [城域](../../src/cocos/assets/resources/atlas/city.png) · [夜景](../../source-art/maps/black-crown-v2/night-city.png) · [宫门](../../src/cocos/assets/resources/expedition/interiors/crown-front.jpg) | 从东西城墙汇入内堡，经敕令宫进入地下令厅。 |
| 七 · 永夜降临 | [永夜荒原](../../src/cocos/assets/resources/expedition/70/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v2/04-hounds-of-eclipse.png) · [试走](../../src/cocos/assets/resources/expedition/70/painting.png) | 重燃信火，乘升台前往皇道。 |
| 七 · 永夜降临 | [破碎皇道](../../src/cocos/assets/resources/expedition/71/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v3/07-road.png) · [试走](../../src/cocos/assets/resources/expedition/71/painting.png) | 用符文阵往返两侧断崖和浮岛。 |
| 八 · 破晓之战 | [王冠深域](../../src/cocos/assets/resources/expedition/80/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v3/08-depths.png) · [试走](../../src/cocos/assets/resources/expedition/80/painting.png) | 千盾关和运粮井分别通往王庭的两个入口。 |
| 八 · 破晓之战 | [永夜王庭](../../src/cocos/assets/resources/expedition/81/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v3/08-court.png) · [试走](../../src/cocos/assets/resources/expedition/81/painting.png) | 东南浮岛可返回深域，也可前往龙狱。 |
| 八 · 破晓之战 | [葬日龙狱](../../src/cocos/assets/resources/expedition/82/plan.json) | [原画](../../source-art/maps/oathfall-atlas-v2/08-sunshackle.png) · [试走](../../src/cocos/assets/resources/expedition/82/painting.png) | 独立战场，原路返回王庭。 |

### 黑冠城街区

[区域图册](../../source-art/maps/oathfall-atlas-v3/regions.js)记录据点和街区名称，[街区测绘图](../../source-art/maps/world-atlas-v3/07-r4-geographic-plan.svg)记录坐标与道路。运行 `npm run data:generate` 更新[第六章目录](../../src/cocos/assets/scripts/data/chapters/chapter-06/MapCatalog.ts)。R4 是美术和地形使用的区域编号，章节归属为第六章。

[街区地图](../../src/cocos/assets/scripts/data/chapters/chapter-06/Areas.ts)单独构建 F01 至 F17、16 间室内和 F13-D 地下令厅。24 条街区道路中，F12 至 F13 和 F13 至 F14 保留条件标记，检查路面时两端均可通行。[建筑和街道](../../src/cocos/assets/scripts/data/world/RegionalArchitecture.ts) · [夜景资源](../../source-art/maps/black-crown-v2/README.md) · [室内落点](../../src/cocos/assets/scripts/data/world/CrownVisits.ts) · [地下令厅](../../src/cocos/assets/scripts/data/world/PalaceDungeons.ts)

[地图测试](../../src/cocos/tests/campaign-maps.test.ts)检查区域资源、据点寻路、跨图回程、室内入口和街区连通性。区域测绘路线与主线解锁分别验证。

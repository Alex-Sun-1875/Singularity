# 第三章 · 风暴河湾

2026-12-14 起，dev 和 test 在常规旅程中接续[第三章主线](../../../docs/design/chapter-three-riverbend.md)。[五图实景与资源说明](../riverbend-field-v1/chapter-three.md)。下文为旧版试走记录，标题页和查询参数的入口已撤下。

## 2026-12-13 试走记录

[直接进入风暴河湾](http://127.0.0.1:7469/?view=2d&player=3d&expedition=3) · [四张分区原画](03-paintings.jpg) · [全部区域](regional-paintings.jpg) · [区域原案](../../../docs/maps/campaign-chapters-03-08.md)

在仓库根目录运行 `npm start -- test`。[打开游戏](http://127.0.0.1:7469/?view=2d&player=3d)，从标题页点「第三章 · 河湾」，或在旅途中点小地图 → 第三章 → 进入河湾。

五张地图和室内都使用主游戏的角色、血条、职业资源、任务追踪、背包、技能、移动控制和地图。进入时复制旅途状态，保留原角色的等级、职业、装备和已解锁技能。没有存档时使用初始角色。测试档的河湾地图可自由探索，第三章主线、敌群和奖励尚未开放。地图或暂停菜单里的「离开河湾」返回出发时的日志或标题，探索和物品消耗不会写回存档。

早期版本在 Cocos Web 测试档验证了标题直达、日志进入、五图切换、引魂灯塔门内外、归帆镇寻路、角色技能、背包和返回。横屏触控模拟覆盖 844×390 和 932×430。返回日志后核对了原角色、位置、装备、进度和本地存储。TapTap 真机待验收。

## 建议走法

- 到万丧钟堂选择「进入沉钟会盟殿」。沿东翼旋梯下到沉舟墓室。西侧有石棺，东侧有摆渡簿，池边两条路在北面壁龛会合。沿南侧石阶可回到正厅。

- 在引魂岬的符文阵选择「传送至雾灯外海」。过礁桥，去漂尸湾坐船，抵达船坞的税船泊位。
- 沿船台找到双槽分水台，进入沉钟禁域。沿检修道到沉钟下殿，穿过镇闸广场，从封潮前厅回万丧钟堂。这条路可以反着走。
- 往西南穿过集市和麦田，在埋船人的麦地转进湿地。沿北岸找拆船厂，或穿南边的麦田，在漂舟圩转往船坞。千棺坞可回河湾南岸。

鼠标移到场景里，滚轮向上拉近、向下拉远。室内和室外分别记住视距，出门时恢复原来的室外视距。点小地图或按 M，左侧选择据点，右侧选择当前地图上的传送阵。相同目的地的不同入口分行编号。点击「前往标记」自动寻路，抵达后确认传送。移动摇杆或按 WASD 能接管移动，也可以离路探索。靠近地标点交互提示或按 F，按 B 打开背包。水面、断崖和建筑基座有阻挡。

## 当前原画与通行

风暴河湾已按[双钟宫殿原画](../palace-exploration-v1/README.md)重绘万丧钟堂外景。首轮试走时，[风暴河湾](../../../src/cocos/assets/resources/atlas/riverbend.png)、[雾灯外海](03-shoals.png)、[听骨湿地](03-fen.png)、[潮闸船坞](03-dockyard.png)和[沉钟禁域](03-sanctum.png)的原画直接作为行走画面和两种地图的底图。道路和门槛按原画标定，通行数据独立保存，角色与传送阵实时显示。船坞以闸桥和干船台定位，沉钟下殿的落脚点在悬钟前的南侧环廊。同步入口见[试走数据同步](README.md#直接使用区域原画)。正式实景按[地图制作流程](../../../docs/maps/map-art-style-v1.md#地图制作流程)参照这五张原画另绘。

## 早期拼装试验记录

以下为早期试验的数据和材质记录。当前地图以[区域原画](regional-paintings.jpg)为准。原地表拼装脚本已移至 [bake-material-study.py](bake-material-study.py)。

### 地表实景

2026-12-13 按石桥镇的白天受光、断岳高地的作业区宽度重新整理了五张外景。[岸线与街区轮廓](shorelines.py)、[建筑和作业区](settlements.py)、[地表配置](../current/surfaces.json)随烘焙器维护。外景地标、房间和传送阵仍使用原来的地点编号。

- 风暴河湾沿西北岸布置归帆镇后街，东西两岸由几座低岛连接。树冠压暗墓园和风口，灯火只落在建筑周围。
- 雾灯外海以深蓝礁海、砂岩小径和岛间栈桥辨路。听骨湿地用扭曲的柳树、泥沼与潮池切分芦荡，收割过的麦地集中在农庄周围。
- 潮闸船坞沿三处闸口安排干船坞、仓街和装卸岸。只在水道上铺设桥面。陆地使用碎石和湿土，货仓与起吊区沿街铺扇石。船只需要连通外海，整个水线要避开陆地和桥面。
- 沉钟禁域的石室与长廊共用连续地板，井口架桥。镇闸广场、长厅和下殿以黄铜镶边和暖色壁灯辨认。

实景俯视图和移动场景使用相同的岸线、色调、灯光和物件坐标。五张图共 100 个据点，141 条标注路线均按角色半径复查，21 艘船的水线避开了陆地和桥面。

此前的材质与采样试验

[地表材质采样](river-surface-review.jpg) · [材质局部](river-materials-crops.jpg)

### 建筑探索

[墓室原尺寸](riverbend-crypt.jpg)

从引魂岬沿北岸向东，点「迟死者墓园」或正门下方的台阶，到达后选「进入迟死者墓室」。左侧石棺里放着明早的船衣，右侧两具石棺上有船纹，东北角留着葬簿。在调查点按 F 或点交互提示查看线索。在出口选择「返回风暴河湾」可回到同一道门前。双向渡口同时提供本地建筑和跨图出口。

五张图分别有 9、6、7、5、6 处可进入的建筑，共 33 处。它们沿用五种室内格局，见闻与到访记录按地点分开。每间有三个调查点和一个出口。小地图、地点图和游戏场景共用同一张室内图，按墙面、石棺、桌椅、货堆和灯座脚下的范围阻挡。室外跨区入口仍通往原地图。布景小屋、摊位及野外物件没有室内，试走不发物品、不推进主线。

### 雾灯外海

旧雾灯旁有火盆，失舵塔靠着树丛，归航灯室外是系缆桩和晒鱼架。双船坞和漂尸湾的船按水线与船宽选位，斜桅沙滩保留剧情中的搁浅残船。滩边石草复用项目素材 `countryside-edges-v1`，灯杆、工作台与残船取自 `story-prop-watch-lamp-v1`、`story-prop-repair-bench-v1`、`shipwreck`。

可平铺的材质直接取自前两章。其余材质在原始尺寸下沿色差小的路径拼合边缘，单独保存在第三章的 `surfaces` 目录。岸边礁石和草丛按 `terrain-props` 的 4 列 3 行裁切。地点图按实际落点缩绘，行走时直接取图集里的裁片，合批绘制。

### 尺度和通行

每张地图的外接范围为 360×240 米，含水面和不可达地形。合计 432,000 平方米。第一章 20 张地表与 6 张地下地图同口径为 459,624 平方米，第二章 19 张地表和 5 张地下地图为 442,368 平方米。以上均不含室内、附属地宫。这里的每个据点是同张地图内的地点，靠近后可调查并查看见闻。

| 地图 | 据点 | 连通地面占比 | 空间与路线 |
| --- | ---: | ---: | --- |
| [风暴河湾](http://127.0.0.1:7469/?view=2d&player=3d&expedition=3) | 20 | 63.4% | 北岸镇区连通，南岸麦地可横穿。经过两条水渠进入船坞 |
| [雾灯外海](http://127.0.0.1:7469/?view=2d&player=3d&expedition=31) | 20 | 45.8% | 岛内可以绕行，跨水走栈桥，归航灯室另有回程 |
| [听骨湿地](http://127.0.0.1:7469/?view=2d&player=3d&expedition=32) | 20 | 60.3% | 连片草甸围绕水道，南北两岸分别有近路 |
| [潮闸船坞](http://127.0.0.1:7469/?view=2d&player=3d&expedition=33) | 20 | 50.6% | 三道水槽切分作业面，横渡靠桥，双槽分水台有地下侧门 |
| [沉钟禁域](http://127.0.0.1:7469/?view=2d&player=3d&expedition=34) | 20 | 34.2% | 从钟堂的前厅和船坞的检修道两侧进入，在悬殿内外绕行 |

占比按半米碰撞格计，实际通行还需容纳角色半径。章内十组通道可双向通行。灰井升台接原有跨章试走入口，不计入十组。

| 出发地点 | 对岸或门内 |
| --- | --- |
| 河湾 · 引魂岬 | 外海 · 引魂石阶 |
| 河湾 · 无风鸣钟岭 | 外海 · 归航灯室 |
| 河湾 · 埋船人的麦地 | 湿地 · 埋船农庄 |
| 河湾 · 千棺港 | 湿地 · 千棺坞 |
| 河湾 · 剖潮双渠 | 船坞 · 西渠入水口 |
| 河湾 · 吊王天钩 | 船坞 · 东渠入水口 |
| 外海 · 漂尸湾 | 船坞 · 税船泊位 |
| 湿地 · 漂舟圩 | 船坞 · 夜航巷 |
| 河湾 · 万丧钟堂 | 禁域 · 封潮前厅 |
| 船坞 · 双槽分水台 | 禁域 · 堡外检修道 |

### 走查记录

- 2026-12-13，Cocos 测试档 Web 预览。用游戏的寻路器按 0.32 米角色半径核验 100 个据点、141 条路线和 223 段折线。同图不同据点的 1,900 个有方向的起终点组合均能得到无碰撞路线。
- 用游戏角色依次抵达全部据点和沿途转折点。在每张图各找一段远离标示道路、桥面和广场的空地，手动输入方向连续横穿 18 米。按 10 组双向连接共换图 20 次，返回标题后原旅程对象和本地存储未变。
- 844×390 横屏触摸模拟，点按主图的万丧钟堂标记，抵达后选择「进入沉钟禁域」，从封潮前厅选择「返回风暴河湾」。另检查了拖动接管寻路和区域切换。钟堂、闸门与地下入口的 10 个门槛坐标均已用角色点地寻路复测。点到基座时会走到门前，换图仍需单独点按钮。

### 入口美术与调查

墓门、港镇房屋、钟堂与闸门及五张室内原图由云端 OpenAI image_gen 生成。[来源和提示词](../current/riverbend/river-art.json)记录原始文件及参考关系。墓门有效画幅为 1244×1243，双契宅邸按原门面重绘，有效画幅从 565×604 提升到 1136×1218。树木来自[前两章的树木原稿](../landscape-palette/tree-source.png)。港口的商船、绞盘、桩灯、店铺、堡垒、晒鱼架、柳树、墓龛和火盆来自 [九格透明原图](../current/riverbend/03-harbour.png)，已检查独立裁片和水线。新入口与普通物件共用一张 3584×3072 图集。室内按需加载单张 1536×1024 图，覆盖 18×16 米的探索空间。

游戏外景沿用前两章的探索镜头，默认正交半高 4.6 米，滚轮范围 3.6 至 13.5 米。室内范围为 2.8 至 4.65 米，最远视距受房间宽度和屏幕宽高比限制。接近门前时只平移取景。第三章旧版地表材质沿用前两章 [painted-ground-v3](../../../src/cocos/assets/resources/flat2d/terrain-v1/painted-ground-v3.effect) 的世界坐标采样和交界混合。原始彩色地表、第二层地表、道路、庭院、水面或深坑、桥面分别按米平铺。四块网格共用材质，镜头跨过分界线时不切换贴图。

| 地图 | 基底 | 次层 | 路径 | 局部铺装 | 桥面 |
| --- | --- | --- | --- | --- | --- |
| 风暴河湾 | stonebridge-green（6.4 米） | wet-earth-v3（6.8 米） | stonebridge-lane-edge（6.3 米） | street-setts（3.6 米） | period-oak（3.35 米） |
| 雾灯外海 | schist-scree（4.6 米） | basalt-flow（5.8 米） | stonebridge-shore（5.6 米） | tidal-silt（4.8 米） | period-oak（3.35 米） |
| 听骨湿地 | forest-v3（6.7 米） | thorn-loam（5.8 米） | wet-earth-v3（6.8 米） | stonebridge-barley（8 米） | period-oak（3.35 米） |
| 潮闸船坞 | crown-fans（3.8 米） | tidal-silt（4.8 米） | grave-paving（5.4 米） | forge-setts（4.2 米） | street-setts（3.6 米） |
| 沉钟禁域 | crypt-midnight-bed（8.2 米） | jade-vein（5.8 米） | crypt-salvaged-flags（6.7 米） | crypt-fractured-bed（8.2 米） | grave-paving（5.4 米） |

`blend.png` 只提供地表覆盖范围，`light.png` 保存光照、阴影、灯光与桥沿镶边。两张控制图均为 1440×960，均不含地表底色。地点图与小地图共用 1920×1280 的 `chart.jpg`。[底图烘焙](river_chart.py)读取实景材质、控制图和 `riverGroundStyle`，按世界坐标合成静态地表。UI 精灵跳过了 3D 相机的 ACES 色调映射，所以烘焙时先完成该步。人物脚下的动态阴影只在实景显示。

岸石和小型植被复用原裁片，单独排入 1024×1024 的 `river-banks.png`，各格留出缩小过滤边距。烘焙时按落脚点从北向南排序，实景按同一顺序合批绘制，保留深度测试并关闭这批裁片的深度写入。建筑与大型道具继续使用 `river-details.png`。

[river_rooms.py](river_rooms.py) 保存各处见闻，门槛、基座与地标随地图一同生成。室内的落脚点、点击范围与障碍按原图像素标在 [ExpeditionAreas.ts](../../../src/cocos/assets/scripts/world/data/ExpeditionAreas.ts)。这些角色视角图来自 Cocos 测试档 Web 预览。生成原图与实景验收分开记录，尚未做 TapTap 真机验收。

### Web 试走记录

- 2026-12-13，测试档 Web 预览中，从潮闸船坞西渠入水口沿桥前往引水塔，检查 1180×586 和 844×390 横屏视图。对照地点图、小地图和步行画面，检查塔前石铺地、桥头水色、岸石横移与折返。抽查画面未见岸石交替闪现。五图的落点与碰撞数据保持不变，重新生成的 141 条图上连线通过通行检查。TapTap 真机待验证。

- 2026-12-13，测试档冒险日志入口。1440×740 桌面和 844×390、932×430 三倍像素横屏模拟中，从小地图点进第三章，进入引魂灯塔再回到门外。检查弓与火杖角色、五个区域和沉钟禁域的通道。退出后恢复第三章日志，原场景、角色坐标、生命、装备、物品、进度、任务凭证与浏览器存储保持不变。

- 2026-12-13，在 3840×1907 窗口的引魂岬验证了默认视距、滚轮两端和 F 键交互。对比图统一使用原来的 11.25 米正交半高，局部裁片按镜头横向偏移对齐。1600×800 窗口内进出灯塔，室内缩放后返回门前仍保留室外视距。844×390 三倍像素横屏模拟中复查五图、灯塔内外和返回原日志。TapTap 真机表现待验证。

- 早期地表采样试验曾增加两次纹理采样。横移经过旧雾灯前的原拼缝处，未见贯穿路面的竖线。因草叶和碎石的明暗反差过强，现已移除这两次采样。

- 本次材质对比固定相机与角色站位，原尺寸局部按相同像素范围裁取。五图分别检查了六个材质槽的实际贴图尺寸及铺设周期。更换材质前后的据点、通道、路径、建筑物、调查信息和阻挡区数据一致。

- 在同一角色落点对照双契宅邸和旧雾灯。局部对照图按原像素裁自 3840×1907 的 Web 预览，保留镜头尺度差异。沿旧雾灯前的滩地横穿原接缝，检查两道竖线、台阶两边的道具和系船处。另在 844×390 横屏模拟里查看宅邸和三座灯塔。

以下为早期独立试走界面的历史记录。新版交互验收见页首。

- 3840×1907 鼠标和 844×390 模拟触控均从墓园台阶前点门、进入、点空棺调查、查看葬簿，再返回同一门槛。模拟触控另从引魂岬点地图上的墓园，再用室内地图走到葬簿。
- 逐一进出 33 处，走过 99 个调查点及出口。检查换图后原旅程对象和浏览器存储保持不变。另测十对区域连接的两个方向，及五张图各 18 米的离路行走。
- 美术走查看了北岸墓门、墓室、灯塔、酒馆、水闸、钟堂和五类室内。确认在门前停下时墓顶和钟堂塔尖完整，入口按钮与人物分开。室内为固定视角绘制，角色、碰撞和调查为运行时实现。

### 地形与素材

[主图](regions.js)从[河湾底稿](../../../src/cocos/assets/resources/atlas/riverbend.png)的岬角、南岸和双渠定位。四张分图在 [districts.py](districts.py) 里按故事地点分别绘制陆地边界、沟渠、道路和落点。它们使用项目材质和建筑搭建，没有另配四幅区域原画。离线图册只预演原案的剧情选择，分图请在 Cocos 内查看。

早期地表拼装试验仅在临时目录中运行。当前原画与通行数据通过 [bake-walk.py](bake-walk.py) 同步。使用现有 Pillow、NumPy、SciPy 和 Cocos 工程的 tsx，[align-trails.cjs](align-trails.cjs) 用游戏的 Navigation 绕开建筑基座。烘焙脚本以 5760×3840 的中间网格计算地形边界及灯光，再输出控制图、落点、材质配置和概览。

[九件河湾素材](../current/riverbend/03-tide-kit.png)由内置 OpenAI image_gen 云端生成，文件为 `exec-4bf0f046-7224-4628-8a35-37b437e1f93b.png`。参考项目[河湾房屋](../../../src/cocos/assets/resources/flat2d/terrain-v1/river-buildings.png)。本地按网格裁切、去除边缘透明空白和排版，打入测试资源图集。美术检查与生成分开，已检查透明边缘及主要地标在实景中的尺度。未完成 TapTap 客户端真机验收。

<details><summary>原始生成提示</summary>

```text
Create ONE SQUARE transparent-background game sprite sheet, 3 rows of 3 isolated objects each, exactly nine evenly spaced objects each completely contained in its own equal square cell with generous transparent gutters, aligned centered grid, no visible grid, no ground except stone plinths, no text of any kind. A kit of medieval fantasy FOGBOUND ESTUARY assets for an original dark painterly realistic CRPG. Reference shows the precise 3/4 overhead camera and painterly construction of our game's EXISTING sprites. Replace ALL the objects with the following nine unique sprites; much more atmospheric, detailed dark weathered stone, tarnished brass, slate roofs, dark old oiled timber, hints of desaturated storm green patina, dim golden-orange window light, readable silhouettes, crisp edges, fine craftsmanship, somber. Camera looks down at a 30 degree angle, miniature realistic proportions, same visual language and consistent front facing accessible threshold. Row 1: (1) A great Gothic funeral bell hall, a monumental distinctly visible heavy brass bell in a tower above a deep OPEN dark pointed archway flanked by two lit braziers, stairs at front centre. (2) An old white limestone tapering lighthouse with a black iron lantern cage glowing amber, small lean-to at foot. (3) A large wooden sluice supporting two masonry towers with twin capstans and hanging chains, central dark arched doorway. Row 2: (4) A small grounded wooden medieval cog, dark hull, mast, furled ragged oxblood sail, wide side profile. (5) A damp reed cutters' shack on short wooden stilts with a thatched roof, worn planks, wicker traps. (6) A dockside wooden gantry crane with a big treadwheel winch and dangling hook on wooden platform. Row 3: (7) A huge verdigris cracked bronze bell resting on a low dark stepped octagonal plinth, with gold rim. (8) A stone underground passage entrance, intricate low rounded archway with stairs going DOWN into blackness, two burning wall sconces flanking the dark OPEN central passage, ivy. (9) A grouped patch of tall golden marsh reeds with several brown cattails and green swords of grass. No statues, NO people, no environment, NO backdrops or detached shadows. All nine assets complete, no clipping, no overlaps. Transparent background.
```
</details>

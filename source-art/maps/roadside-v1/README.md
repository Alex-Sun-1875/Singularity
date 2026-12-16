# 沿路设施和机关

> 本目录保留第一版原画和历史导出脚本。当前游戏采用[第二版设施和机关](../roadside-v2/README.md)，重新导出请使用第二版脚本。运行本目录脚本会把同名图集覆盖为旧版。

2026-12-15。沿用区域原画中的地貌、主路和地标。对照[石桥镇街市](../stonebridge-neighborhoods/street-source.png)、[广场](../stonebridge-town-v1/square-source.jpg)与[石桥镇](../landscape-palette/atlas-masters/stonebridge.png)、[高地](../landscape-palette/atlas-masters/highlands.png)、[河湾](../landscape-palette/atlas-masters/riverbend.png)、[地下城](../landscape-palette/atlas-masters/undercity.png)的区域原画，按行走视角重绘设施。

## 原画与导出

原画均由 Codex 内置 OpenAI image_gen 云端生成。保留[完整提示词](prompts.md)与[源图和输出校验值](sha256.json)。

- [街市](street-source.png)参考镇内街市、区域色板和广场地面。[行业设施](trades-source.png)沿用街市的木料、灰泥和高地的旧铁。[路边线索](trails-source.png)对照街市、石桥镇区域和地下城原画，前七格是残轮、折枝、抓痕树桩、断层、系绳断梁、断苇和残篱。连同部分机关和花栏，合入 1024 × 1024 的 `wayside-v1`，共 36 格。
- [地下石构](crypt-source.png)对照地下城原画与街市设施重新绘制。[矿井设施](mines-source.png)继续使用地下石构的冷石、暗铁和火光。连同路边线索末两格的岩缝树根和断链，合入 1024 × 1024 的 `worksite-slate-v1`，共 25 格。
- [地表机关](rigs-source.png)和矿井设施按状态成对裁切。绞盘、秤、拉杆、信号灯、阀轮、棘轮和试表各导出 512 × 256 的两帧贴图。以左帧为底座，只合入右帧活动部件，绞盘把手沿原轴旋转。左右帧共用底端和比例。
- 从仓库根目录使用 Python 3.10 及以上版本与 Pillow 运行 `python3 source-art/maps/roadside-v1/export.py`。脚本更新[运行贴图与清单](../../../src/cocos/assets/resources/flat2d/terrain-v1/)及校验值，保留 Cocos 元数据。地表通用图集随地图加载，地下图集和七组机关走 regional-terrain 分包。小游戏沿用 ASTC 4×4 预设。

## 接入

[地图样式](../../../src/cocos/assets/scripts/data/world/MapArt.ts)决定材质组。[场景构建](../../../src/cocos/assets/scripts/world/runtime/SceneBuilder.ts)在放置时读取既有的地下灯光和遮挡，分别调整有人居住的厅室、矿井、沉水墓室与内城的色温。地表保留浅石和暖木，高地、河湾各有偏色。机关和寻宝线索沿用同一规则。

[物件选择](../../../src/cocos/assets/scripts/data/world/InteractionArt.ts)按交互 ID 和事件 ID 匹配。设施只在可走、视线可达且高差较小的位置靠向路肩。29 处调查点以低矮的路边景物提示位置，脚印和轮痕的含义留在调查内容中。靠近小路的折枝顺着最近的路沿放置，南渡泥坡的残轮与货运调查桌分列两侧。路面没有单独的脚印、爪印、短车辙或碎片贴图。宽土路的连续磨损来自路面网格的顶点颜色，窄路和铺石路保留连续路心。桥面仍由桥梁提供。任务条件、[机关进度](../../../src/cocos/assets/scripts/campaign/common/EarlyChapterState.ts)、导航、触发点、交互半径和奖励沿用原配置。

## 核验

- 静态检查覆盖 104 个区域和 27 条寻宝线索。71 个区域使用地表组，另有 8 个城堡或石砌区域、12 个矿井或岩洞、4 个暖光厅室、9 个深层地下区域。物件映射均能解析到图集。
- Cocos Web 预览使用项目场景调试入口准备进度。844 × 390 三倍像素密度抽查 21 个区域，含 5 张使用独立底图的河湾与沉钟禁域地图。检查同一告示牌在石桥镇、余火居所、震炉工坊、禁域祭仪库的颜色和遮挡，核对七组机关的两帧。截图时临时移除游荡敌人便于观察。
- 在 932 × 430 三倍像素密度的预览中通过游戏移动和交互入口走近军需残页、街路牌、地窖插销、调查台、镜阵和旅程告示牌。检查寻宝记录、任务弹窗、地点图与小地图。沉钟下殿的再战旗和告示牌从不同方向接近。未做全剧情通关或战斗遮挡验收。
- 换掉地面贴图后，按测试进度复查 20 个区域的 29 处调查点。在南渡泥坡和白桦猎径各从两个方向走近，并检查断苇、采坑拖痕、洞窟追踪痕和猎径窄轮痕，共 8 次交互均收到对应调查内容。另从南渡货运调查桌旁进入时，附近的桌子会先响应，沿主路接近残轮可直接调查车辙。复看了白桦猎场的地点图和小地图。
- 图集重复导出结果一致，61 个裁切区域无越界或重叠。两套 TypeScript 检查、262 项现有测试、Cocos Web 预览构建及 TapTap 配置检查通过。
- 原画已生成并接入项目。最终美术效果待确认。TapTap 宿主、分包下载、压缩后的清晰度与真机触控和性能仍待平台验证。

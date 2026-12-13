# 断岳高地 · 矿桥与沿线地标

## 取材与生成

2026-12-13。前堡、军械岸、采坑和吊崖的相对关系取自[断岳高地区域画](../../../src/cocos/assets/resources/atlas/highlands.png)。按绞盘井三卫参考图的手绘质感选用旧铜磨边、锻铁暗部、厚木纹和暗红织物。地图里保留原有怪物与战斗规则。

两张 1254 × 1254 原图由 Codex 内置 OpenAI image_gen 云端生成。下表记录素材来源，实景检查单列在后。

| 原图 | 生成提示 | 运行时贴图 | 处理 |
| --- | --- | --- | --- |
| [桥梁用材](ironwood.png) | [提示词](prompt.txt) | [highland-ironwood.jpg](../../../src/cocos/assets/resources/flat2d/terrain-v1/highland-ironwood.jpg) | Pillow 用 Lanczos 缩至 1024 × 1024，JPEG 质量 94，保留完整色度。四块材质按桥板、花岗石、梁木、金属分配，铜边与铁面单独取样。 |
| [作业区地标](highland-trades.png) | [提示词](trades-prompt.txt) | [highland-trades.png](../../../src/cocos/assets/resources/flat2d/terrain-v1/highland-trades.png) | Pillow 按九宫格切分，整理透明边界，保持各物件比例，打入 1024 × 1024 图集。矩形和 SHA-256 见 [manifest.json](../../../src/cocos/assets/resources/flat2d/terrain-v1/manifest.json)。 |

地标图集按高地区域加载，桥梁材质沿用地图资源路由。两张运行时贴图使用项目小游戏 ASTC 4×4 预设。Web 预览不验证平台包内的压缩格式。

## 地形与验收

- 矿桥西侧是前堡，东侧是军械岸。两图各自显示整座桥，绞架固定在岸边，升降台和栏杆一起运动。天堑石梁保留干峡，旧栈桥保留撤离船，泄洪闸保留水渠与检修通道。
- 矿桥两侧、旧栈桥和泄洪闸以[南马累环礁的水色](https://4travel.jp/travelogue/11890744)、[木栈桥的明暗](https://unsplash.com/photos/a-wooden-dock-sitting-in-the-middle-of-a-body-of-water-v46ougzgBTQ)和[坎多卢岛的波纹](https://gokutsuma.hatenablog.com/entry/2023/12/21/103000)作目视参考。照片未用作游戏素材。
- [高地水面材质](../../../src/cocos/assets/resources/flat2d/terrain-v1/highland-water.effect)以三种尺度采样项目现有的[水纹](../../../src/cocos/assets/resources/flat2d/terrain-v1/water-v2.png)，表现浅滩的青绿、河心偏蓝的水色和随波移动的天光。水面不透明，岸石和船边沿用周围的水色，桥面下方仅轻微降低亮度。后续[各地建筑与水面调整](../regional-buildings-v1/README.md)将同一水面材质接入石桥镇和其他河渠。
- 使用 Cocos Creator 3.8.8 的 test 档 Web 预览。以已有场景工具放置角色并设置放桥剧情标记，检查升降、通路、移动和过图。未从新旅程重跑整段主线。
- 抬起及下降中从西岸推向对岸，均停在桥台前。落稳后从两侧持续前行，均停在传送阵中心约 0.42 米内。确认过图后抵达对应半桥，距阵心 4 米。低等级角色的回程提示仍然有效。地点图和小地图使用同一张实景底图。
- [矿桥实景](mine-bridge.jpg) · [两岸、渡口和水闸](water-views.jpg) · [升降及双向通行](crossing.jpg) · [区域实景选图](landmarks.jpg)。选图来自游戏内镜头，保留界面，按等比例缩放拼接。实机色彩、发热及小游戏包内贴图仍待 TapTap 验收。

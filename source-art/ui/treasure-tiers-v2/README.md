# 剑与火 · 五阶宝箱

![实际游戏贴图的闭合和开启状态](compare.png)

地图靠材质、锁扣和明暗区分箱级。开箱面板放大同一张图，能看清盖上的木纹、铆钉、凿痕和织物。五种箱子都有常规长方箱身。龙首与月桂嵌在箱面上，外轮廓留给箱盖和包角。

| 箱级 | 地图上可辨认的特征 | 开盖后 | 场景宽度 |
| --- | --- | --- | ---: |
| 青铜 | 平木盖，铜钉和圆锁压在旧橡木上 | 木板和铜铰链 | 0.94 米 |
| 白银 | 蓝木低拱盖，银箍与盾形银锁 | 藏蓝布衬 | 1.00 米 |
| 黄金 | 引导页原有的折角盖与菱形琥珀 | 酒红绒衬 | 1.08 米 |
| 龙纹 | 深红漆面，鳞纹钢带与衔红石的龙首锁 | 深红绒衬 | 1.15 米 |
| 神铸 | 黑底暗金拱盖，月桂枝环抱星芒形锁扣 | 绗缝黑绒与金铰链 | 1.22 米 |

## 场景与交互

![距离两米时的游戏截图局部](game-strip.png)

沿用[现有箱位和交互规则](../../../docs/design/chapter-treasure-sites.md)。进入场景即可看到镜头内的箱体。角色走到 1.35 米内且视线通畅、高差小于 1.2 米，才显示对应操作。走远后交互提示收起，开过的箱子保持掀盖状态。任务条件不变，开箱奖励按 [V5.2](../../../docs/design/chest-rewards-v5.md)结算。

[箱体尺寸](../../../src/cocos/assets/scripts/treasure/runtime/ChestArt.ts)按角色尺度调整。场景用[落地阴影](../../../src/cocos/assets/scripts/treasure/runtime/TreasurePresentation.ts)衔接箱底与地面。[开箱面板](../../../src/cocos/assets/scripts/treasure/runtime/TreasurePanel.ts)复用引导页的柔光和宝箱资源中的阴影，依据开合图的实际长宽比调整阴影位置。

## V5.2 奖励与领取

2026-12-17 用 Cocos Web 测试档和独立浏览器存档，在第一章坍塌礼堂触控开启神铸宝箱。844 × 390 验证了 6 点自选史诗、17 点补缺神器和 [20 点自选神器](v52-map-choice.png)。932 × 430 验证了 [1 点自选最高级宝石属性](v52-gem-choice.png)。切换选项时未提前入账，领取后返回探索。

数据调试以 20 级、种子 42、预览 20 点对照[悬链绞盘井](v52-data-lab.png)和[行会寄存](v52-data-lab-guild.png)。两者均自选缺位神器，获得二级和三级宝石各一颗。地图箱给 130 金、4 废铁、1 核心，行会箱给 30 金、1 废铁。

## 检查记录

- [坍塌礼堂的交互距离](divine-range.jpg)从上到下为 2 米、1.12 米和开启后退到 2 米。站到 1.52 米处再点击原按钮位置，不会打开宝箱。重新走近空箱可以查看结果。
- [渡口木箱](bronze-wharf.jpg)、[伪签账房的银箱](silver-preview.jpg)、[沉舟墓室的龙纹箱](dragon-preview.jpg)、[神铸预览](divine-preview.jpg)、[领取结果](divine-loot.jpg)和[祭仪内库的空箱](divine-archive.jpg)均为游戏截图。
- Cocos Creator 3.8.8 Web 测试档，Chrome 横屏触控模拟。844 × 390、3 倍屏检查五阶开合与面板，932 × 430、1.5 倍屏复查窄角落和室外箱位。共 8 个房间、1 处室外。脚本检查入场状态和箱边路径，将角色移动到指定距离，触控开启，再通过会话掷骰、领取及返回。另由[自动化规则测试](../../../src/cocos/tests/room-treasure.rules.test.ts)检查 44 间房的完整路径、存档恢复和防止重复领取。
- Web 预览的黄金箱开启、闭合贴图各有 9 级 mip，其余四阶各有 10 级。小游戏保留工程的 ASTC 4×4 预设，未做 TapTap 真机验收。

## 原画与导出

2026-12-16 使用内置 `image_gen` 生成透明底原画。以[引导页的黄金箱](../opening-journey-v1/iphone-dice.png)和[第一版木箱](references/chest-bronze-closed.png)为参考。龙纹取第二张原画的上排，下排的神铸初稿保留作来源。神铸最终采用第三张原画，减弱大面积亮金，保留暗金箍带、叶纹、星芒锁和绗缝内衬。

| 资源 | 尺寸 | SHA-256 |
| --- | --- | --- |
| [青铜与白银](bronze-silver.png) | 1254 × 1254 | `efb8539d81100e5fbe90c1662bfbe6fc8e5c8f6ba2b541670f94305a887ed75b` |
| [龙纹与神铸初稿](dragon-divine.png) | 1254 × 1254 | `b2e54d28e28c7e271e1c71e95d3a07c7a6f504d56540e6b44a78a271da4b905c` |
| [神铸](divine.png) | 1774 × 887 | `7489b34112b2b09bbe049fe084000cd569ec2633dd299b23f18a6d2eaf9ce4a7` |
| [黄金闭合](../../../src/cocos/assets/resources/ui/treasure-v2/chest-closed.png) | 440 × 305 | `01ebd95b7bf9928ccf4655c1d26bc49cec2427e4f5a1a7f750b0c31b67076c86` |
| [黄金开启](../../../src/cocos/assets/resources/ui/treasure-v2/chest-open.png) | 438 × 440 | `731568fc5aaec6c5ade3507d6553a629ad72cc6ba50fc9ecefd512195751befd` |

[生成提示词](prompt.txt)记录每次生成的参考顺序。仓库根目录运行 `node source-art/ui/treasure-tiers-v2/export.cjs`，按[导出区域](export.cjs)无损裁切八张[游戏贴图](../../../src/cocos/assets/resources/ui/treasure-v2/)。脚本检查透明边缘，保留已有 UUID 和黄金原图。十张图均使用线性 mip 过滤。

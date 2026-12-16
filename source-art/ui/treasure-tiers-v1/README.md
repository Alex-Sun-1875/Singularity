# 五阶宝箱 · 箱形与开合

> 本页保存首版素材与当时的实景。当前游戏使用[第二版宝箱](../treasure-tiers-v2/README.md)。下文的首版导出脚本会替换当前贴图，仅供追溯。

![五阶宝箱的闭合与开启对照](compare.png)

[玩法介绍的「奖励与掉落」页](../opening-journey-v1/iphone-dice.png)展示的是黄金宝箱。[引导页](../../../src/cocos/assets/scripts/progression/runtime/OpeningPanel.ts)、地图和开箱面板都直接读取原来的黄金箱贴图。五阶都用常规长方箱身，在地图上靠箱盖弧度、金属包边和锁扣辨认。开箱面板放大后能看清木纹、铆钉和雕花。开盖前后，落脚点和场景宽度保持不变。掀盖后露出空箱，便于回到房间时辨认已开过的箱子。

| 箱级 | 箱体和锁扣 | 开盖后 | 场景宽度 |
| --- | --- | --- | ---: |
| 青铜 | 旧木板平盖、铆钉铜带、圆铜锁 | 木板内壁 | 0.83 米 |
| 白银 | 高拱盖、三道银箍、菱形锁 | 藏蓝布衬 | 0.89 米 |
| 黄金 | 引导页的折角箱盖、折线金边与琥珀色菱石 | 酒红绒衬 | 0.95 米 |
| 龙纹 | 低弧鳞纹盖、黑铁包边，正面两条铜刻飞龙环绕暗红菱石 | 深红绒衬 | 1.04 米 |
| 神铸 | 暗金拱盖、卷草纹箱面与编结纹箍带，日轮圆锁嵌琥珀石 | 黑绒内衬 | 1.10 米 |

## 接入和资源

- [箱级与场景宽度](../../../src/cocos/assets/scripts/treasure/runtime/ChestArt.ts) · [场景显示](../../../src/cocos/assets/scripts/treasure/runtime/TreasurePresentation.ts) · [开箱页](../../../src/cocos/assets/scripts/treasure/runtime/TreasurePanel.ts)
- [章节箱位与发现条件](../../../docs/design/chapter-treasure-sites.md) · [路径、视线、存档与重复领取测试](../../../src/cocos/tests/room-treasure.rules.test.ts)
- [游戏贴图](../../../src/cocos/assets/resources/ui/treasure-v2/) · [导出脚本](export.cjs) · [完整提示词](prompt.txt)

2026-12-16，使用内置 `image_gen` 分两组绘制。青铜沿用[旧版木箱](references/wood-study.png)的造型，去掉箱内金币，白银简化纹饰并提高拱顶。龙纹和神铸参照黄金箱的开合视角，在[黑铁红铜](references/chest-dragon-closed.png)和[暗金](references/chest-divine-closed.png)的基础上细化金属蚀刻、压纹和磨损。每张原画左列闭合、右列开启。对照图在浏览器中并排展示游戏实际使用的十张 PNG。

| 原图 | 像素 | SHA-256 |
| --- | --- | --- |
| [黄金 · 闭合](../../../src/cocos/assets/resources/ui/treasure-v2/chest-closed.png) | 440 × 305 | `01ebd95b7bf9928ccf4655c1d26bc49cec2427e4f5a1a7f750b0c31b67076c86` |
| [黄金 · 开启](../../../src/cocos/assets/resources/ui/treasure-v2/chest-open.png) | 438 × 440 | `731568fc5aaec6c5ade3507d6553a629ad72cc6ba50fc9ecefd512195751befd` |
| [青铜和白银](bronze-silver.png) | 1254 × 1254 | `3bae9edb1d5037495a173dedeab037dd4cd355101bc2967220a0e03ff04d1be0` |
| [龙纹和神铸](dragon-divine.png) | 1254 × 1254 | `9867886210dd4b0075bef4cd36b3191dc94ab549b8bbcfdc7ad01550c14806ef` |

从仓库根目录执行 `node source-art/ui/treasure-tiers-v1/export.cjs`，按像素裁出八张新贴图，保留透明边距及已有 UUID，检查裁切边缘并跳过引导页原图。场景只加载当区所需的箱级。图纸匣和巡猎补给保留原有流程。

## 横屏实景检查

[废税房的木箱](interaction-range.jpg)在进门时就能看见，距角色约 5.37 米，位于左下方倒椅旁。[坍塌礼堂的神铸箱](divine-range.jpg)从 2 米处开始对照。两组图从上到下依次为远处看见箱体、走到 1.12 米处出现「开启」、开箱后退到 2 米处。角色退到 1.52 米处再点击原按钮位置，不会触发开箱。重新走近已开启的箱子后，按钮显示「查看结果」。

使用 Cocos Creator 3.8.8 的 Web 测试档和 Chrome 手机触控模拟。844 × 390、3 倍密度检查五阶开合与面板，另在 932 × 430、1.5 倍密度检查窄角落和按钮。本轮抽查 8 个房间、1 处室外箱位。脚本在出生点检查箱体已加载、交互未出现，再检查箱边路径并将角色移到箱边，点击实际的「开启」按钮，通过游戏会话执行掷骰、领取和返回，检查开盖贴图。自动化规则测试另行检查 44 个新增房间从入口到箱边的路线。

| 位置 | 实景 | 检查重点 |
| --- | --- | --- |
| 固定平台工房 | [黄金箱预览](gold-preview.jpg) | 与引导页使用同一张图，按原比例显示 |
| 沉舟墓室 | [龙纹箱预览](dragon-preview.jpg) | 盖面鳞纹和正面两侧的铜龙清晰可辨 |
| 坍塌礼堂 | [靠墙的神铸箱](divine-chapel.jpg) · [暗金纹饰](divine-preview.jpg) · [领取结果](divine-loot.jpg) | 任务栏下方仍可点击，开盖后能看到黑绒内衬 |
| 祭仪内库 | [明亮房间开盖后](divine-archive.jpg) | 亮地面上的箱体轮廓和落脚点 |
| 石桥镇渡口转运仓 | [青铜箱](bronze-wharf.jpg) | 复查时换入最终箱位数据，确认外墙不再挡住箱体 |

本次验证使用 Web PNG 资源。小游戏沿用工程的 ASTC 4×4 压缩预设，未执行 TapTap 真机验收。

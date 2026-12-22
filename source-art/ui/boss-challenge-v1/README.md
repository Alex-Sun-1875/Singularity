# 首领挑战 · 六幅场景画与难度徽章

2026-12-22 选用。下列图像均由内置 image_gen 绘制，[高清原画](originals/)留在制作目录，每幅首领原画为 1254 × 1254。以赫拉格定稿为构图、质感和光色参考，另外五幅各自叠加角色参考。名称、地点、首通提示和底部压暗均由游戏排版，随语言、难度和存档更新。

| 场景定稿 | 角色来源 | 生成提示词 |
| --- | --- | --- |
| [奈洛斯 · 沉钟闸室](../../../src/cocos/assets/resources/ui/boss-scenes/nailos/scene.png) | [造型参考](../../../source-art/chapters/chapter-03/bosses/tide-gargoyle/field-remaster-v1/brace.png) | [nailos](./nailos-prompt.txt) |
| [莫德兰 · 裂隘关](../../../src/cocos/assets/resources/ui/boss-scenes/mordran/scene.png) | [造型参考](../../../source-art/chapters/chapter-01/bosses/grey-captain/mordran-reforge-v2/field-v4/brace.png) | [mordran](./mordran-prompt.txt) |
| [加雷斯 · 沉渡旧栈桥](../../../src/cocos/assets/resources/ui/boss-scenes/gareth/scene.png) | [造型参考](references/verify-gareth.png) | [gareth](./gareth-prompt.txt) |
| [赫拉格 · 沉钟泄洪闸](../../../src/cocos/assets/resources/ui/boss-scenes/hrag/scene.png) | [原角色图](references/verify-hrag.png) | [hrag](./hrag-prompt.txt) |
| [渊潮巨兽 · 沉钟下殿](../../../src/cocos/assets/resources/ui/boss-scenes/sails/scene.png) | [造型参考](references/verify-sails.png) | [sails](./sails-prompt.txt) |
| [灰烬掠夺者 · 怒潮码头](../../../src/cocos/assets/resources/ui/boss-scenes/ash/scene.png) | [造型参考](references/verify-ash.png) | [ash](./ash-prompt.txt) |
| [普通、困难、史诗三枚徽章](../../../src/cocos/assets/resources/ui/boss-challenge/badges.png) | 原图 2172 × 724，游戏图集 576 × 192，每格 192 × 192 | [badges](badges-prompt.txt) |

## 实装

[挑战面板](../../../src/cocos/assets/scripts/combat/runtime/BossChallengePanel.ts)按[主线首领表](../../../src/cocos/assets/scripts/data/chapters/MainStoryBosses.ts)中的键读取插画。[共享资源路由](../../../src/cocos/release/shared/resources.json)将每幅图放在独立分包里。[RewardAtlas](../../../src/cocos/assets/scripts/shared/ui/RewardAtlas.ts)定义徽章切片和共用的雕花金框。

运行 `node source-art/ui/boss-challenge-v1/pack.cjs` 从定稿生成六张 640 × 640 运行图和一张透明徽章图集。只更新原有资源路径中的 PNG，保留 Cocos 标识。第三章的两幅插画只随开放该章的测试档交付。

复核时从首领与精英列表或再战旗进入挑战，逐位检查人物特征、背景、长名称与首通提示。每幅画应铺满 316 × 316 的左栏画位。角花盖在画面上层，姓名和地点保持固定基线。切换难度时应复用同一幅画。

2026-12-22 在 Cocos Web 测试版 844 × 390、3 倍密度下逐个打开了六位首领的挑战面板。六张原画均加载成功，每次新选首领只请求其对应的场景贴图。已核对边角、角色特征、长姓名和史诗首通提示。另在 740 × 360、932 × 430 下验证挑战与开箱面板布局。移动端真机表现待实测。

同日复核精简版。Cocos 分包预览在 844 × 390（三倍密度）和 740 × 360（二倍密度）下逐一打开六场挑战，检查 640 × 640 贴图及三枚 192 × 192 徽章切片，实测切换难度和关闭。844 × 390 下标签、触控区域及边框参数与原版相同。导出目录逐图核对资源标识和内容摘要，高清原图未随预览分包交付。TapTap 真机画质待复核。

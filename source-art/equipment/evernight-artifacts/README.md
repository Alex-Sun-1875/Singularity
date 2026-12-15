# 永夜初燃 · 四件武器选稿

[图鉴预览](index.html) 使用下面四张原尺寸透明图。名称和图标已接入游戏。图鉴属性是示例值，[四个专属被动](../../../docs/design/early-chapter-relics.md#永夜初燃专属被动提案)仍是设计提案，当前游戏保留「猎归」。

| 选稿 | 来源 | 原图横向像素范围，含首列不含末列 |
| --- | --- | --- |
| [破晓](daybreak.png) | 用户选定的附件 | 50 至 360 |
| [惊鸿](antler-bow.png) | 用户选定的附件 | 360 至 725 |
| [星陨](starfall.png) | 第四版，较长缠皮 | 767 至 1027 |
| [龙吟](thunderclap.png) | 第四版，侧面西方龙首 | 1027 至 1380 |

两张来源图均为 1448 × 1086。保留全部行，仅按列分离独立图标，逐张解码后核对 RGBA 完全一致。原画由内置 OpenAI image_gen 生成，[提示词](prompt.txt)依次记录剑弓原稿及双杖的两轮设计。剑弓取自用户回传的第三版，双杖沿用此前选稿。

## 游戏图标

执行 `python source-art/equipment/evernight-artifacts/build.py` 可重建[透明图集](../../../src/cocos/assets/resources/equipment/v3/evernight-artifacts.png)。原图顺时针旋转 41°，按有效轮廓等比缩入 256 像素方格，四格依次对应 `LC2_T_L_WAR`、`LC2_T_L_BOW`、`LC2_T_L_FIR`、`LC2_T_L_THU`。[装备美术映射](../../../src/cocos/assets/scripts/equipment/runtime/EquipmentArt.ts)优先使用这些独立图标。王庭系列图集和角色手持、背挂模型保持原样。

## 接入验收

2026-12-16，Cocos 的 `concept-2d` 测试版在 844×390 和 932×430 两种横屏视口、3 倍像素密度下验证。浏览器隔离会话中按四个职业读取第二章首胜奖励 ID，临时放入同一背包，逐件核对属性卡、拾取提示、地面图帧和名称。复查了惊鸿详情、破晓与星陨强化台、龙吟宝石页及迁移目标列表。此处验证图标和名称，未在 TapTap 真机验收。被动提案尚未做战斗验收。

## 来源文件 SHA-256

- 用户附件 `codex-clipboard-97339de9-79e0-4e7b-93a0-c56c444f31cd.png` 对应 `c9f0517022d5f412b62acbd4ba13bc28c2bd870387102ac8300a3c458b41b573`
- 双杖原图 `exec-62d6773f-0811-463b-b3ec-b3df0d023ac9.png` 对应 `96f4923d29366d29d1ace9129f23ab984ab7ff70c51b6df04432566408871363`

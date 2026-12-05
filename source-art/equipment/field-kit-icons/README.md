# 装备与宝石图标

这版以[用户指定的装备总图](user-reference.png)为外形基准，保留武器方向、刃色、弓臂和杖头的负形。人物槽、背包格、浮卡和详情优先使用同一件物品的界面图。地面拾取定位和持握模型沿用原来的资源。

## 采用的素材

| 资源 | 用途 |
| --- | --- |
| `generated-sheet.png` | 以原项目装备裁切图 `reference.png` 为参考，用云端 OpenAI image_gen 绘制六件常用装备。 |
| `artifact-refinement.png` | 以实际在用的四把武器 `exact-weapon-reference.png` 为参考，用 image_gen 细化四款王庭神器。 |
| `gem-source.png` | 只采用五颗宝石，保持绿、蓝、紫、黄、红的等级顺序。其余四格武器候选未接入。 |
| 现有装备图集 | 保留传奇武器、项链和巡卫戒指的已用原画，统一透明留白和小尺寸锐度。 |

[生成简报与采用范围](prompts.json)和[图集生成脚本](build.py)随源图保存。脚本从仓库根运行，复用 Pillow、Node 和 Cocos 项目中的 tsx。输出包含一张 1024 × 1280 的透明装备图集及五张 256 × 256 的宝石图。装备图集按物品和原画复用关系切片，不增加物品 ID。不烘焙外发光，界面不叠加光圈。装备格底纹使用同一张轻纹理。

[完整装备图集](equipment-overview.jpg) · [传奇、神器与宝石并排对照](weapons-and-gems.jpg) · [手机横屏游戏实景](game-landscape.jpg)

美术以实际生成图、图集裁切和游戏预览分别检查。对照图使用实装 PNG，非游戏截图；游戏实景取自本地 Cocos Web 预览。真机色彩、亮度及 TapTap 压缩效果仍需上机复核。

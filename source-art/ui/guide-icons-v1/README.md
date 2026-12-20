# 玩法介绍 · 兽爪与护送盾徽

## 生成记录

2026-12-20 使用 Codex 内置 OpenAI image_gen 分别编辑项目已有的两枚透明底菜单图标。各自只使用表内的对应图标作为参考。选用的两张 1254 × 1254 RGBA 原画保留在本目录。

| 用途 | 参考图标 | 定稿原画 | 游戏贴图 |
| --- | --- | --- | --- |
| 灵兽合成 | [鹿首](../../../src/cocos/assets/resources/ui/quiet-bronze/automation-hunt-v5.png) | [paw.png](paw.png) | [guide-paw-v1.png](../../../src/cocos/assets/resources/ui/quiet-bronze/guide-paw-v1.png) |
| 护送委托 | [双剑](../../../src/cocos/assets/resources/ui/quiet-bronze/automation-battle-v5.png) | [escort.png](escort.png) | [guide-escort-v1.png](../../../src/cocos/assets/resources/ui/quiet-bronze/guide-escort-v1.png) |

### 兽爪提示词

Edit this small transparent RPG menu icon. Replace the silhouette completely with ONE new symbol as described below. Keep the original square transparent canvas and the same restrained, pale antique champagne-gold color, softly beveled edges, minimal honey-bronze lowlights and gentle top light of the reference icon. Strong graphic silhouette, clean shapes, flat frontal view, crisp antialiasing. Readable as a small solid pictogram at 35 pixels. Centered at 82% scale. Everything outside the symbol is fully transparent, including gaps. No background, no circular badge, no frame, no glow, no outer shadow, no lettering, no extra accents. Replace the deer head with a golden wolf paw PRINT, toes pointing up. A single broad three-lobed central paw pad at the bottom, FOUR clearly separated oval toe pads in an arch above it, two taller in the middle. Each toe ends in a short pointed claw tip. Medium-wide transparent gaps make all five gold shapes distinct at a glance. No fur, no face, no antlers.

### 盾徽提示词

Edit this small transparent RPG menu icon. Replace the silhouette completely with ONE new symbol as described below. Keep the original square transparent canvas and the same restrained, pale antique champagne-gold color, softly beveled edges, minimal honey-bronze lowlights and gentle top light of the reference icon. Strong graphic silhouette, clean shapes, flat frontal view, crisp antialiasing. Readable as a small solid pictogram at 35 pixels. Centered at 82% scale. Everything outside the symbol is fully transparent, including gaps. No background, no circular badge, no frame, no glow, no outer shadow, no lettering, no extra accents. Replace the crossed blades with a protective escort emblem: a single upright medieval heater shield with a proud high center, short sloping shoulders, gently curved sides tapering to a point at the bottom. Broad softly faceted warm gold face. One narrow dark bronze recessed border following the contour, and a simple thick four-point north star cut out through its center as the only motif. Elegant, very simple and bold. No swords, wings, helmet, fire, ornaments or rivets.

## 运行贴图

以透明度大于 90（满值 255）的像素确定边界，四边各外扩 4 像素。Pillow 以 LANCZOS 等比缩小，兽爪长边 106 像素，盾徽长边 109 像素。居中合成到 128 × 128 透明画布，坐标向下取整，导出 RGBA PNG。沿用鹿首的纹理导入设置，分别分配独立 UUID。

| 文件 | SHA-256 |
| --- | --- |
| paw.png | `69fbee5500845b5b1515e555559f432acb4c743036911367ce3500d6f15b1cec` |
| escort.png | `a18f41de495437924024e7e0ac207090b8930f7c62b1d6226340f6eac4a12487` |
| guide-paw-v1.png | `6d287c08070020c2e7e988621478aee9247754f7edeae236685fb0afa26ecb1e` |
| guide-escort-v1.png | `90b2ee218bf2ce7f6e244f97d44c9e0602953e552a2cfd93627cb96bb7b6f7d2` |

## 美术验收

44 像素图标区域内，兽爪的四个趾垫与掌垫分离可辨，盾徽的星形镂空可见。深色菜单底与浅色对照底均无矩形底色。

## 接入

[OpeningArtwork.ts](../../../src/cocos/assets/scripts/progression/runtime/OpeningArtwork.ts) 仅在玩法目录的 pets 和 story 使用新图标。其他入口保留原来的生命属性、篝火、鹿首与双剑素材。

2026-12-20 在 concept-2d Web 预览中检查了 844 × 390 横屏和 915 × 412 模拟安全区。九项图标均已加载，护送委托和灵兽合成可点开并返回目录，两枚图标在返回后正常显示。未进行 TapTap 真机验收。

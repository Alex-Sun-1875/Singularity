# 归途之戒 · 红宝石配色

2026-11-22 使用云端 OpenAI image_gen 为[雕金版](../homeward-ring-v3/ring.png)生成红宝石配色参考，原图为 1254 × 1254 RGBA。取样参考中的红色色相和亮度，用 Pillow 将配色合成到前一版 640 × 640 RGBA 资源的青绿像素上。戒身轮廓、透明通道和金色像素逐像素保留。

- [运行资源](../../../src/cocos/assets/resources/equipment/v3/homeward-ring-v4.png)
- SHA-256 `a225f07b16cc6353d1fe6f942c851a21455f0cf01e8bca80638a846adf078fbb`

## 游戏验收

正常 `test` 档 Web 横屏预览通过 844 × 390 和 932 × 430 的合成和穿戴检查。合成页大图和背包小图均显示红宝石配色。TapTap 真机待验收。

## 生成提示词

> Perform a precise colorway edit of the provided fantasy signet ring. Keep this exact item, exact composition, three-quarter viewpoint, same shank, exact gold compass relief, oval gold bezel, gold leaves and all ornamental placements. The requested change is to replace ONLY all peacock-teal surfaces with RED surfaces: the smooth oval enamel inlay under the gold compass becomes deep garnet / wine red with clear ruby scarlet specular highlights, and the faceted central inset and shoulder gems become cut ruby with bright crimson highlights. Make the oval red field clearly recognizable as ruby red, not brown or pink, even at small inventory icon scale. Maintain the depth, texture, reflectivity, and dark shades that already describe these areas. All gold stays the same yellow-gold, including the compass star, bezel, braided trim, leaves, claw settings, and ring band. Preserve the original exact silhouette, angle, framing and transparent opening with alpha. Same single ring and transparent surroundings. No extra ornament, particle, glow, text, new shapes, crop, props, or visual changes beyond the teal-to-red replacement.

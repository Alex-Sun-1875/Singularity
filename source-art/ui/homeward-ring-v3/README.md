# 归途之戒 · 雕金版

2026-11-22 使用云端 OpenAI image_gen 从[首版暗金罗盘](../homeward-ring-v1/ring.png)重绘，保留戒身轮廓和罗盘戒面，加入双层编绳金边、卷叶浮雕和蓝绿切面宝石。原图为 1254 × 1254 RGBA。使用 Pillow 清理剪影外侧和戒环开口内的零散像素，保留抗锯齿边缘，按比例缩放至 525 × 576 后居中置入 640 × 640 RGBA 画布。

- [青绿配色存档](ring.png)
- 当前游戏采用[红宝石配色](../homeward-ring-v4/README.md)。
- SHA-256 `f3a6db222eb40484dbdbab260a358a7b921d34212d62ce79454e40b87b1eafe4`

## 游戏验收

正常 `test` 档 Web 横屏预览通过 844 × 390 和 932 × 430 的触控合成与穿戴。已检查合成大图和背包小图；小图仍能辨认金色罗盘与青绿戒面。TapTap 真机及用户美术确认待验收。

## 生成提示词

> Use the supplied Homeward Ring as a strict silhouette and identity reference. Redesign this particular original dark-fantasy RPG signet ring as an opulent master goldsmith’s artifact. Keep its bold solid tapering shank, oval oversized seal, open elliptical hole, same three-quarter top view, deep peacock teal face and the centered four-point wayfinding compass relief. Make it visibly more luxurious than the reference through larger forms that remain legible at inventory icon scale: smooth rich antique yellow gold with dark warm recesses, a doubled stepped gold bezel with finely braided inner lip, broad elegant gold scrollwork rising up both shoulders, a symmetrical pair of saturated faceted teal gemstones mounted on the shoulders (the near one fully visible, far one partially visible), and a small glint of faceted blue-green crystal set into the very center of the original crisp GOLD compass star. Deep teal inlaid translucent enamel on the seal behind the star, with a few small discrete gold direction marks near its boundary. Concentrate fine engravings at the shoulder and border only; a large star, smooth polished band and crisp bezel highlights give the image a clear graphic hierarchy. Premium hand-painted fantasy item art, warm luminous contour light, selective painterly highlights and broad color planes; retain the warm aged look and sculptural volume of the reference while reducing photographic scratches, pitting and dirty microtexture. Fit one complete subtly angled ring inside a 1:1 canvas with 8% breathing room, no cut-off. Actual transparent background and completely transparent hole. No floor, text, floating particles, halo, logo, borders or other props. Avoid skinny silver bands, white metal, and an all-gem star replacing the seal.

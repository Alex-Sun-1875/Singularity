# 归途之戒

2026-11-22 使用云端 OpenAI image_gen 生成一枚独立的透明底道具图。原图为 1254 × 1254 RGBA。使用 Pillow 将 alpha 边缘收窄一像素，再用 Lanczos 缩放为 640 × 640。现作为[雕金版](../homeward-ring-v3/README.md)的外观参考。

- [首版存档](ring.png)
- SHA-256 `042826A89C01B40E636B6B4F4BAD048F22F8841CE6FC8F37BEC4E5EB1DADB297`

## 生成提示词

> Create a single isolated item icon for an original dark-fantasy action RPG. An engraved antique smoked-gold / bronze signet ring with a substantial tapering band, recessed dark teal patinated face with a four-point compass-star engraved in its metal, and hand-cut path motifs on the shoulders. Three-quarter top view so the hollow shank and raised face read clearly. Antique warm edges, oxidized shadowed recesses, controlled painterly-realistic side light. Restrained and weathered rather than ostentatious. One ring occupies approximately 80% of the square canvas with alpha all around and through the ring aperture. Transparent background, centered, no cast shadow, bloom, scene, text, logos, borders, UI or other objects.

## 游戏验收

正常 `test` 档 Web 预览在 844 × 390 与 932 × 430 的 3 倍密度横屏视口通过触控合成与穿戴。较大视口模拟了非对称安全区。部分材料存档验证了禁用合成和跳转到「吊崖旧索」图纸线索。TapTap 真机和用户美术确认待验收。

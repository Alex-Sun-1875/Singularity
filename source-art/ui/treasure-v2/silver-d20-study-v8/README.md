# 银骰材质提案 · 亮银钛合金

## 生成记录

内置 OpenAI image_gen 以[第七版](../silver-d20-study-v7/silver-16.png)为底稿，提亮金属切面，消除棱边蓝紫色，保留加工纹路和刻字。生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。用 Pillow 按原比例缩至 518 × 518，以轮廓遮罩合成至[原版画面](../../opening-journey-v1/05-dice-pair.png)的 (1007, 284) 位置。

SHA-256 `aa7fd566fa2426b7678d475af18c1d678cab518c4533c1f76b8183b8e122d85d`

## 美术检查

已核对原图和844 × 390 横屏静态预览。切面呈亮银色，棱边反射为中性银白，中心 16 点清晰可读。仅作设计留档。

## 接入状态

仅为静态提案。未修改游戏资源、着色器或动画。

## 生成提示词

Use case: precise-object-edit. The input is the exact previous design of a brushed titanium D20 for a game. This is a very narrow two-part color/material correction to the supplied image. Render ONE square image, with geometry, camera, source lighting direction, exposure of background, composition, silhouette, numbers, relative facet shading, microtexture and engraved detail locked to the input.

1. REMOVE every trace of blue, violet, purple, cyan, rainbow and bronze tint from ALL the thin chamfered edges and vertex glints, including the top vertical ridge, around the central triangle, lower vertex, corners and outer silhouette. Replace these colored strips with NATURAL UNCOATED POLISHED SILVER METAL. All bevels should be strictly neutral achromatic titanium silver: thin, clean, machined reflective facets with alternating narrow silver-gray shadows and glints of bright neutral silver WHERE THE LIGHT HITS. No colored reflection lines whatsoever, no painted outlines, no continuous glowing white lines. The background may retain its exact original dark colors.
2. Bring the solid titanium planes a little closer to bright neutral silver by lifting their midtones slightly, about 8–10 percent, and removing the warm brownish cast. Light silver on the front face, medium silver on the side faces, keep convincing darker silvery metal on the underside with a little extra soft reflected fill for readability. Preserve all the original face-to-face differences in brightness and the rich metal contrast. Protect the brightest highlights on the 7 face from clipping. Keep its tactile directional brushed grain and subtle machining marks clearly visible. Aim for premium precision satin-silver titanium, not mirror chrome, not white plastic, not dull flat grey. No icy blue cast, absolutely no blue, purple, gold or colored edges.
No redesign. Keep the dark, deep-cut numerals and their tiny polished interior cut walls EXACTLY as in the input. Exact front and side numbers, typography and rotations: large upright 16 on the central triangle, rotated 7 to left, 13 to right, 15 immediately below, upper faces 20 and 18, sides 11 and 12, lower facets 4 and 2. Sharp focus throughout. Keep the simple flat triangular planes, the exact orientation and scale, all six outer corners fully visible, same dark vignette behind. No added triangular decorations or outlines, no text labels, sparkles, extra objects, new glow effects or other changes. One centered die, same square crop.

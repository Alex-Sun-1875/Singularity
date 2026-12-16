# 银骰材质提案 · 拉丝银

## 生成记录

内置 OpenAI image_gen 以第一版高光银和原版银骰局部为参考生成 [16 点特写](silver-16.png)，尺寸 1254 × 1254。原版局部来自[幸运之戒结算画面](../../opening-journey-v1/05-dice-pair.png)，起点为 (1007, 284)，大小为 518 × 518。用 Pillow 将设计稿缩回原尺寸并按骰子轮廓遮罩合成。

SHA-256 `2361060122824305ebfceb25823f1d53da95ae62f14054b279614ddbf015c442`

## 美术检查

已检查 844 × 390 静态合成。正面 16 点可读，棱边保留窄幅高光，侧面比正面暗。仅作设计留档。

## 接入状态

仅作静态材质参考，未替换游戏资产或着色器，未验证转动效果。

## 生成提示词

Use case: precise-object-edit
A material-only revision for the existing silver D20 of a dark, grounded medieval fantasy RPG. Create a single beautiful square, finished 3D material concept, as if carefully photographed by a master silversmith.
Image 1 is the edit target. Its bright white reflective chrome is far too bright and too shiny. Image 2 is the original grey in-game die. Keep VERY CLOSE to image 2's dark overall exposure and middle-grey silver tone, but replace the flat bland surface with a tactile, substantial, hand-finished solid sterling silver material. Keep exactly the shape, framing, size, dark navy vignette background, pose and placement of the numbers.
Specific art direction: heavy, beautifully finished, pewter-toned brushed silver, fine satin-lapped planes, smoky cool grey midtones and charcoal reflected side facets with just a suggestion of warmth. The large front triangular face is a restrained MEDIUM GREY, approximately #858b92 at the center with a soft short curved diffused reflection over a small part of it. Side faces #444b53 to #6c737a. The vast majority of the die must be medium to deep grey. No broad white reflections. Only hair-thin restrained glints on the very slim, carefully burnished bevels, polished where fingers would have touched. Visible subtle directional machining grain on the faces changing direction between planes, very fine satin tooling marks and micro scratches visible in raking light, some darker silver oxidation ONLY just within fine recessed incised triangular border lines. A sense of satisfying weight, subtle variation in roughness. Elegant under a low-key, soft, controlled window light from the upper left. Balanced natural low sheen, tiny warm bounce of the room on the bottom right bevel, rich dimensional contact shading in the carved grooves. No glitter, no flare, no star highlight, no halo, no white glow, no mirror-like chrome, no frosted white, no bright blown out areas. No grime, no rough stone or concrete, no battle damage, no excessive scratches, no ornaments.
Numerals: preserve the exact locations and rotations from the reference and the same refined serif. Upright center '16' MUST be easy to read at phone size. Deep crisp recessed dark charcoal enamel numerals with fine light-catching silver-cut inner rims. Exactly one number per triangle. Upper left 7, upper right 13, lower center 15, far left 11, far right 12, upper slopes 20 and 18, lower slopes 4 and 2, as in the reference. Preserve the hexagonal silhouette and all six vertices with the same negative space in the frame. No other text or objects. This is a single dark silver die, no UI, no labels and no collage.

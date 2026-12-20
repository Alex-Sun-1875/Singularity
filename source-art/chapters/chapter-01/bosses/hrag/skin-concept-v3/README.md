# 赫拉格地狱犬外观 · 疏火版

> 本页的历史预览或试稿已[移到项目外](../../../../../../docs/assets/README.md)，可按原路径追溯。

黑色亮毛、低头宽肩、厚胸和更有分量的前爪是主要识别特征。保留单头四足。体型在本轮概念中以比当前底模约大一成半为目标，轮廓和落脚位置需在接入时按游戏镜头复核。

| 部位 | 设计 |
| --- | --- |
| 毛发 | 保持深黑毛色。沿额头、鬃边、背脊和臀部的毛流铺几组清晰的冷银亮泽。 |
| 身上火焰 | 火点分布在颈后、胸侧旧伤、脚踝和尾根。亮橙集中在短焰内芯和旧伤裂缝，火点之间留完整的暗毛面。 |
| 脚底火环 | 单圈不规则炭火覆盖四爪周围，外缘约为前后脚落地跨度的 1.6 倍。亮处是少量短焰和余烬团，其他段用焦灰和低层暖雾接开。环随角色落脚位置常驻。 |
| 俯视镜头 | 先读低头、厚肩、前爪，再读亮毛和脚环。火焰间留空，脚底保留地面和爪部接触轮廓。 |

## 造型参考

- 大都会博物馆的青铜像将三头处理为不同动物特征，给头颈造型提供层次参考。[Pluto and Cerberus](https://www.metmuseum.org/art/collection/search/206757)
- Supergiant 的《Hades》插画通过各头的表情、眼口和深浅色块建立清晰的轮廓。项目借鉴明暗层次和显形方式。[Supergiant 官方插画](https://images.ctfassets.net/5owu3y35gz1g/6WRxehYWOAoadFucK9Wv9J/df264ff6f8559c85bb4fc69ce8f24b5c/Hades_About_Image_01.png)
- 伊兹·梅德拉诺为《战神 III》探索的三头犬弃案以灼伤说明材质，并让火集中在喉部。项目由此保留左肩焦壳、眼口和地面上的少量暖光。[PlayStation 官方创作记录](https://blog.playstation.com/archive/2011/05/25/god-of-war-iii-how-to-make-a-monster/#:~:text=The%20Cerberus%20was)

## 文件与检查

| 文件 | 用途 | 尺寸 | SHA-256 |
| --- | --- | --- | --- |
| skin-design.png（已归档） | 疏火版左前三分之四与右侧高机位概念 | 1774 × 887 | `34c9a0835c8407cc989934d871217bbb931987398a2ca1cadfe3933586e03923` |
| `battle-comparison.png` | Cocos 原帧与同机位设计示意 | 1266 × 1271 | `3d0d5e62baf7bf15273d4ce9a2c5e8791eec980fd0ac4efde78dd42bbfdf6577` |

使用 OpenAI 内置 ImageGen，以项目自有地狱犬稿与断轮磨坊实战帧出图。实战示意用本地遮罩合成。对照确认主角、武器和局部遮罩外的像素未发生变化，并在 844 × 390 的单幅战斗尺寸检查了毛发高光、低头宽肩轮廓和余烬环的辨识度。游戏内材质和特效接入待做。

## ImageGen 提示词

### 疏火版设计

```text
Use case: precise-object-edit
Image 1 is our own current Hrag hellhound concept with excessive flames. Redesign that same character in two full-body views as a heavy, grounded, Cerberus-inspired underworld guardian for an original medieval dark fantasy game. Keep a SINGLE real wolf head, four legs, the left ear notch, naturally long wolf muzzle, the main compositional views, charcoal-to-black satin-gloss coat with strong clear steel-silver highlights on head, ruff and flank, orange eye, and the dry cinder slabs and small cracked ember seam on left shoulder. No external franchise designs, no chains or skull jewelry. Broaden the physical chest and shoulder, lower the head a little into a poised pouncing guard posture, give it fuller forearms, solid paw mass, and heavier musculature, keeping dark lean midsection, long agile legs and four contact paws. The core figure should have about 15 percent more body mass than the existing grey wolf mesh. Keep the figure close to the original geometry, gently more massive and low, never a bear. Dark monochromatic mass and subdued fire accents should be the first reading.

REDUCE VISIBLE FLAME DENSITY DRASTICALLY from this input. Remove roughly three quarters of the visible body flame area. Much more than 75 percent of the visible creature must read as clean detailed glossy black fur, visible bare shoulder charcoal, and clear musculature in broad uninterrupted shapes. Preserve just one short thin group of pointed flames at the back of the ruff/withers, one asymmetrical local ember lick at the left chest-shoulder edge or under it, a faint pair of very short separated low ankle tongues, and one restrained flame tuft close to the tail base, with plenty of bare fur between them. All these placements are discrete, each small recognizable flame is under a quarter of an ear's height when practical, with muted saturated red-orange tips and thin warm cores. A little dull glow in mouth and seamed scar. Do not let the silhouette become a fur-tracing orange outline, no floating streams around the flank, no long torso or tail ribbons, no wall of smoke over the body.

Keep one atmospheric underfoot aura centered beneath the four paws; exterior looks broad in spread (about 1.6x the stance length) with generous room around all paws. The center stays open natural floor. Restyle it as an irregular sparse broken RING OF SMOLDERING COALS, with soft ash dispersal, scattered lower embers and faint ground-hugging rust-red warm haze. Only two or three little flame pockets stay on isolated groups of embers. Make the red ember-line softer and broken, no wall of flame, thin laser circles, symbols, second ring, opaque fill or hovering elements. The atmosphere comes from the floor texture and very local low falling haze, separate from the sparse body fire. Dark fantasy, daylight-neutral studio render with a medium warm gray backdrop and realistic game asset shapes. Full entire body and circle visible with spacious floor. Dominant left three-quarter and smaller game-angle side view of the same body and same sparse lighting. No text or logos.
```

### 原战斗机位示意

```text
Use case: precise-object-edit
Image 1 is the exact real Cocos gameplay frame crop. Preserve the same flat grass, camera angle, lighting and zoom, unchanged surrounding pixels, and exactly the same armored protagonist at the right with the same look, scale and position. Image 2 is our own new Hrag hellhound design to translate into this frame. Change the right-facing wolf left of the player and its immediate ground aura only. This is an isometric game appearance mockup, not a cinematic zoom or a new game.

Give the wolf about 15% more body size than the base render in image 1 relative to the adjacent unchanged human. Same location, anchored ground contact with all four paws, tail toward left, head toward right. Use image 2's mass through the shoulder, broad chest, heavy forepaws and low-headed stance. One wolf head, original left ear notch, short-spiked ruff, strongly glossy directional silver highlights on charcoal hair groups across shoulders, head, back and flanks under ordinary daylight, a low ember-orange eye and dark charred old shoulder scar.

Only sparse coherent FIRE accents right behind the neck (one small flame), below the near shoulder (one thin burn seam), a separate small flame at tail root, and faint short ankle embers. The creature is mostly visibly dark glossy fur and deep sculpted shadow seams, well above 75% natural black body surface. Four legs and body silhouette are readable, the fire is visibly much sparser than the fur. Under its four feet is a single wide irregular low red-orange RING OF SMOLDERING ASH AND COAL, about 1.6x its paw-stance length, flattened into the grass plane with light low haze, flecks and a soft warm gradient. Preserve visible grass through the sparse ring and its opening; only two small glowing patches and one low tongue of flame, with plenty of dark gaps and soot. Keeps clear of the player. No clean geometric hazard circle, floating ring, dense fire, body fire ribbons, large dark weather wash, new elements, or altered fixed interface. The name and HP text may move higher by a small amount above Hrag to avoid overlapping the head, retaining the existing wording and lettering. Preserve the exact 3:2 crop.
```

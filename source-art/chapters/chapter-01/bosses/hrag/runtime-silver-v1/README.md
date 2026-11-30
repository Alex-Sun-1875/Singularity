# 赫拉格 · 银灰毛与附身火焰

外观依据[侧身补火稿](../skin-concept-v5/README.md)。肩颈为最高的火簇，脊背、尾根、肋腹、后腿、脚踝和尾巴中段以分开的短焰补足。脚底由焦灰和间断火舌组成常驻余烬环。毛尖偏冷银，毛根和下半身留炭灰层次，肩部用焦岩和藏在缝里的余烬过渡。

## 源文件和接入

- 四足网格、蒙皮、基础 UV、原始法线沿用 [NewDLC CC0 底模](../open-model-v1/README.md)。局部加厚肩胸和后躯，在原 UV 上处理银灰毛、焦岩色、余烬发光和粗糙度。落脚高度与 36 根骨骼沿用底模。
- `flames-source.png` 由 OpenAI ImageGen 以项目自有概念为参照生成。按四块裁切，压低火舌外围红雾，以透明边距装进单张运行图集。
- 在本目录执行 `python prepare.py`，可从保存的原件重建 [运行模型](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/appearance/hrag-base.glb) 和 [火焰图集](../../../../../../src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/vfx/hrag-flames.png)。附身火簇采样当前蒙皮骨骼，火环采样实际地面高度，两者共用一个透明绘制批次。

| 文件 | 尺寸或格式 | SHA-256 |
| --- | --- | --- |
| `flames-source.png` | 1254 × 1254 RGBA | `da876caa67d0cd5193b84846b072145ad6c72f6c41b3a8cba44c2d0e30c21b03` |
| `silver-coat.png` | 1024 × 1024 RGB | `adf35c043feef58c1e13c8b1452c166ad9c7aa31c4849d7622c871943b894ddf` |
| `hrag-flames.png` | 1024 × 512 RGBA | `74b33747f3ce4a68d2b52409d202374a951d8606c6699ac8896326c33498f91a` |
| `hrag-base.glb` | GLB 2.0 | `cead12e74779f7bd533911c1207614fe35e26290fdc187dade32b6ad6b443611` |

## 实战验收

Cocos 网页独立分包加载成功。断轮磨坊原速录像覆盖三个阶段和五招，检查了跃起、回身和贴身连咬时的附身火焰与贴地火环。成片为 30 秒、1280 × 592、30 帧每秒，已检查解码、播放和跳转。类型检查及 16 项 Boss 规则检查通过。长毛轮廓与焦岩细节仍受四足底模精度限制，TapTap 真机待验证。

## ImageGen 提示词

```text
Create ORIGINAL production game effects sprites on a genuinely TRANSPARENT alpha canvas. Use Image 1, our original Hrag hellhound draft, only as a style guide for the fine sweeping red-orange fire wicks and ash ring. Output a SQUARE sheet with EXACTLY 4 independent effect sprites in a 2x2 grid, each in its own equal quadrant with at least 12 percent empty transparent padding on all sides, no grid or labels. Top left: one impressive continuous collection of flame tongues with a tight curved glowing origin near the bottom center, immediately sweeping strongly to the LEFT in a wind, long fine curling tips branching from a thicker warm soft amber flame core. Medium flame height, broad angled signature mane, like fire behind the ears in the guide. Top right: ONE separate medium forked red-orange flame plume, 2-4 translucent windblown tongues curling LEFT, tight bright warm amber foot and more transparent crisp filaments at the ends, no columns or cloud. Bottom left: one very short, small delicate wick with at most two warm curls lifting leftwards from a pin compact tapered base, mostly red and orange rim, tiny ember pinpoints. Bottom right: strictly straight-down ground texture of A SINGLE VERY WIDE OVAL smoldering ground perimeter, oriented LEFT TO RIGHT landscape ratio about 1.8 to 1. The center is literally transparent. Perimeter is composed of irregular mostly dark charcoal embers and intermittent warm cracked threads, a few bright orange-amber clusters separated by several dim breaks, sparse tiny sparks and soft transparent soot edges naturally fading into alpha. Visible arc thickness about 10 percent of radius, completely flat overhead like an ash ring left on stone, no inner ground fill, no symbols, no second ring. In all the three flame sprites avoid a hard horizontal cut at the root, fade naturally to zero alpha around the small root; airy warped tips and subtle little red sparks, a painterly photoreal dark fantasy VFX texture with clearly readable silhouette, saturated rusty red to fiery orange and slim golden core, avoid near-white glow over large area. NO floor, no black matte, no backdrop, no cast shadow outside the soot ring, no animal or body in the output, no text. Only the 4 distinct effects within safe quadrants, remove ALL background with alpha.
```

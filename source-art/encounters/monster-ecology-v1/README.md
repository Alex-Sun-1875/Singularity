# 有机怪兽生产记录

2026-11-08。用户要求补上真正的怪兽、怪兽Boss和有反击机会的爽快战斗。本目录三套素材均用内置云端 OpenAI `image_gen` 生成；没有调用本地模型、下载依赖或替换已验收主角。

| 身份 | 原始图与最终提示词 | 运行资源 |
| --- | --- | --- |
| 荆背猎兽 | [raw.png](thorn-hound/raw.png)、[prompt.txt](thorn-hound/prompt.txt) | `flat2d/characters/thorn-hound` |
| 沼囊吐兽 | [raw.png](marsh-spitter/raw.png)、[prompt.txt](marsh-spitter/prompt.txt) | `flat2d/characters/marsh-spitter` |
| 裂岳獠王 | [raw.png](ridgebreaker/raw.png)、[prompt.txt](ridgebreaker/prompt.txt) | `flat2d/characters/ridgebreaker` |

每张1536×1024原始RGBA图是六列、四向。六姿态为待机、两张行走接触、蓄势、出招、收势；每个身份有24张实际绘制画面。四向之间没有镜像补画，蓄势/出招/收势由核心阶段驱动。两帧步态是稀疏动画，未声称三维骨骼、独立受击/尸体绘画或完整逐帧动画。

采用现有Pillow/NumPy与角色manifest流程。旧`enemy_atlas_runtime.py`只适配四列正方图，本次新增[六列适配器](../../../tools/design/prepare-monster-art.py)，不重写渲染器。所有RGB像素保持原始值、不逐帧缩放或平移；每个朝向固定同一个脚部支撑平面锚点，每个身份只使用一个比例。云端RGBA仍包含背景薄雾：猎兽清除alpha≤3、吐兽清除alpha≤24；獠王将原alpha210—244映射为0—255。按已有alpha处理，没有用白色RGB抠图，因此獠牙、爪甲与灰白岩甲保留。

`generation-and-review.json`逐身份保留原始/提示词/图集/manifest的SHA256、alpha参数、来源和检查状态。`processed/contact.jpg`是确定性切帧预览。图集单张RGBA展开约6MiB，按实际区域加载，单个新身份不会为每只实例复制纹理。

先检查猎兽小样，再生成吐兽和巨兽。生成成功、静态小样检查、实机验证分别记录；不把生成成功或静态图当作用户美术验收。三套已经接入真实场景与权威攻击、伤害、头顶血条；[运行记录](../../../docs/assets/monster-ecology-v1.md)列出实际玩法与边界。

## 2026-12-01 倒地动作

内置云端 OpenAI `image_gen`（Images 2.6）以每种怪物在原运行图集中的左右待机裁片为参考，画了屈肢失衡和着地两帧。原始透明图和实际提示词保存在下表。用 Pillow 按象限裁切、清理零散透明像素、按角色等比缩放，分别标定落地锚点。每种角色有左右两套，正背向会选用其中一个侧面。二十帧均核对了原角色轮廓、关节处的层叠关系、透明边缘及图集尺寸。

| 角色 | 生成原图及提示词 | 运行图集尺寸 |
| --- | --- | --- |
| 荆背猎兽 | [生成原图](thorn-hound/death-poses-original.png) · [实际提示词](thorn-hound/death-poses-prompt.txt)（1774×887） | [运行图集](../../../src/cocos/assets/resources/flat2d/characters/thorn-hound/death-poses.png)（1024×192） |
| 沼囊吐兽 | [生成原图](marsh-spitter/death-poses-original.png) · [实际提示词](marsh-spitter/death-poses-prompt.txt)（1536×1024） | [运行图集](../../../src/cocos/assets/resources/flat2d/characters/marsh-spitter/death-poses.png)（1024×192） |
| 灰纹洞穴蛛 | [生成原图](cave-spider/death-poses-original.png) · [实际提示词](cave-spider/death-poses-prompt.txt)（1536×1024） | [运行图集](../../../src/cocos/assets/resources/flat2d/characters/cave-spider/death-poses.png)（768×160） |
| 棘牙野猪 | [生成原图](bramble-boar/death-poses-original.png) · [实际提示词](bramble-boar/death-poses-prompt.txt)（1536×1024） | [运行图集](../../../src/cocos/assets/resources/flat2d/characters/bramble-boar/death-poses.png)（768×160） |
| 岩尾蝎 | [生成原图](rock-scorpion/death-poses-original.png) · [实际提示词](rock-scorpion/death-poses-prompt.txt)（1536×1024） | [运行图集](../../../src/cocos/assets/resources/flat2d/characters/rock-scorpion/death-poses.png)（768×160） |

<details>
<summary>图像校验值（SHA-256）</summary>

| 角色 | 云端原图 | 运行图集 |
| --- | --- | --- |
| 荆背猎兽 | `a0bc6506b0bc19b2304be15cc04e9b2b34af31634a0690f29b58d2a1cd9677f9` | `d76b7b2729338d69d77ab02874328a619dc96745e668fa52763a09b5711a0310` |
| 沼囊吐兽 | `e80a5e2ba966fed52563810b226eb764a171d25aa2f5f95c6b1570d1e914d350` | `f3e244015c587f936b4a0d8f3e857b39edfbd97763a651447a003d35771a316b` |
| 灰纹洞穴蛛 | `6bfbd03a1028dca9a503a120a4cbc7b13a13b8e16a9a37d240e269754e81b042` | `c19b6ca133ce0fefe8450f65f946476fd2ce6f92df00188f31b193dedc6f8245` |
| 棘牙野猪 | `cca42360eb69812275cc5e716c4bcc98f3f04bbbe7558982e0fef094e18314fe` | `b654dc4e24680006d97bc8b8e17b521664b918f9620426ccd771cf14f45abf8e` |
| 岩尾蝎 | `63c1752b102aa1d03bfef15b65a70aea8e524f938ce82d6c204223abaee70337` | `fe8199f5b2ba7449ca6925d35b1321ca5e0bb79374c2d67f855b98bada89cc5f` |

</details>

Cocos Creator 3.8.8 的 Web-mobile test 预览在 S04、S08、H17 和 S10 用受控击杀核对了五种新倒地姿势、普通人形和爬行机械的通用倒伏，以及莫德兰已有的倒地序列。另检查了尸体与阴影在读档后恢复、在 30 秒内同步淡出、猎群复生时清除，以及减少动态效果时直接显示落地姿势。TapTap 真机待验收。

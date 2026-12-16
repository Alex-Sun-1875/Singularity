# 第三杯旅店 · 暖灯版

石桥镇 S01-T1，第一章开场。以[确认的暖灯原画](lamplight.png)为准。保留深木、蓝绿织物、旧铜和局部火光，房内没有日光。门口到铜罗盘的过道保持通畅。

## 外观原画

2026-12-16，用户确认[红瓦双坡屋顶修正版](exterior.png)。屋脊居中，两侧檐口等高，两扇老虎窗沿同一排红瓦布置。侧面山墙的尖顶、铜罗盘圆窗和侧门中缝上下对齐。

在[原有街角](street-reference.jpg)加装带三只金杯的悬牌，正门沿用室内的狮首门环、暖灯和蓝绿狮鹫旗。门边的委托板呼应弥菈的书案，任务仍在店内接取。[生成记录](exterior-artwork.json)保留原画来源、两轮屋顶修正和外墙素材的提示词。

## 街景制作

对照定稿，用内置 OpenAI image_gen 另绘[两面正投影墙板、瓦面和陈设](facades.png)。在仓库根目录运行 `python source-art/maps/stonebridge-shop-interiors/third-cup/bake-exterior.py`，用 Pillow 和 NumPy 分离招牌与长凳、矫正原画的圆窗，并从石桥镇房屋图集取木料、石块和灰泥，合成 [2048 × 1024 外观图集](../../../../src/cocos/assets/resources/flat2d/terrain-v1/third-cup-exterior.png)。

[外观网格](../../../../src/cocos/assets/scripts/world/runtime/ThirdCupExterior.ts)按旅店四处门轴布置。两片瓦坡共用脊线和檐高，地点图和小地图沿用街景的实景俯拍。街边的酒桶长凳与寻路、碰撞共用占地。靠近门时，街边陈设和石阶留在原位，外墙切换到室内的活动门扇。

## 街景检查记录

2026-12-16，Cocos Creator 3.8.8，0.3.130 Web test。用独立的 15 级验证角色，在 844 × 390 横屏视口、3 倍像素密度下采集[默认镜头的街角](street-in-game.jpg)和[拉远镜头、隐藏界面后的建筑全景](exterior-in-game.jpg)。另存了[地点图和小地图共用的实景俯拍](exterior-survey.jpg)。取景时调整的镜头和界面只用于截图。

- 从四个门外分别控制角色走进旅店，再从对应的门走回街道。检查靠近正门时的室内显现和街边陈设，确认长凳与酒桶占地阻挡通行，寻路能从街道一侧绕过。
- 外观图集已在 Web 预览中从 `painted-terrain` 加载。单独通过 ASTC 4×4 编码，基础层含文件头 2,097,168 字节。本次未制作 TapTap 包，压缩后的真机画面和性能待验。

## 室内原画与生产素材

用户回传的原画以原尺寸保存。以它为参考，用内置 OpenAI image_gen 分三次另绘了[俯视地板](floor.png)、[正投影墙板和门扇](walls.png)、[透明陈设](props.png)。[生成记录](artwork.json)保存各自的来源和提示词。吧凳和铜簧匣取自原画的局部轮廓。

在仓库根目录运行 `python source-art/maps/stonebridge-shop-interiors/third-cup/bake.py` 可用 Pillow、NumPy 和 SciPy 重建 [2048 × 2048 游戏图集](../../../../src/cocos/assets/resources/flat2d/terrain-v1/third-cup.png)。脚本在家具落地点铺接触暗部，叠加炉边和桌边的灯色，给裁片边缘扩色。原画和生产分层保留在美术目录。改动摆位时同步检查脚本内的光影位置。

## 室内接入和取舍

- [房间网格和图集切片](../../../../src/cocos/assets/scripts/world/runtime/ThirdCupInn.ts)按 17 × 14 米的实景搭建。狮首门沿用石桥镇的四处门轴和过街逻辑。西门需要通行，鹿角壁炉向餐区靠近。移除原有的两段横梁，给罗盘和委托桌留出视线。
- [任务点与柜台](../../../../src/cocos/assets/scripts/data/chapters/chapter-01/Areas.ts)和[桌椅、壁炉与匣子的占地](../../../../src/cocos/assets/scripts/data/world/SceneDressing.ts)决定行走位置。书案和吧台后使用游戏中的弥菈与布兰。炉边两位佣兵是静态装饰。近景家具使用有深度遮挡的手绘切片，地点图和小地图使用同一组陈设的俯视投影。
- [室内材质](../../../../src/cocos/assets/resources/flat2d/terrain-v1/room-cutaway.effect)只在旅店启用透明裁切、脚下接触阴影和灯火高光的微弱明暗变化。墙面和地板上的光晕绘入贴图。

## 室内检查记录

2026-12-16，Cocos 3.8.8 Web test。[带界面的游戏截图](gameplay.jpg) · [相同机位隐藏界面](room.jpg)

- 画面走查采用 844 × 390、932 × 430 和 832 × 468 横屏视口。检查开场对话镜头和正常探索取景，倒扣杯在前门门楣上方可见。炉火、提灯和地面亮斑集中在家具附近。实景截图由游戏导出版本采集，留待用户确认最终美术效果。
- 游戏内沿导航路径走到八处交互点，核对选中对象、弥菈契约、布兰商店、铜簧匣碰撞和四门往返。正门另做连续行走穿越，检查街景与室内切换。
- 图集单独通过 ASTC 4×4 编码，基础层含文件头 4,194,320 字节。TapTap 仅做打包预检，未制作上传包。真机上的贴图效果、触控和帧率待验。

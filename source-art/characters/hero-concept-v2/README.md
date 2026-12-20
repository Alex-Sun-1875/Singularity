# 拉斐尔 · 银发与酒红立领

这份工程保留历史造型供追溯。当前主角使用[银发红围巾版](../hero-refinement-v1/README.md)。下方旧版重建命令会覆盖同名游戏资源。

[Blender 工程](raphael.blend) · [人物立绘](../../ui/character-panels-bg3-v2/sources/hero-cutout-generated.png) · [运行资源](../../../src/cocos/assets/resources/actors/raphael)

## 造型依据

角色沿用[新旅程](../../../src/cocos/assets/resources/ui/quiet-bronze/opening-attire.png)和[装备页](../../../src/cocos/assets/resources/ui/quiet-bronze/prep-dressing-hero-v2.png)的银发、酒红立领、双排腰带和单肩甲。取色、五官和皮革纹样来自 [788 × 1996 人物源图](../../ui/character-panels-bg3-v2/sources/hero-cutout-generated.png)，可查阅[原画来源](../../ui/character-panels-bg3-v2/painted-assets-provenance.json)。侧面和背面根据现有衣片补足。

这一版参考了[赤狐的毛色绘制方法](../../pets/ember-fox-v1/coat.py)。先划分成片的亮面、背光面和根部阴影，再顺着生长方向画细纹，最后用少量细束打破发际和耳后轮廓。角色沿用 [Quaternius 原件](../hero-refinement-v1/original.glb)的骨架和服装网格，见[素材来源与许可](../../../docs/assets/native-library-runtime.md)。[原始发型网格、四张发色图和皮肤源图](original/)用于重建。

- [发束建模](locks.py)沿头皮布置渐尖曲线，卷发用不对称的前额回卷，中长发保留偏分和两侧鬓发。两套网格共用原来的头部绑定，各自按需加载。短碎发和后梳发只更新发色。
- [贴图烘焙](bake.py)在原发色图内分区保留发帽遮罩和发束纹理。脸部按现有 UV 映射，分开处理眼眶、颧面和下颌。衣领、门襟和护腕分开控制绣纹、压花及金属反光。材质槽数与贴图尺寸保持不变。
- [模型构建](build.py)调整眉弓、眼睑、下颌、腰身、肩甲和靴口。工程默认展示卷发。游戏未设置过偏好时使用中长发，保留玩家选择和头盔显示设置。
- [角色显示](../../../src/cocos/assets/scripts/actors/runtime/Actors.ts)只对绘制地图上的 3D 主角实例应用清单中的 `fieldAlbedoScale`。服装合批、单件回退和切换发型都使用相应系数。装备预览继续使用共享材质和自身的补光。

## 资源与核验

| 部件 | 上一版三角面 | 本版三角面 | 本版回导顶点 |
| --- | ---: | ---: | ---: |
| 本体含头盔 | 34,382 | 35,030 | 31,119 |
| 卷发，80 束 | 4,500 | 11,066 | 7,911 |
| 中长发，101 束 | 4,740 | 10,472 | 7,198 |
| 衣甲投影 | 8,116 | 8,338 | 4,704 |

面数按 GLB 实际索引统计。本体加默认中长发比上一版多 6,380 个三角面。衣甲投影单列。Blender 5.3.1 回导检查了节点、几何索引、法线、蒙皮权重、67 个关节和 16 段动作。与上一版相比，逆绑定矩阵和所有动作采样数据逐字节相同。工程已内嵌使用中的全部贴图。

Cocos Creator 3.8.8 Web 测试版对四种发型分别采集六个角度或景别。战斗亮度调整前后，独立近景相机的 24 份截图一致。切换四种发型并回到卷发，分别检查无头盔、戴头盔和摘下后的显示。弓手、法师、战士定点及移动各 118 帧，逐帧核对位置、动作状态、连段和释放时点，另测五个角度的快速点射。[旧版回放记录](motion-review.json)保留作追溯。

移动浏览器模拟使用 844 × 390 横屏、DPR 2。H01 静止相机跳过 10 帧后取 70 帧，整场绘制调用中位数维持 74 次，三角面中位数由 135,229 增至 153,943。该计数包含多遍绘制。尚未验证 TapTap 或微信真机帧率。

## 重建与复核

从仓库根目录运行。需要 Blender 5.3.1、Python 的 Pillow、NumPy、SciPy 和项目的 Node 依赖。构建会写入运行资源和可编辑工程，手工修改过的版本需先另存。给第二条命令追加 `-- --dante` 可让工程展示中长发。

```text
python -B source-art/characters/hero-concept-v2/bake.py
blender --background --factory-startup --python-exit-code 1 --python source-art/characters/hero-concept-v2/build.py
blender --background --factory-startup source-art/characters/hero-concept-v2/raphael.blend --python-exit-code 1 --python source-art/characters/hero-concept-v2/studio.py -- --portrait
node src/cocos/tools/build-hero-clothing-shadow.cjs
node src/cocos/tools/build-hero-clothing-shadow.cjs --check
npm start -- -Profile test
```

预览服务启动后，在 PowerShell 采集。游戏实景保留原有相机、特效和 HUD。近景和动作回放分别使用独立相机，动作以 60 Hz 驱动，每三帧取一帧，按 20 fps 回放。

```powershell
foreach ($style in 'curly','dante','nero','vergil') {
    node source-art/characters/hero-refinement-v1/appearance.cjs "wave-$style" $style
}
node source-art/characters/hero-concept-v2/world.cjs wave-world
node source-art/characters/hero-refinement-v1/capture.cjs wave-motion
python -B source-art/characters/hero-concept-v2/review.py
```

缓存与原始帧位于仓库同级的 `Singularity-asset-archive/work/hero-refinement/`。若存在上版的 `conceptCurly`、`conceptFinal`、`conceptMobile`，复核脚本会加入同机位对照和逐帧校验。Blender 渲染、对照图、动作回放和本次采样记录写到 `Singularity-asset-archive/work/hero-sable/review/`。

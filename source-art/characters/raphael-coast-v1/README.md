# 拉斐尔 · 海岸旅人

这份工程保留历史造型供追溯。当前主角使用[银发红围巾版](../hero-refinement-v1/README.md)。下方旧版重建命令会覆盖同名游戏资源。

[Blender 工程](raphael.blend) · [模型与材质清单](../../../src/cocos/assets/resources/actors/raphael/manifest.json) · [原骨架的素材记录](../../../docs/assets/native-library-runtime.md)

主角采用白皙肤色、青绿色虹膜和深色头发。青灰短外套搭配赭橙围巾、铜边钢甲和露指手套。武器和背部挂件由游戏加载。打开工程默认显示深棕束发和待机姿势，头部装备初始隐藏。

## 模型结构

- [头部与头发](portrait.py)从头颅横断面生成面部，沿眼窝、鼻翼和唇线塑形。眼球可见面、眼睑、眉弓和耳廓分别建模。四个发型沿用原存档键。
- [裁片与护具](tailoring.py)按骨架静止位置建立躯干、领巾、肩甲、背带、护臂、双腿及靴子。指节逐段绑定，衣摆逐渐混合骨盆和左右大腿的权重。背带和腰扣随上身转动。
- [网格工具](mesh.py)把新顶点、法线、UV、三角索引和权重写入现有 GLB 容器，保留节点、材质槽、动画采样、逆绑定矩阵和插槽。新模型沿用运行文件名和导入标识，旧资源名仅用于兼容。每次构建都重新生成可见网格。
- [表面绘制](paint.py)直接烘焙肤色、虹膜、毛流、织纹及金属表面。眼睛和脸部共用一张贴图。贴图和发型使用原有资源路径，旧文件名中的色名仅用于识别原有资源位置。
- [界面出图](panels.py)从同一套 Blender 待机姿势生成选人图、装备页立绘、发型图标和圆形头像。3D 对照图仅写入项目外的 `raphael-coast/review/panels/`，保留游戏内的手绘图。
- [Blender 场景](studio.py)回导运行网格、核对蒙皮并打包纹理。场景为可编辑交付件。重跑构建会覆盖运行模型、贴图和工程，手工雕刻的版本请另存。

| 网格 | 三角面 |
| --- | ---: |
| 身体、面部、衣装与头部装备 | 33,818 |
| 深棕束发 | 9,878 |
| 栗色卷发 | 8,712 |
| 墨色短发 | 8,712 |
| 棕黑背头 | 7,704 |
| 移动端衣甲投影 | 8,072 |

只加载选中的发型。默认造型合计 43,696 个三角面，投影单列。核验时已逐一比较 67 个关节、16 段动画、逆绑定矩阵及武器挂点。所有身体和发型网格的顶点都与上一版不同。

## 重建

从仓库根目录运行。需要 Python、NumPy、SciPy、Pillow、Blender 5.3.1、Node 和 Cocos 项目依赖。请保留项目中的生产 GLB 和清单，构建脚本从中读取挂点及动作。

```powershell
$source = 'source-art/characters/raphael-coast-v1'
python -B "$source/build.py"
node src/cocos/tools/build-hero-clothing-shadow.cjs
node src/cocos/tools/build-hero-clothing-shadow.cjs --check
blender -b --factory-startup --python-exit-code 1 --python "$source/studio.py" -- --portrait
foreach ($style in 'dante','curly','nero','vergil') {
    blender -b --factory-startup --python-exit-code 1 --python "$source/studio.py" -- --panels "--$style"
}
python -B "$source/panels.py"
npm start -- -Profile test
```

## 复核

预览启动后，在 PowerShell 采集四种发型、三个武器的实景与定点和移动攻击。近景相机带独立补光，实景相机使用地图光照。动作回放每秒驱动 60 帧，每三帧取一帧。

```powershell
foreach ($style in 'dante','curly','nero','vergil') {
    node source-art/characters/hero-refinement-v1/appearance.cjs "coast-$style" $style
}
node source-art/characters/hero-concept-v2/world.cjs coast-world
node source-art/characters/hero-refinement-v1/capture.cjs coast-motion
python -B source-art/characters/raphael-coast-v1/review.py
```

原始截图写至仓库同级的 `Singularity-asset-archive/work/hero-refinement/`，Blender 渲染、校验报告和对照图写至 `Singularity-asset-archive/work/raphael-coast/review/`。若本地保留了上一版 `wave-motion` 记录，复核脚本会逐帧比较角色位置、动作状态、连段和释放时间。浏览器的手机横屏模拟不能验证真机性能。

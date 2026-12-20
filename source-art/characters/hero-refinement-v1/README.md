# 拉斐尔 · 银发红围巾版

[Blender 工程](raphael.blend) · [运行清单](../../../src/cocos/assets/resources/actors/raphael/manifest.json) · [素材来源](../../../docs/assets/native-library-runtime.md)

当前主角使用 `mantle-v1`。默认造型为银白中分发、红围巾、蓝宝石胸针和单侧肩甲。四种银发沿用原来的存档键，默认键为 `dante`。检查外观时以游戏实际加载的型号和玩家选择为准。

## 造型与动作

- [原模型](original.glb)和[衣甲贴图](original/)保留制作输入。腰饰取自 Sofia Pahaoja 的 Ornate Medieval Dagger，经减面后绑定到腰带，见 [Poly Haven CC0 来源记录](polyhaven/source.json)。
- 地图与战斗场景使用 3D 模型。创建角色、人物、外观、装备和职业页使用提交 `113d6fcf` 中的手绘全身像，按发型在 `opening-attire.png` 上叠加 `appearance-hair-*.png`，未取得发型时使用 `prep-dressing-hero-v2.png`。战斗头像使用同版本的 `portraits/raphael-hair-*-v1.png`。启动备用图 `native-raphael.png` 由中长发头像缩放至 256 × 256。
- 创建角色页和人物外观页的四张发型卡共用 `appearance-hair-card-*.png`。手绘头像取自提交 `113d6fcf` 中的 `src/cocos/assets/resources/ui/quiet-bronze/appearance-hair-*.png`，以 Lanczos 缩至 174 × 174，按左上角 (17, 3) 叠加到该版本的 `opening-collar.png`，保留 213 × 207 透明画布。重建 Blender 全身像时保留这四张卡图。
- 本体 34,116 个三角面，衣甲投影 8,003 个三角面。默认中分发另计 2,700 个三角面。沿用 67 关节、16 段动作及原武器挂点。打开工程默认显示待机姿势，头部装备隐藏。
- [动作制作](motion.py)在待机时抬起颈部与头部，保留举杖、松弦和挥剑的动作轨道。[移动攻击](../../../src/cocos/assets/scripts/actors/runtime/PlayerCombatLocomotion.ts)在弓手拉弓、射击和法师施法时按移速调整步幅，脚踝交替支撑，斜退时转髋。移动、弹道与命中仍由原战斗逻辑驱动。
- [出图脚本](panels.py)沿用界面尺寸制作 3D 对照图，仅写入项目外的 `casting-stride/review/panels/`，保留游戏内的手绘图。地图俯视补光与近景采集灯光分开调整。

## 重建

从仓库根目录在 PowerShell 运行，使用 Blender 5.3、Python、NumPy、Pillow 和项目已有的 Node.js 依赖。重建会覆盖同名正式资产及工程，手工修改请先另存。保留运行目录中的四份银发网格、发型贴图和皮肤贴图作为输入。

```powershell
$source = 'source-art/characters/hero-refinement-v1'
python -B "$source/palette.py"
blender -b --factory-startup --python-exit-code 1 --python "$source/build.py" -- --portrait
node src/cocos/tools/build-hero-clothing-shadow.cjs
node src/cocos/tools/build-hero-clothing-shadow.cjs --check
foreach ($style in 'dante','curly','nero','vergil') {
    blender -b --factory-startup --python-exit-code 1 --python "$source/studio.py" -- --panels "--$style"
}
python -B "$source/panels.py"
npm start -- -Profile test
```

## 复核

预览启动后，以独立存档检查四个发型和三种武器。回放以每秒 60 帧驱动，定点攻击及移动攻击各采集 118 帧。复核脚本对照已有的上一轮记录检查移动路线、连段和出手时点。近景带有独立补光，地图实景单独采集。

```powershell
$source = 'source-art/characters/hero-refinement-v1'
foreach ($style in 'dante','curly','nero','vergil') {
    node "$source/appearance.cjs" "mantle-$style" $style
}
node source-art/characters/hero-concept-v2/world.cjs mantle-world
node "$source/capture.cjs" mantle-motion
python -B "$source/review.py"
```

中间产物统一写在仓库同级的 `Singularity-asset-archive/work/`。游戏采集位于 `hero-refinement/`，渲染图、对照图和报告位于 `casting-stride/review/`。手机横屏浏览器模拟用于动作和界面检查，真机性能另测。

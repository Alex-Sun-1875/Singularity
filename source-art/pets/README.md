# 剑与火 · 宠物素材库

在 Blender 资产浏览器中选择 `Sword and Fire - Pets`。用下方预览命令启动时，这个目录只注册在当前进程。长期使用可在「编辑 → 偏好设置 → 文件路径 → 资产库」添加本目录。打开 [EmberFox.blend](ember-fox-v1/EmberFox.blend) 后，也可在「当前文件」查看赤狐集合、原画和材质。骨架与动作独立存放，整个库共八项。分类保存在 [blender_assets.cats.txt](blender_assets.cats.txt)。

| 分类 | 可复用资产 | 使用条件 |
| --- | --- | --- |
| Companions / Fox | Ember Fox 集合 | 包含网格、绑定和待机。用追加模式做独立变体，编辑前检查是否作为集合实例导入。 |
| References / Coats | Ember Fox - Paint Study | 独立的 2D 设计图和四种透明毛发贴片。追加到场景原点后用右视图对照。 |
| Materials / Coats | EmberCoat 材质 | 配套 CoatUV、内嵌毛色图集与切线空间法线贴图。换物种时重排纹理分区和毛流。 |
| Rigs / Quadrupeds | [Quadruped - Canid 28](quadruped/Quadruped.blend) | 可单独追加的犬科四足模板。包含 28 根变形骨和 4 个足端控制器。 |
| Motion / Canid 28 | [idle、trot、run、pounce](quadruped/CanidMotion.blend) | 24 fps，原地动作。复用到其他犬科前核对静止姿势、骨骼层级和脚掌接触，必要时重定向。 |

新增伙伴沿用同一库根目录。源文件按物种与版本存放，使用稳定的分类 ID，标注来源、许可、兼容条件和预览图。优先抽取实际会复用的骨架、动作和毛色模板。其他项目的资产须单独核对授权。仅运行时文件进入 Cocos。

## 四足骨架 · Canid 28

用 [Quadruped.blend](quadruped/Quadruped.blend) 或在「资产浏览器」追加集合，关闭「作为实例」以编辑骨架。身长单位为米，前方为 −Y，上方为 Z。模板以赤狐比例为起点，适用于趾行动物。改成长腿、长躯干或蹄行动物前需重配关节位置、脚掌朝向与步幅。

- 摆姿势时，选中 `EmberRig` 进入姿态模式。绿色圆环为四只脚的 `Goal.Fore.L/R` 与 `Goal.Hind.L/R`。物体自定义属性 `Paw IK` 默认为 1。移动圆环定位脚掌，转动圆环调整足底。前腿由肩胛骨带动上臂，后腿分膝与飞节。四条腿禁用 IK 拉伸。
- 复用现成动作时把模板的 `Paw IK` 设为 0，在动作编辑器选择动作，必要时选择 `EmberRig` 动作槽。旧版 23 根骨骼的动作需要重新烘焙。对齐骨骼长度与静止姿势后再绑定其他模型。
- [骨架定义](quadruped/canid.py)由模板和游戏源场景共用。游戏用骨架在构建时省去足端控制器、圆环与驱动器。肩胛滑动、骨盆与胸廓的相对转动、足端位置和飞节弯曲全部烘焙。模板生成脚本会在空场景重新追加两个集合，实测四只脚上移 61 毫米，并关闭 IK，逐帧比对四段动作的骨骼端点。

### 单独制作与复用

1. [canid.py](quadruped/canid.py) 维护关节层级、静止姿势和足端控制。仅替换外观时保留原骨架。
2. [motion.py](quadruped/motion.py) 维护步态、扑击和耳尾动作。它能从空场景生成 [CanidMotion.blend](quadruped/CanidMotion.blend)，只存四段 Action，不含模型、材质或骨架对象。通过资产浏览器的 Motion / Canid 28 或「文件 → 追加 → Action」取用。单独打开动作文件看不到角色。
3. 在物种目录里修改体型、蒙皮、表情和毛色。[create.py](ember-fox-v1/create.py) 使用公共变形骨架，追加四段本地动作副本。修改动作库后，在需要同步的角色上重建副本。只换贴图不需要重烘焙动作。

## 赤狐 v1

**当前为 Blender 审图版，尚未确认接入。** 建模和审图命令只写素材库及仓库外的审图目录。待用户看过并明确确认，再单独更新游戏 GLB、校验记录、资源测试与变更日志。

模型、绑定与动作在 Blender 5.3.1 中制作。2D 原画以用户提供的赤狐审图为参考，通过 OpenAI image_gen 生成，保留原有体型、赤色背毛、白胸口和黑色脚掌。未引入外部模型、贴图或动画。

- [毛色与造型设计图](ember-fox-v1/coat-concept.png)包含侧面、头像、肩背和髋部细节。[毛发贴片原图](ember-fox-v1/coat-fringes.png)由同一设计图生成，四个区域依次为暖白、橙红、赤褐、象牙白。两张图只用于制作。保留它们与源场景的相对路径，避免覆盖会导致取样错位的原图。
- [毛色烘焙脚本](ember-fox-v1/coat.py)把侧面图的毛流连续投到脸颊、躯干和四肢，用正面头像补足胸毛。耳廓与尾根在图集边缘复制相邻底毛的颜色。眼睛使用独立弧面跟随眨眼骨骼。底毛和 56 张随骨骼弯曲的毛发贴片共用 [1024 × 1024 RGBA 毛色及裁切图集](ember-fox-v1/coat.png)。[512 × 512 毛流法线](ember-fox-v1/coat-normal.png)从毛色局部亮度变化提取细小起伏，压低嘴线、眼睛、鼻头及贴图边界的影响，按非彩色数据读取。材质粗糙度为 0.98，采用双面透明裁切，阈值 0.43。Blender 预览选「材质预览」，实体视图不能准确显示裁切边缘。
- [连续表面](ember-fox-v1/surface.py)从耳根、肩胛、髋部的边环延伸出耳朵和四肢。脚趾与脚掌共用掌底，口鼻与下颌共用嘴线顶点，尾根接在骨盆后。调整体型时同时核对截面位置、原画取样点和绑定权重。脸颊、胸前、颈背的 24 张毛发贴片从对应位置读取方向、底色和权重，另有 32 张沿尾部曲面分布的贴片。毛根和毛尖按所在的尾段分别分配权重。
- 美术复核以导出后回导的正、侧、背和四分之三视角为准。对照原画检查耳根和脸颊的边界、胸毛贴片是否悬空、背部和后腿毛流、尾尖的红白过渡。对着深浅两种背景转动检查裁切边缘，另看实际游戏镜头下的辨识度。
- 审图版为单网格、单材质、28 根变形骨、6,066 个三角形、4,092 个导出顶点。候选 GLB 为 2,330,728 字节。沿用原画和毛发素材。四段动作 120 帧的 593 组表面拆点未测出间隙。正面可见胸毛分层，尾巴加厚并上翘，极近距离仍可辨认个别颊毛和尾毛的裁切边缘。按项目 ASTC 4×4 计算，两张贴图的基础层合计约 1.25 MiB，较旧版增加 1 MiB。未进行本版游戏帧率或真机验证。
- 当前[游戏 GLB](../../src/cocos/assets/resources/actors/companions/ember-fox.glb)使用单网格、单材质、28 根变形骨、5,622 个三角形和 3,089 个导出顶点。导出大小 741,508 字节。见[回导记录](ember-fox-v1/verification.json)和[运行时控制](../../src/cocos/assets/scripts/pets/runtime/EmberFoxView.ts)。Cocos 按需加载，追烬命中事件驱动扑击。加载失败保留原简模，撤回和换图时释放。

### 查看与重建

从仓库根执行 PowerShell。第一组只打开已生成的预览副本。按空格暂停或续播，拖动中键旋转视角。时间轴从第 0、72、136、196 帧起依次播放待机、小跑、奔跑与扑击。后台生成不会刷新已打开的副本。

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$fox = 'source-art/pets/ember-fox-v1'
& $blender --factory-startup --disable-autoexec ../Singularity-asset-archive/work/ember-fox-groom/EmberFox-Plume.blend --python "$fox/play.py"
```

从仓库根设置上方两个变量。已有候选 GLB 时，可直接从 review.py 开始审图。首次生成候选 GLB 则先运行 create.py，重建前另存手动修改。只有需要修改动作库时才运行 motion.py。传入 -- --previews 和审图目录可以附上四张动作缩略图。

候选 GLB、候选 verification.json、渲染图与循环预览在 ../Singularity-asset-archive/work/ember-fox-groom/。素材库目录里的 [verification.json](ember-fox-v1/verification.json) 仅对应游戏当前版本。

```powershell
# 可选。单独重建四段动作。
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python "$fox/../quadruped/motion.py"
# 重建赤狐源场景、贴图和审图目录中的候选 GLB。
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python "$fox/create.py"
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python "$fox/review.py" -- idle-1 trot-3 run-5 pounce-7 audit_idle-0 portrait_idle-0 tail_idle-0 above_idle-22 study_idle-10 side_idle-0 front_idle-1 feet_idle-0 audit_run-5 audit_pounce-3
& $blender --background --factory-startup --disable-autoexec "$fox/EmberFox.blend" --python-exit-code 1 --python "$fox/preview.py"
# 验证四足模板与当前赤狐兼容。仅在确需重建模板时备份手动修改并去掉 -- --verify-only。
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python "$fox/../quadruped/library.py" -- --verify-only
```

### Web 对照

本机 Chrome 横屏模拟，844 × 390，设备像素比 3。石桥镇 S01 同一进度和 W01 武器，加载后等待 3.8 秒，原地记录 240 帧。绘制和三角形为整场中位数。帧间隔由 Cocos 渲染结束事件间的时间差计算。

| 版本 | 宠物渲染器 | 绘制调用 | 三角形 | 帧间隔 P50 / P95 |
| --- | ---: | ---: | ---: | ---: |
| 原简模 | 17 | 113 | 178,952 | 16.7 / 17.4 ms |
| 光滑版 | 1 | 101 | 180,792 | 16.7 / 17.4 ms |
| 分束毛发版 | 1 | 101 | 184,800 | 16.7 / 17.2 ms |

### 连续毛流版（历史对照）

本轮主角资产同步变化。以上旧整场数据仅供追溯。新版在同一石桥镇存档中，先正常显示赤狐，再仅禁用赤狐的蒙皮渲染器，各记录 240 帧。844 × 390 下绘制调用中位数为 101 / 99，整场三角形为 190,266 / 174,946。赤狐在该镜头贡献 2 次绘制和 15,320 个提交三角形，帧间隔 P50 / P95 在显示时为 16.7 / 17.2 ms，隐藏时为 16.7 / 17.1 ms。隐藏渲染器仍在运行游戏逻辑和动画时钟。

与分束版直接比较，网格从 7,908 减至 7,660 个三角形，GLB 从 764,336 减至 749,180 字节，骨骼由 23 增至 28。对回导模型的四段动作做 372 次着地高度检查，并测量足部骨链间隙和每帧最低点。按游戏每秒 1.65 米小跑和 3.6 米奔跑的标称速度重建直线位移，着地期间水平偏移最大值分别为 0.452 和 0.680 毫米。该检查未覆盖转向、变速或游戏插帧。

另在 956 × 440 验证移速切换、扑击、收回和重新出战。独立测试旅程用脚本推进护送路段，检查护送模型、触控结契、出战、培养、读档和回响事件驱动的扑击。单次封顶场景的差值不能证明真机提速。Android 上的高负载战斗、内存峰值、冷加载、GPU 耗时和渠道包体仍待实测。

### 连续网格与原画毛流（游戏当前版本）

与第一版毛发贴片相比，网格从 5,792 减到 5,622 个三角形，贴片从 29 减到 19 张，GLB 从 764,540 减到 741,508 字节。继续使用一张 512 × 512 的 RGBA 图集、单材质、28 根骨骼和四段动画。沿用现有原画与四张毛发素材。实景放大检查发现橙色尾毛的贴片高光偏亮，定稿只在白色尾尖保留贴片。

Blender 回导时按静止姿势合并 UV 拆点进行连通性检查。身体、耳朵、脚掌、鼻端和尾部合计 2,579 个独立位置，构成一个闭合表面。另有两片眼睑和 19 张毛发贴片。四段动画含首尾共 120 帧，124 组 UV 拆点逐帧对照未测出间隙。保留 372 次着地高度检查。同机位核对耳根、脚趾、后腿弯曲处、口鼻与胸毛。极近视角下脸颊毛尖仍能看出裁切，胸毛轮廓比原画更收拢。

同一石桥镇 S01 测试存档、W01、Chrome 横屏模拟，设备像素比 3。加载稳定后正常显示 240 帧，再仅关闭赤狐渲染器 240 帧。两次测量均在游戏默认尺寸下完成，放大审图单独进行。

| 版本与视口 | 显示 / 隐藏时绘制调用 | 显示 / 隐藏时提交三角形 | 显示时帧间隔 P50 / P95 |
| --- | ---: | ---: | ---: |
| 上版贴片 · 844 × 390 | 97 / 95 | 193,295 / 181,711 | 16.6 / 17.2 ms |
| 连续网格 · 844 × 390 | 97 / 95 | 192,955 / 181,711 | 16.6 / 17.4 ms |
| 连续网格 · 956 × 440 | 97 / 95 | 192,955 / 181,711 | 16.7 / 17.3 ms |

该镜头下单只赤狐仍增加 2 次绘制，提交的三角形从 11,584 减到 11,244。两种横屏尺寸复核读档、跟随、小跑、奔跑、追烬扑击、收回和重新出战。帧间隔为单次抽样，未验证 Android 真机 GPU 耗时或高负载战斗。

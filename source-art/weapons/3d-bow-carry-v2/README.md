# 左手持弓与斜背箭筒

[握点和箭筒前后对比](../3d-bows-v2/grip-carry.jpg) · [箭筒三视角对比](../3d-bows-v2/quiver.jpg) · [三款握点近景](../3d-bows-v2/grip.jpg) · [侧后方全身](../3d-bows-v2/proportion.jpg) · [九款弓背面](../3d-bows-v2/back.jpg) · [动作对照](../3d-bows-v2/movement.jpg) · [视频](../3d-bows-v2/carry.mp4) · [石桥镇](../3d-bows-v2/town.jpg)

2026-12-12，玩家左手持弓，背后只挂箭筒。所有弓共用 [spine_02 挂点和姿态](calibration.json)，由[导出适配器](../../../tools/model-pipeline/weapon_carry_calibration.py)写入[角色清单](../../../src/cocos/assets/resources/actors/raphael/manifest.json)。旧背弓坐标仅留作记录，换弓时只切换手中模型。

[角色渲染](../../../src/cocos/assets/scripts/actors/runtime/Actors.ts)将探索用的握点移入掌心。弓的局部原点跟随左手，待机、步行及跑动时绕同一位置调整朝向。出招时局部位移归零并恢复原动画的旋转。九种外观沿用各自的长度。另在[模型导出](../../../src/cocos/tools/build-bows.mjs)中收细「冬猎」与「暴雨将至」握柄中央，保留冰晶切面和铜箍。

[鹿纹箭筒](../../../src/cocos/assets/resources/actors/props-native/design-quiver/design-quiver.glb)从左腰斜向右肩。待机参考帧正背投影与竖直方向的夹角由约 46.3° 减到 33.6°。筒身中线长由约 0.559 增到 0.653 个角色模型单位，底部收窄，箭羽集中在肩侧。模型以原尺寸挂载。以待机、步行、跑动各 24 帧的背部表面作深度校准，未覆盖其他服装或全部动作过渡。

从仓库根目录执行 `node src/cocos/tools/build-quiver.mjs` 重建网格和道具清单。[离线脚本](../../../src/cocos/tools/build-quiver.mjs)使用 Three.js 和项目现有的 GLB 导出器，在同一个网格内制作椭圆皮筒、翻边、护底、背面皮环和错落的箭羽。沿用 [W04 彩色贴图](../../../src/cocos/assets/resources/actors/props-native/textures/scabbard-w04-albedo.png)中的鹿纹、皮革和金属，合计 2,528 个三角面、1 个材质。运行时沿用 design-quiver 资源名，旧 FBX 保存在[原始美术目录](../3d-design-v1/models/design-quiver/design-quiver.fbx)。本轮未生成新贴图或下载外部素材。

本轮在 test 档 Cocos Web 预览中检查了 9 种外观共 81 个视图和 40 件弓类装备的挂载切换。正背面看，弓的一端朝向镜头，投影比侧面短。跑动转待机的短暂过渡里，手腕摆动会让弓弦接近水平。TapTap 真机和其他服装组合待验。

## 移动时的持弓动作

2026-12-12，拉斐尔持弓移动改用 `walk_bow` 和 `run_bow`。上方动作图和视频记录的是调整前的步态。新动作保留肩部起伏、躯干转动、步幅和帧数，限制左臂向内的摆幅，手指沿用待机时的握姿。两段动作共用 `BOW_TRAVEL`，弓弦朝上并位于左前臂内侧，留在护臂与躯干之间。待机和射箭继续使用原动作。

从仓库根目录运行 `node src/cocos/tools/build-bow-travel.mjs` 可重新生成。脚本读取拉斐尔当前 GLB 的步行、跑步和待机轨道，用项目已有的 Three.js 和 GLB 工具写回两段动作。重新导出基础角色后应再执行一次。运行时沿用左手挂点和 Cocos 的骨骼动画混合。

逐帧核对了两段动作的 41 个步行采样和 21 个跑步采样，循环首尾的握点与弓身朝向一致。test 档 Web 预览使用层木猎弓，在石桥镇检查了慢走、跑步、转身、停步和射箭后的移动。其他弓型共用这套动作，尚未逐款复测，也未做 TapTap 真机验收。

## 早期贴背校准记录

下面的记录及截图保留旧版背弓方式，当前效果见上方链接。

用户截图指出背弓离身体太远。检查确认有两处原因：七把弓沿用较大的后向、侧向偏移；弓与箭筒又共用了背剑的 `spine_03` 上胸挂点，跑动时会偏离对应的下背表面。

本轮复用现有 Cocos `SkeletalAnimation.createSocket`、Blender 求值蒙皮与 BVH 测量：弓、箭筒单独使用 `spine_02` 中背挂点，站立时按当前衣服背面重新定位。W07/W09/W10/DE02/L02 的弓握点由 `[.22,1.20,-.34]` 调至 `[.13,1.20,-.155]`；W08/DU2-04 保留相反一侧，按其衣服表面调至 `[-.13,1.20,-.165]`。箭筒对应收向背部。原有弓轴、模型尺寸、手持/搭箭参数继续使用。

主挂点继续用于剑、双手剑及法杖；各武器绑定保存自己的背部父节点。两个背部挂点的参考矩阵在同一待机姿态下固定，避免异步加载附件期间参考姿势漂移。动作结束仍走原有脱战计时并收回背部。

- 数据依据：[背部表面](back-surface.json)、[不同骨骼的步行/跑动贴合测量](anchor-measurements.json)、[校准文件](calibration.json)。
- 实际画面：[前后对比](runtime/bow-carry-before-after.jpg)、[七把弓背面与侧面](runtime/all-bows-back-carry.jpg)、[步行、跑动、拉弓、收回](runtime/carry-motion-check.jpg)。均为实际 Cocos 网格与材质，没有重绘角色或替换截图里的武器位置。
- 验证：[78 个挂载/姿势视图](runtime/after/report.json)、[七把弓八向搭箭及七次放箭](runtime/all-bows-review.json)、[剑/双手剑/法杖收持回归](runtime/carry-controls.json)、[本地入口与行囊](runtime/canonical-smoke.json)。类型检查和 web-mobile 构建通过。

模型/纹理没有重建；人物、四款发型和原 14 组动作由原 GLB 字节哈希核对保留，见 [保护记录](preservation.json)。本轮没有新增依赖、图片生成或资源下载。校准通过 [数据适配器](../../../tools/model-pipeline/weapon_carry_calibration.py) 接入当前发型和武器导出流程，后续重导出沿用相同位置。

[接入记录](install-record.json)、[美术观察](art-review.json)。本轮检查覆盖所列角度与代表动作，不把用户的美术验收标记为已完成。

[本地 3D 入口](http://127.0.0.1:7469/?view=2d&player=3d&hair=dante&revision=bow-carry-v2)。旧来源与 2D 依据见 [24 件武器模型](../3d-design-v1/README.md)。

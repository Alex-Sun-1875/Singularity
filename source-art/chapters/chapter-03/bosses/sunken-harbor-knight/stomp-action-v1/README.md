# 加雷斯 · 立马踏击完整动作

此稿留作动作素材。加雷斯的当前第三招见[破阵冲撞](../charge-action-v1/README.md)。

以[横举长枪确认稿](../concept-v4/character.png)和[骑阵投枪的整身姿势](../javelin-action-v1/README.md)为基准。骑士后移重心，战马以后蹄支撑，双前蹄扬起再同时落下。下一拍前腿承重、马颈下沉，最后站稳。左手维持耳侧握枪，右手低持弯马刀。

2.88 秒循环预览在 1.44 秒的双蹄触地帧首次出现碎石和低尘。碎石离地后落回，灰褐低尘从两蹄之间贴地扩开并逐渐散去。预览已逐帧检查起手地面的干净程度、落蹄与出尘时序，以及姿势回到开头。Cocos 动作绑定与近身范围判定仍待接入。

[整身图集](stomp-rider-atlas.png)为 1680 × 1820 像素 RGBA，按行排列 16 格，每格 420 × 455 像素。以预览开始为 0，采样时刻为 0、520、640、800、880、960、1040、1120、1280、1360、1440、1520、1680、1800、2000、2240 毫秒。[落蹄贴图](stomp-dust-atlas.png)为 768 × 352 像素 RGBA，每格 384 × 176 像素，按行排列为初次扑尘、峰值、扩散和余尘。两套图集可分别绑定动作与命中事件。

关键帧及落蹄贴图由 Codex 内置 Images 2.6 生成。动作提示词要求 *matched mounted body in fixed three-quarter view, hind hooves planted, rock weight back, rear moderately, two forehooves contact, settle naturally, keep a low right-hand sabre and the left grip*. 特效提示词要求 *paired hoof-contact puffs, low uneven earth dust, small stone chips, spread and dissipate on transparent background*. 使用既有亮银枪贴图合成持枪动作。Pillow 与 SciPy 用于清边、注册蹄位、插帧和合成。预览地面采样自 Cocos 测试场录像。

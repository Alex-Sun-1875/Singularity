# 主角贴图与实时姿势采样

衣甲的法线、ORM 和默认 Dante 发型的颜色贴图从 1024×1024 缩到 512×512。保留贴图 UUID、材质槽、采样设置及高清原稿。法线以线性向量平均后归一化，ORM 分通道平均，发色在线性光空间按透明度加权后缩小。 [衣甲原稿](../../source-art/characters/3d-appearance-v3/textures) · [发型原稿](../../source-art/performance/mobile-hair-textures-v1/candidate/actors/hairstyles-v3/textures/redesigned-dante-color.png)

用 TapTap 0.3.116 包里的原 ASTC 与 Cocos 编码器的 4×4 小样对照。两张衣甲贴图各保留一级，发型保留完整 mip 链。三个贴图的压缩块合计少 2,621,440 字节，即 2.50 MiB。 [尺寸与编码记录](../../src/cocos/test-results/performance/hero-material-and-pose-20261208/exported-astc.json)

实时姿势更新沿用 Cocos 的帧内混合时机。朝向已知时，仅采样参加本帧混合的侧步。法杖受击的固定姿势在首次使用时采样并复用。 [实现](../../src/cocos/assets/scripts/actors/runtime/PlayerCombatLocomotion.ts) · [Cocos 动画状态](https://docs.cocos.com/creator/3.8/manual/en/animation/animation-state.html)

## 画面与动作复测

Chrome 在 844×390 和 932×430 两种横屏下加载了三张 512 贴图，衣甲辅助贴图和颜色贴图分别沿用原来的 mip 层级策略。分别检查战斗距离和正背面近景，发型轮廓与衣甲纹样保留，近看能看出发丝细节略软。 [正面](../../src/cocos/test-results/performance/hero-material-and-pose-20261208/front-compare.png) · [背面](../../src/cocos/test-results/performance/hero-material-and-pose-20261208/back-compare.png)

每种尺寸回放 432 帧，比较 45 个骨骼和挂点的世界变换。覆盖直走、跑动、双向侧步、后撤、暂停和法杖受击。单次回放采样从 1,401 次降至 887 次，减少 36.7%。直走和跑动各从每帧四次降为两次。受击姿势由 21 次采样降为一次。转向收尾的最大位置差为 0.45 毫米。网页预览、TypeScript 与 256 项项目测试通过。 [回放数据](../../src/cocos/test-results/performance/hero-material-and-pose-20261208/comparison.json)

## 北岗军寨走打 CPU

用同一台 macOS 主机、Chrome、1688×780 画布和 60 FPS 设置，对 20 级弓手按原版、优化版、优化版、原版各测 18 秒。每轮移动 61.3–61.6 米、释放 11 次技能。两版 Cocos 引擎脚本哈希一致，604 个游戏模块中只有 `PlayerCombatLocomotion.ts` 的编译结果变化。 [逐轮原始读数](../../src/cocos/test-results/performance/hero-material-and-pose-20261208/timing-final.log)

| 指标 | 原版两轮均值 | 优化版两轮均值 |
| --- | ---: | ---: |
| Chrome 进程总 CPU，占 12 个逻辑核 | 9.88% | 7.02% |
| 渲染主线程 CPU | 7.39 ms/帧 | 4.24 ms/帧 |
| 帧率 | 59.49 FPS | 59.80 FPS |

该走打样本中，合并改动后的 Chrome 进程总 CPU 相对下降约 29%。TapTap 真机 CPU、GPU 和温升待测。

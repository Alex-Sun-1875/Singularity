# 0.3.117 测试包性能复查

## 采样范围

包体数据来自已上传的 0.3.117 TapTap test ZIP。渲染和主线程调用栈来自同批玩法与资源的 Web 预览，预览构建号为 0.3.116。macOS 26.3、Chrome ANGLE Metal（Intel UHD 630）、844×390 横屏逻辑视口、1688×780 画布，目标 60 FPS。使用项目走打驱动在北岗军寨用正常战斗规则各跑一次战士与火法。每组先做 18 秒帧基线，再取约 10 秒调用栈，最后独立采约 4.5 秒逐渲染通道计数。两段基线各释放 8 次技能，分别移动 61.0 米和 64.4 米。两组没有网页报错。

| 北岗军寨走打 | 战士 | 火法 |
| --- | ---: | ---: |
| 平均绘制 FPS | 59.77 | 60.02 |
| P99 帧间隔 | 21.3 ms | 21.2 ms |
| 基线每帧绘制中位数 | 86 | 81 |
| 渲染通道采样的每帧 UI 绘制均值 | 44.7 | 46.1 |
| 渲染通道采样的每帧阴影绘制 | 8 | 5 |
| 渲染通道采样的每帧阴影三角形 | 24,167 | 17,589 |

战士和火法走打中的事件与预热状态不同。当前采样用于定位各自热点。百分位来自 Cocos 绘制回调。尚缺 0.3.117 TapTap 真机的 GPU 时间、冷启动、温升和同设备 A/B。 [采样脚本、日志与原始数据](../../src/cocos/test-results/performance/optimization-review-20261208/)

## CPU 优先级

两个 V8 调用栈窗口各覆盖 602 个绘制帧。按引擎调用路径汇总采样时间，再除以该窗口帧数。数值用于比较主线程路径的规模。玩法步进包含移动，提交与动画路径也可能包含其他列出的调用。

| 采样路径 | 战士（ms/帧） | 火法（ms/帧） |
| --- | ---: | ---: |
| CPU 侧渲染录制、绑定与提交 | 0.50 | 0.63 |
| UI 遍历、合批和缓冲上传 | 0.39 | 0.33 |
| 渲染参数缓冲更新 | 0.17 | 0.15 |
| 玩法步进 | 0.23 | 0.31 |
| 主角移动路径，含胶囊碰撞 | 0.09 | 0.12 |
| 火法地面特效更新 | — | 0.10 |

[调用栈分组结果](../../src/cocos/test-results/performance/optimization-review-20261208/cpu-stack-groups.json)

第一项做常驻 HUD 的合批。新增的两段约 8 秒逐节点样本中，实际每帧 UI 绘制中位数是战士 47 次、火法 44 次。小地图和周边按钮每帧占 13 次、12 次，其中小地图的圆形模板绘制占 2 次。头像的裁切区每帧占 3 次，两个窗口均无脏渲染数据更新。先合成静态装饰，再验证头像能否复用带圆形透明边的底图，减少模板与纹理切换。小地图的遮挡、探索迷雾和点击区域需要同画面对照。 [战士逐节点数据](../../src/cocos/test-results/performance/optimization-review-20261208/cpu-hud-war.json) · [火法逐节点数据](../../src/cocos/test-results/performance/optimization-review-20261208/cpu-hud-fire.json)

其次检查玩法步进内的移动和碰撞，先定位胶囊调用、地形查询和重复同步各自的实际开销。火法地面特效的固定投影和重复顶点计算可单独优化。武器阴影可按减少提交次数衡量 CPU 价值。仍需在同设备同帧率下对照热区和进程总 CPU，才能估计实际整场收益。

## 持续运行

1. 优先验证持武器角色的阴影网格。战士的 W01 实体武器单独占 3 次阴影绘制及 6,578 个阴影三角形。头、发、手臂合计再占 4 次阴影绘制及 10,472 个三角形。可以沿用衣服的低模投影方式，先用保留剑尖、护手和动作轮廓的单材质武器投影网格做对照，再验证头发与手臂。按当前捕获，单一武器投影材质在这一用例有减少 2 次每帧阴影绘制的空间。GPU 时间需同机复测。 [投影实现](../../src/cocos/assets/scripts/actors/runtime/HeroBodyBatches.ts) · [战士渲染通道原始数据](../../src/cocos/test-results/performance/optimization-review-20261208/war-render.json)
2. 火法的火墙、火柱和地火场可复用更多顶点工作。约 10 秒火法采样中，`Effects.update` 117 ms、`NativeSkillVfx.fireSurface` 59 ms、`FireMageEffects.grid` 35 ms。三者包含子调用，数字会重叠。静止地面投影已有缓存。火柱仍对固定落点逐帧检查遮挡，相邻两张动画帧的火柱网格还会各算一遍地形与形变。可按场域、几何和地形遮挡版本复用固定落点，两个动画帧共享位置结果，保留原来的形状、动画混合和遇墙裁切。 [特效网格](../../src/cocos/assets/scripts/combat/runtime/FireMageEffects.ts) · [火法调用栈](../../src/cocos/test-results/performance/optimization-review-20261208/fire-profile.json)
3. 胶囊移动与 UI 提交继续单独看。主角移动路径在两段调用栈采样中分别出现约 52、74 ms。地面步进和 Bullet 胶囊各自有碰撞职责，可以先复用采样坐标和相邻地面高度结果，验收台阶、贴墙、闸门和冲刺位移。UI 在两段渲染通道样本均为单项提交次数最多的通道。下一轮可从仍分开的静态 HUD 图层查纹理和材质边界。 [移动路径](../../src/cocos/assets/scripts/app/ChapterGame.ts#L210) · [战士调用栈](../../src/cocos/test-results/performance/optimization-review-20261208/war-profile.json) · [现有 HUD 改动与基线](web-ui-batching-census-2026-12-07.md)

## 分包与加载

- 完整上传 ZIP 为 149.88 MB，其中 ASTC 条目的压缩体积为 128.49 MB，占约 85.7%。`painted-terrain`、`map-atlas`、`dungeon-terrain` 与 `regional-terrain` 合计 38.08 MB。`map-atlas` 的 11.65 MB 包含世界与多个地区插画，已由地图面板按页面请求。可按地图层级拆分包，继续共用地点图和小地图的实景底图。`native-weapons` 另有 18.39 MB，可按武器类型分组。首发装备已在独立的 0.80 MB `starter-weapons` 内，拆其余武器的收益应测首次换装和旧存档冷启动。
- 共用地面特效图集在 `boot-vfx` 中占 0.414 MB 压缩，解包 ASTC 为 0.935 MB。`Effects.preload` 在所有启动场景加载它。普通敌人的部分攻击也会使用图集。可按当前地图的攻击表现决定是否随启动加载，在相关战斗可发生前准备就绪。
- 筛查单个 ASTC 原始载荷至少 32 KiB 的资源，只找到 48,381 字节的压缩体积可通过整文件去重节省。优化图集尺寸和资源按使用时机分发的优先级更高。

包体均为十进制 MB，分包体积按 ZIP 条目压缩字节求和。分包体积只用于比较资源规模，实际网络传输需在 TapTap 真机冷缓存采样。 [包体清单](../../src/cocos/test-results/performance/optimization-review-20261208/package-census.json) · [分包配置](../../src/cocos/release/shared/resources.json) · [Web 启动原始数据](../../src/cocos/test-results/performance/optimization-review-20261208/web-cold-start.json)

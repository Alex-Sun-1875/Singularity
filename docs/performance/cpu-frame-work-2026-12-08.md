# 常驻 HUD 与战斗 CPU 优化

## 实现

- 主角常驻头像在五张专用原画的透明通道里预裁圆形。分辨率和原画 RGB 逐像素一致。借用平面角色帧的路径仍按需启用原有模板裁切。小地图空置装饰合入已有按钮图集，普通按钮的 34 个已有区域保持原像素和原坐标。 [头像检查](../../src/cocos/test-results/performance/cpu-frame-20261208/asset-check.json) · [图集检查](../../src/cocos/test-results/performance/cpu-frame-20261208/atlas-check.json)
- 主角移动复用传给胶囊控制器的坐标和位移向量。地面规则返回原位置时复用起点高度。保留 Bullet 扫掠、静态碰撞同步与胶囊回落距离。 [移动代码](../../src/cocos/assets/scripts/app/ChapterGame.ts#L210)
- 火柱按施法实例和关卡碰撞版本复用固定落点的高度与遮挡结果。混合相邻两张动画帧时共用本帧计算出的顶点位置，仍分别写入两张动画帧的 UV 与透明度。 [特效代码](../../src/cocos/assets/scripts/combat/runtime/FireMageEffects.ts#L354)

## 对照验证

预览 A 为上一批玩法与资源的 0.3.116 构建。预览 B 为此轮 0.3.117 源码的 Web test 导出。两份构建的引擎脚本哈希一致，481 个主包模块中只有运行版本及本轮四份相关应用模块变化。 [构建与模块检查](../../src/cocos/test-results/performance/cpu-frame-20261208/build-comparison.json)

| 用例 | 原版 | 优化版 |
| --- | ---: | ---: |
| 北岗军寨驻足，844×390 HUD 每帧绘制中位数 | 36 | 33 |
| 北岗军寨驻足，932×430 HUD 每帧绘制中位数 | 36 | 33 |
| 双重火柱回放地形高度查询 | 46,403 | 41,548 |
| 双重火柱回放可见性查询 | 36,320 | 34,785 |

两种横屏真实触控均能打开头像的技能页和小地图的地图页。圆形地图裁切原样工作。火柱回放覆盖 156 帧，包括改变障碍版本、改变朝向和切换减弱动态效果，顶点位置、UV、颜色和索引逐项一致。北岗军寨、石桥边地和石桥镇各回放 300 帧，覆盖遇阻和闪避，位置、资源和战斗事件一致。应用及核心 TypeScript 检查、256 项现有测试和 Web test 构建通过。 [画面对照](../../src/cocos/test-results/performance/cpu-frame-20261208/hud-comparison.png) · [844×390 原始数据](../../src/cocos/test-results/performance/cpu-frame-20261208/verify-B-844.json) · [932×430 原始数据](../../src/cocos/test-results/performance/cpu-frame-20261208/verify-B-932.json) · [构建日志](../../src/cocos/test-results/performance/cpu-frame-20261208/build-final.log)

头像边缘和小地图装饰描边的抗锯齿有轻微差异。检查了最终合成后的外观。

## CPU 对照

北岗军寨火法在 macOS Chrome 158 的 1688×780 画布上走打。目标 60 FPS，按原版、优化版、优化版、原版分别启动独立浏览器进程，各采 18 秒。两对技能释放数分别为 9 和 8，走打距离在 62.59–64.15 米。每轮帧率都在 59.87–59.97 FPS。每帧绘制中位数由 81 次降至 78 次。配对结果以实际采样范围记录。

| CPU 指标 | 第一对 原版 → 优化版 | 第二对 原版 → 优化版 |
| --- | ---: | ---: |
| Chrome 总 CPU，按 12 逻辑核归一化 | 6.61% → 6.16% | 7.64% → 9.18% |
| 渲染主线程 CPU | 3.96 → 4.05 ms/帧 | 5.26 → 7.15 ms/帧 |
| P99 帧间隔 | 19.6 → 19.6 ms | 20.4 → 20.4 ms |

走打样本未测得稳定的整场 CPU 降幅。专项回放停住游戏帧循环，只重复生成火柱网格。两版各六轮，每轮生成 2,184 帧、1,858,780 个顶点。每轮耗时中位数由 133.15 ms 降至 129.70 ms，约少 2.6%。该专项耗时覆盖网格生成，TapTap 真机整场 CPU 和温升待测。 [走打采样](../../src/cocos/test-results/performance/cpu-frame-20261208/ab.log) · [火柱 CPU 专项](../../src/cocos/test-results/performance/cpu-frame-20261208/fire-cpu.json)

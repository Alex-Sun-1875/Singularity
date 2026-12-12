# 主角衣甲投影优化

移动端用一个随原骨骼蒙皮的低模绘制衣甲投影。主画面继续由原衣甲网格和材质绘制。部分衣甲隐藏或专用资源加载失败时，使用原部件投影。链路复用 Cocos 的阴影通道与项目现有的角色分包。 [运行时代码](../../src/cocos/assets/scripts/actors/runtime/HeroBodyBatches.ts) · [Cocos 阴影通道](https://docs.cocos.com/creator/3.8/manual/en/shader/surface-shader/render-usage.html)

离线脚本复用既有 meshoptimizer 依赖，保留顶点的实际蒙皮权重和开放边界。护臂、上衣、两条腰带、靴子、裤子和肩甲合成一个 7,117 三角形的投影网格，原衣甲共 19,918 个三角形，减少 64.3%。源 GLB 约 244 KiB。 [生成脚本](../../src/cocos/tools/build-hero-clothing-shadow.cjs) · [几何记录](../../src/cocos/test-results/performance/clothing-shadow-20261208/geometry.json) · [meshoptimizer](https://github.com/zeux/meshoptimizer#simplification)

## 网页画面和绘制复测

使用 Chrome 和 Intel UHD 630，帧率设置为 60 FPS。在 844×390、932×430 两种横屏下，用同一预览构建切换原投影、低模投影并恢复原投影，覆盖石桥镇与北岗军寨中的站桩、走路、挥剑、拉弓和闪避。两种蒙皮模式下每帧少提交 2 次阴影绘制和 12,801 个阴影三角形，主渲染通道的绘制和三角形计数一致。 [844×390 绘制记录](../../src/cocos/test-results/performance/clothing-shadow-20261208/draw-and-lifecycle-844.json) · [932×430 绘制记录](../../src/cocos/test-results/performance/clothing-shadow-20261208/draw-and-lifecycle-932.json)

| 场景 | 阴影绘制次数/帧 | 阴影三角形/帧 |
| --- | ---: | ---: |
| 石桥镇 | 10 → 8 | 35,090 → 22,289（−36.5%） |
| 北岗军寨 | 11 → 9 | 33,786 → 20,985（−37.9%） |

12 组截图的变化集中在阴影边缘和自阴影。单张最多 82 个像素变化，其中最多 18 个像素超过 4 色阶。切回原投影后全部逐像素恢复。部件隐藏、角色隐藏与恢复、切场重进通过。网页预览、TypeScript 与 256 项项目测试通过。 [像素对照](../../src/cocos/test-results/performance/clothing-shadow-20261208/pixels.json) · [挥剑对照图](../../src/cocos/test-results/performance/clothing-shadow-20261208/sword-comparison.png)

## 北岗军寨走打的 GPU 耗时

在同一构建上按原投影、低模投影、低模投影、原投影采样，每轮 15 秒。画布为 1688×780，四轮各移动约 50–52 米、释放 6–7 次技能。以 WebGL GPU 计时查询测量阴影阶段，原版 449 个样本，优化版 450 个样本。中位数从 2.409 ms 降至 2.286 ms，下降约 5.1%。每轮帧率为 59.58–59.99 FPS。TapTap 真机的 GPU 耗时和温升待测。 [原始采样](../../src/cocos/test-results/performance/clothing-shadow-20261208/gpu-abba.json)

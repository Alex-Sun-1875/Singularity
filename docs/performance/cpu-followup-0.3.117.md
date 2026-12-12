# 0.3.117 后续 CPU 优化检查

## 采样

使用已包含 HUD 合批、胶囊向量复用和火柱优化的 0.3.117 Web test 构建。macOS Chrome 158、ANGLE Metal、横屏逻辑视口 844×390、1688×780 画布，目标 60 FPS。北岗军寨 20 级雷法走打和石桥边地驻足各先采 18 秒帧基线，再独立录约 10 秒 V8 调用栈和约 6.5 秒诊断计数。雷法专项的另一个约 9.5 秒窗口加载了最新不透明小地图图集。调用栈时间包含子调用，用于定位。TapTap 真机 CPU 和整场优化收益待同设备对照。

| 用例 | 平均 FPS | P99 帧间隔 | 主线程 CPU | 每帧绘制中位数 |
| --- | ---: | ---: | ---: | ---: |
| 北岗军寨雷法走打 | 59.93 | 19.7 ms | 4.30 ms/帧 | 78 |
| 石桥边地驻足 | 59.65 | 19.4 ms | 5.63 ms/帧 | 111 |

走打基线移动 68.1 米并释放 8 次技能。两个基线均无网页错误。 [帧与调用栈日志](../../src/cocos/test-results/performance/cpu-followup-20261208/review.log)

## 建议顺序

1. **先处理画外普通怪的表现更新。** 北岗军寨 390 帧调用 `FlatActors.show` 共 7,331 次。用主摄像机视锥和 Cocos 世界包围盒复核，其中 6,583 次（89.8%）在主摄像机视野外。平面角色更新在独立约 10 秒的调用栈占 96 ms，含画内和画外角色。优先验证保守的屏外范围，把朝向换帧、图集和材质同步推迟到即将入镜时执行。继续推进角色动作时钟、移动、寻敌、受击和离屏发出的弹道或预警。验证回镜第一帧、快速转镜及画边招式。 [视锥与角色计数](../../src/cocos/test-results/performance/cpu-followup-20261208/thunder-counts.json) · [角色表现](../../src/cocos/assets/scripts/actors/runtime/FlatActors.ts#L511)
2. **减少雷法电弧每顶点的重复计算。** `ThunderArcField.flushBeams` 的调用栈在 10.23 秒占 88 ms，覆盖投影、几何生成和上传。另一个 568 帧窗口提交带纹理的电弧批次 1,308 次，生成 402,677 个顶点，单帧最高 1,342 个。每个顶点建立两个临时向量并计算长度，但结果半径没有传到网格更新。可以先用标量计算同样的顶点，去掉未被使用的半径，再验证复用同拓扑的索引和 UV。保留电弧触地、连锁走向和手部挂点。 [雷法专项](../../src/cocos/test-results/performance/cpu-followup-20261208/thunder-detail.json) · [电弧网格](../../src/cocos/assets/scripts/combat/runtime/ThunderArcField.ts#L109)
3. **优先复用同帧地形高度，并检查驻足提示的重算。** 雷法专项 17,894 次高度查询中，8,663 次与同帧已有查询的 X、Z、地表类型一致。适合从命中率高的调用链开始共享已有结果，评估复用本身的 CPU 成本。石桥边地驻足时，交互提示的定位与遮挡检查在约 10 秒采样占 66 ms。提示目标、相机和 HUD 布局无变化时，可以复用定位结果。其 390 次特殊任务提示更新只产生一种显示数据，可按相关任务状态而非总帧修订号刷新。 [高度计数](../../src/cocos/test-results/performance/cpu-followup-20261208/thunder-detail.json) · [驻足调用栈](../../src/cocos/test-results/performance/cpu-followup-20261208/town-profile.json) · [交互提示](../../src/cocos/assets/scripts/world/runtime/SceneInteraction.ts#L55)

上述调用次数、顶点数和采样耗时是热点规模。整场 CPU 降幅需在候选实现保留玩法和画面后，同路线、同帧率实测。

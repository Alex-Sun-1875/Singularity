---
name: singularity-development
description: 开发、修复、验证或打包剑与火的 Cocos 主工程。用于 Blender 地图制作与地面重贴、RGB 地表混合、模型与动画、宠物造型与毛发烘焙、战斗低模、素材库复用、画质与性能对照，以及 TapTap、微信小游戏和 HTML 预览。
---

# 剑与火开发与交付

## 目标

让用户指定的行为在目标场景可用，交付可复核的改动或本次构建的产物。以[项目入口](../../../AGENTS.md)选择涉及的专项技能，工程边界见 [Cocos 约定](../../../src/cocos/AGENTS.md)。以下命令从仓库根运行。

## 功能与修复

涉及玩法决策时，按[游戏设计规范](../../../docs/design/standards/README.md)查对应主题。跨章节或多系统取舍用[游戏设计技能](../singularity-game-design/SKILL.md)。长期玩法规则写回设计目录，这里保留工程接入、验证与交付方法。

根据实际入口、当前实现和验收场景决定改法。修复时用原问题验证结果，功能变更覆盖主路径与受影响的异常、恢复或旧档。检查失败就定位差异、修正并重跑，区分既有问题和本次回归。

| 要验证的结果 | 可复用的证据 |
| --- | --- |
| 配表与调试 | 按[游戏数据规范](../../../docs/development/game-data.md)维护唯一的 `assets/scripts/data/`。用 `tools/game-data/` 中的 Node.js 工具处理 JSON 配表，命令行和 Web 沙盒共用字段定义与校验器。改表运行 `npm run data:generate` 与 `npm run data:check`。新计算注册到 Web 测试的「数据调试」页面，运行 `npm run data:test`。小游戏各档位均不得带入页面或调试脚本。 |
| 类型与规则 | `npm run check`、`npm test` 或受影响的用例，检查真实状态变化。 |
| 可见与可操作 | `npm start` 打开 [concept-2d](http://127.0.0.1:7469/?view=2d&player=3d)，核对已加载本次改动。按[手机 UI 规范](../singularity-ui-design/SKILL.md)实测画面与触控，PC 仅作对照。 |
| 渠道能力 | 按[平台差异表](../../../docs/development/platform-adapters.md)验证正确宿主、失败恢复和存储隔离。模拟与平台实测分列。 |
| 进入版本的变化 | 在[变更记录](../../../src/cocos/release/changes.json)写入实际玩家效果。纯协作指令或历史文档调整无需生成游戏更新条目。 |

## Blender 制作与性能

角色、宠物、怪物、武器和场景 3D 资产优先使用 Blender。制作前读 [Blender 资产工作流](references/blender.md)，先查项目素材库，再按任务选用 `using-blender` 的建模与检查方法。

扩建地图、复用旧地形或重贴地面时，按[地图地表与场景布置](references/map-ground.md)处理。石板、泥土与草甸交界处优先用可编辑的 RGB 遮罩，分别控制石路、草地和砖缝草。在全图和角色视角核对入口、猎群和传送落点。

设计新宠物或修改毛发、四足绑定、战斗低模时，参照[赤狐制作案例](references/pet-fur.md)，按物种重定比例和毛流。用同机位的高模、上版和候选版检查局部与战斗尺度的差异。收到“像贴上去的”、露缝或穿插反馈时，先复现截图机位，再按[毛层贴合检查](references/pet-fur.md#毛层贴合检查)复查正脸、另一侧和回导后的连续动作。

遵循 [Blender 资产审图规范](../../../docs/design/standards/presentation.md#blender-资产审图)。保留可编辑源文件，在游戏工程外导出和回导候选版。交付预览后等待用户明确确认接入该版，再执行游戏导入和实景验证。

画面和性能一起验收。先记录目标镜头、动作关键帧与开销，优化后同机同场景复测。保留轮廓、材质层次、动作节奏和玩法反馈，检查帧耗、绘制、内存、加载与包体。按[真机性能技能](../taptap-device-performance/SKILL.md)区分 Web 预览和 Android 实测。缺少设备时明确未验范围。

## 构建交付

用户要求打包时，按[档位与验收标准](../../../docs/development/build-profiles.md)选择[渠道入口](../../../src/cocos/release/README.md)。默认 `npm run pack:taptap`，正常登录的 `test` 包。微信用 `npm run pack:wechat`。只有明确要求正式发布包才选 `release`，游客包也需明确指定。

- 仅检查配置时在命令后加 `-- --check`，不升版。实际导出共用构建锁，失败后先查已分配版本、日志和产物再重试。
- 核对本次 ZIP、哈希、清单、版本、档位、登录方式与渠道。分别报告整包、首包和可玩前资源量，说明平台和真机待验项。正式包另核对同渠道上线基线、随包更新日志和归档。
- 出包后保持发布基线不变。收到上线登记任务时，按[正式发布基线](../../../docs/development/build-profiles.md#更新条目与正式发布基线)核验实际发布证据。

## 素材与 Git

保留定稿、原始参考、生产源文件、许可、必要的来源与验收记录及 Cocos `.meta`。按[美术文件存放与清理](../../../docs/assets/image-processing.md#美术文件存放与清理)将草稿、候选和中间产物直接写入仓库外的 `../Singularity-asset-archive/work/<任务>/`，清理前核对引用。安装包、原始采样、登录凭据和上传会话信息留在提交之外。

要求提交时，核对工作区和暂存区，隔离本次路径，保留其他暂存内容。按 `.gitattributes` 处理 LFS，检查待提交差异与 `git diff --cached --check`。只要求本地提交时交付提交哈希。要求推送时核对指定分支或当前上游，保留 hooks 和双方历史，推送后验证远端包含目标提交。

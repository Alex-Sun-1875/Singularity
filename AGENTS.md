# 剑与火 · 项目协作

## 目标与完成标准

主工程是 [src/cocos](src/cocos/AGENTS.md)，使用 Cocos Creator 3.8.8 和 TypeScript。以 TapTap 小游戏的 Android 手机横屏体验为主，微信独立交付，HTML 用于预览。Maker / UrhoX / Lua 约定只适用于历史工程。

- 按用户要看到的变化交付。实施任务默认持续到完成接入、检查结果、修正偏差并复测。**Blender 资产先交付[审图版](docs/design/standards/presentation.md#blender-资产审图)，等用户看过并明确同意接入该版后，才导入游戏。** 局部受阻时继续可做的部分，列清已验证范围、剩余影响和需要的条件。
- 方案优先复用项目组件、引擎能力和现成资源。需要外部方案时比较兼容性、维护情况和许可证。验证力度随风险选择，已有检查覆盖不足时补最小必要验证。
- 游戏行为或资源有实际变化时，在 [changes.json](src/cocos/release/changes.json) 追加唯一 ID 和实际效果。保留用户改动、存档和原始素材。打包、上传、提审、上线和 Git 推送各按授权范围执行。
- 设计草稿、未选方案、过期设计和制作中间产物一律放在项目目录外。以仓库根为基准，新任务使用 `../Singularity-asset-archive/work/<任务>/`，旧资料按日期和原路径归档。制作前确认输出位置，定稿后只接入需要保留的文件，遵循[美术文件存放与清理](docs/assets/image-processing.md#美术文件存放与清理)。

## 按任务选择依据

整体玩法、跨系统设计和规范维护从[游戏设计技能](.agents/skills/singularity-game-design/SKILL.md)进入，长期规则统一维护在[游戏设计规范](docs/design/standards/README.md)。规划后续章节任务与高阶遭遇时，先核对[第一、二章旧地图复用](docs/design/standards/world.md)。单项制作可直接查相应专项。

| 任务 | 交付与验收重点 |
| --- | --- |
| [开发、修复与打包](.agents/skills/singularity-development/SKILL.md) | 在受影响的场景验证实际行为。用户要求打包时默认 TapTap `test`，仅明确要求正式包时选 `release` 并附更新日志。 |
| [UI、HUD 与交互](.agents/skills/singularity-ui-design/SKILL.md) | 所有功能以手机横屏实景和触控为准，保护游戏主区域。PC 网页仅作对照。 |
| [章节与成长](.agents/skills/singularity-chapter-design/SKILL.md) | 开放范围、等级上限与任务一致，旧档可续接新主线。 |
| [关卡与探索](.agents/skills/singularity-level-design/SKILL.md) | 沿实际路线检查地标、机关教学、战斗与休整节奏，分别走通分支和回程。 |
| [普通怪与猎群](.agents/skills/singularity-monster-design/SKILL.md) | 按实际遭遇核对击杀经验、刷新和清场节奏。 |
| [具名 Boss](.agents/skills/singularity-boss-design/SKILL.md) | 正常速度实战核对三阶段、动作连续性、特效与命中。 |
| [战斗手感](.agents/skills/singularity-game-feel/SKILL.md) | 对齐触控、动作、命中、受击与下一次操作，检查连续出招和减弱动态效果。 |
| [音乐与音效](.agents/skills/singularity-audio-design/SKILL.md) | 按真实事件和已选声音方向核对出手、混音、循环与前后台恢复。 |
| [玩法试玩](.agents/skills/singularity-playtest/SKILL.md) | 用最小原型或实际场景比较策略和改动，区分规则模拟、真机操作与真人初见。 |
| [游戏数据与 Web 调试](docs/development/game-data.md) | 游戏配置统一归入 `assets/scripts/data/`，JSON 配表由项目的 Node.js 工具校验并生成 TypeScript，计算和调试复用 Web 测试版「数据调试」页面。小游戏不包含调试工具。 |
| [自动操作与悬赏](docs/design/standards/automation.md) | 核对模式切换、跨图继续、清场续单、手动接管和任务提示。 |
| [随机收益](docs/design/standards/reward-dice.md) | 按来源核对是否掷骰、次数和结算，再按[开发规范](docs/development/reward-dice.md)验证表现与防重发。 |
| [地图](docs/maps/map-art-style-v1.md#地图制作流程) | 新增或重制先选用或补画区域原画，再按角色尺度另绘实景。调整时对照原画，实走路线，地点图与小地图共用实景底图。 |
| [图像与下载](docs/assets/image-processing.md) | 贴图生成与生成式编辑使用内置 `image_gen`，保留来源及验收记录。模型、依赖和运行环境按[直连要求](docs/assets/image-processing.md#模型依赖和运行环境下载)下载。 |
| [真机连接与性能](.agents/skills/taptap-device-performance/SKILL.md) | 同机同场景对照，保持既有帧率上限和玩法表现。 |

项目技能的源文件随仓库维护在 [`.agents/skills/`](.agents/skills/)。其他入口链接到同一份。长期约定在对应主题维护，旧版本记录仅作追溯。

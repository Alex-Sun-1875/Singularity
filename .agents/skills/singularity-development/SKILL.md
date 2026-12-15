---
name: singularity-development
description: "开发、修复和打包 Singularity（剑与火）的 Cocos 项目。涵盖 TapTap 小游戏、微信小游戏及 HTML 预览的适配、玩法档位、版本与发布日志。"
---

# Singularity 开发规范

## 作用域与规范入口

本技能服务于 Singularity / 剑与火。先从当前工作目录或用户指定目录定位包含 `src/cocos/` 的仓库，读取仓库根及工作目录适用的 `AGENTS.md`。下文代码路径均相对仓库根；经用户技能目录链接加载时，也从实际仓库读取项目文件。其他项目不自动继承本项目的玩法和打包规则。

- 当前主工程使用 `src/cocos/`、Cocos Creator 3.8.8 和 TypeScript。TapTap 小游戏是主要发布渠道，优先适配 Android 横屏。微信小游戏独立构建与交付。Maker / UrhoX / Lua 仅用于明确指定的历史工程维护。
- 架构调整先读 `docs/architecture/cocos-feature-modules.md`；保持功能模块、公共状态和平台适配的现有边界。
- 涉及平台能力、入口、存储或浏览器试玩时，读取 `docs/development/platform-adapters.md`，按 TapTap、微信、HTML 的实际入口检查已有适配。
- 打包与发布先读 `docs/development/build-profiles.md` 和 `src/cocos/release/README.md`，再查对应平台的 `src/cocos/release/taptap/README.md` 或 `src/cocos/release/wechat/README.md` 及命令参数。
- UI / HUD / 交互改动读取仓库 `.agents/skills/singularity-ui-design/SKILL.md`，按其中的设计规范执行。
- 新增、调整或评审随机收益时先读[收益掷骰开发规范](../../../docs/development/reward-dice.md)。寻宝等可分档的独立收益必须接入统一 D20，核对双投适用范围、奖池、存档恢复与一次结算。
- 新增、重制或调整地图先读 `docs/maps/map-art-style-v1.md` 的「地图制作流程」。先画区域原画，已有合适原画可沿用，缺失时先补画。以选定原画为视觉参考，按角色尺度绘制可玩地图，再对照原画检查实景、地点图和小地图。整幅原画试走只用于验证布局。
- 章节开放、主线阶段、成长上限和自动任务续接读取仓库 `.agents/skills/singularity-chapter-design/SKILL.md`。
- Boss 阶段、招式节奏、动作或特效改动读取仓库 `.agents/skills/singularity-boss-design/SKILL.md`。

## 实现与验证

- 先检查已有依赖、引擎能力、公共组件与成熟方案，再实现功能。引入方案时确认兼容性、维护情况和许可证；没有合适方案时说明自定义实现的原因。
- 平台能力先核对目标平台的小游戏官方文档、Cocos 官方适配和已有接口定义。优先复用 `PlatformServices.ts`、`GameResources.ts`、`AssetBundles.ts`，集中处理失败与恢复。
- 小游戏入口、核心玩法和存档不得依赖 DOM/BOM、URL 参数或桌面文件系统；浏览器调试分支与小游戏配置隔离。
- 优先完成功能，复用类型检查、已有规则检查、构建和手动验证；除非用户要求或确有必要，不新增测试、脚手架或测试依赖。
- 性能优化保持既有手机帧率，不以新增限帧或降低帧率上限解决发热。
- 新增或调整小游戏贴图时按[小游戏贴图压缩](../../../src/cocos/AGENTS.md#小游戏贴图压缩)应用 ASTC 4×4 默认预设及画质例外。
- 浏览器验证、本地转换、TapTap 平台验证和目标真机验收分别记录；缺少平台证据时列出待验证项。

## Git 提交与推送

- 提交前检查 `git status --short --branch`、工作区差异和暂存区。按任务范围逐项暂存源码、必要资源及其 Cocos `.meta`、相关文档与应纳入版本管理的配置。保留其他工作的改动和暂存状态；已有无关暂存内容时，按路径隔离本次提交。
- 清理本次可确认且可重建的临时产物。构建中间文件、依赖、缓存、原始采样、安装包和自测二维码留在 Git 忽略路径。提交相关验证摘要，排除密钥、登录凭据和上传会话信息。
- 设计过程中的候选稿、废弃稿、临时对照图和录屏放在被 Git 忽略的 `src/.tmp/`。定稿后清理已被替代且无后续依赖的中间产物，保留定稿、用户原始参考、生产所需源文件、许可证及必要的来源和验收记录。移除已跟踪的旧稿前核对运行资源、生成脚本和文档引用，并同步修正链接。
- 提交前检查暂存范围、运行 `git diff --cached --check` 和适用的项目检查。现有 CRLF 文件可用 `git -c core.whitespace=cr-at-eol diff --cached --check` 检查。按现有 `.gitattributes` 处理 Git LFS 资源。提交信息概括实际改动，独立主题可以分别提交。
- 用户要求推送时，使用其指定的远端分支。未指定时推送当前分支已配置的上游。推送前核对目标和远端进度，使用普通 `git push` 并保留 Git hooks。远端出现分歧或拒绝时，先查明原因，保留双方提交历史。
- 推送后核对远端分支是否包含本次提交，交付时注明分支、提交哈希和验证结果。仅要求本地提交时，流程到本地提交完成为止。

## TapTap、微信与 HTML 平台适配

- 平台统一由 `platform/RuntimePlatform.ts` 的 Cocos 构建／运行标志选择。test / release 与资源分包预览独立，不按 `tap`、`wx`、`window` 是否存在或 URL 参数猜平台。
- 共用玩法和状态契约。将 `tap.*`、`wx.*` 及浏览器 DOM/BOM 调用留在各自的平台适配中。优先复用 Cocos 已适配的输入、音频、生命周期和资源加载。
- 浏览器 URL／history 只通过 `HtmlPreview` 用于 HTML；小游戏入口不读取。分包资源图预览使用专用标记，仅改变资源路由，不启用小游戏登录、存储、更新或 release 身份。
- 主存档、偏好、地图迷雾和诊断统一经 `PlatformStorage`／`PlatformServices` 持久化，test 普通旅程和验证旅程的读取、写入、枚举、删除均带隔离前缀。平台能力缺失不得静默换后端、读取正常档位作回退或伪造存档／登录成功。
- 验证覆盖错误平台接口不被访问，以及失败、后台、恢复和监听清理。分别记录 HTML 预览、TapTap 转换、微信开发者工具、各平台真机验证结果，具体范围见 `docs/development/platform-adapters.md`。

## 打包选择

| 用户意图 | 选择 | 玩法规则 |
| --- | --- | --- |
| 只说“打包”“测试包”“给我一个包”，未指定类型 | `test`，默认 | 正常冷却、正常经验、正常每日限额，无开发加速覆盖 |
| 明确要求 release / 正式发布包 | `release` | 正常游戏规则，关闭开发加速与游客绕过，附 release 更新日志 |

“开发中”“方便测试”或旧脚本的默认值不构成 release 指令。一次 release 请求不改变后续未指定打包任务的 `test` 默认值。用户已明确指定 release 时直接执行所需工作，不重复索要确认；打包本身不等于授权上传、提审或公开发布。


`audit` / Web 预览是验证方式，游客是独立登录方式，均不替代 test / release 玩法档位；普通 test 保留正常平台登录，不能自动切游客模式。

## 当前入口与交付

本地网页使用 `npm start` 或 `npm run start:test`，默认[7469 测试入口](http://127.0.0.1:7469/?view=2d&player=3d)。主菜单 → 快速验证可在独立存档中选择进度、设置再战间隔或恢复验证档。浏览器预览不替代平台与真机验收。

`npm run pack:taptap`、`npm run build:tap` 和脚本无参数调用均默认 test。显式档位入口为 `npm run pack:taptap:test`、`npm run pack:taptap:release`，统一 Node 脚本参数为 `--mode test|release`，兼容入口接受 `-Profile test|release`。只有明确要求正式发布包时才选择 release。旧 `-TestPackage` 作为 test 兼容别名保留；游客测试仍单独使用 `pack:taptap:guest`。`--check`（兼容 `-ValidateOnly`）只检查参数与配置，不升版、不导出。

微信使用 `npm run pack:wechat`，默认 test。独立配置在 `src/cocos/release/wechat/project.json`，TapTap 项目与登录配置在 `src/cocos/release/taptap/project.json` 和同目录的 `auth.json`。两端复用 `src/cocos/release/shared/resources.json` 的资源定义。微信开发者工具导入微信交付目录里的 `wechatgame/`，配套远程资源取自 `cdn/remote/`。

档位由只读的 `shared/BuildProfile.ts` 决定。导出、转换核对实际编译标记，打包后恢复编辑器 test 配置。

2026-12-15 用户确认取消 dev 档位。test 和 release 从 1 级开始，禁止通过 HTML 参数自动满级。主菜单、暂停和设置 → 旅途仅在 test 提供快速验证。按等级和主线定位、补给、材料及再战调整只作用于独立验证档，禁止上报平台成就及真实兑换。旧共享档按需复制，旧开发档保留原文。技能靶场仅 test 开放。

本地 `Build-Local.ps1` 与 `Build-TapTap.ps1` 共用项目构建锁，忙碌时在改配置或升版前拒绝第二次导出；不能绕过锁并行导出不同档位。

版本只取根 `package.json.version`。TapTap、微信与各档位共用递增的版本序列，每次实际打包 patch +1，内部重试不重复递增，失败不回退，Web 预览和参数校验不递增。新包固定交付到 `src/out/taptap/<版本号>/` 或 `src/out/wechat/<版本号>/`，ZIP 文件名为 `SwordAndFire_<版本号>.zip`。TapTap 的 `src/out/<版本号>/` 保留兼容访问。档位写入编译配置、说明与清单。

release 打包先确定同平台上次已发布的 release，再基于代码、资源、历史产物与验证记录整理此后的功能、修复、兼容或存档变化及已知问题。已确认从未发布的渠道写“首次发布”，已有发布但基线缺失时记录待核实信息。新日志归档到 `docs/releases/<平台>/<版本>.md`，并以 `RELEASE_NOTES.md` 随包提供。已归档的旧版本日志留在原位置。

完成功能、调整或修复时，在 `src/cocos/release/changes.json` 追加唯一 ID、分类与实际效果说明。新修正使用新 ID。`release-notes.cjs` 汇总上一正式清单尚未包含的条目及源码、资源哈希差异，涵盖工作区修改。Cocos 导出期间输入发生变化则停止。日志、差异与源码清单随 ZIP 提供，包体校验通过后归档日志。正式发布基线分别维护在 `src/cocos/release/taptap/published-release.json` 和 `src/cocos/release/wechat/published-release.json`。实际公开上线并核对该渠道的 ZIP 与内嵌清单后才登记。TapTap 的登记命令为 `npm run release:tap:record -- <本次交付目录>`。

交付说明写明版本、test / release 类型、实际机制覆盖、登录方式、包路径、日志（release 必需）、验证结果和待办。完整上传包、首包与可玩前资源量分开记录。文档约定、实现完成与包体验证通过必须分别说明。

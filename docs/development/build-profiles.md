# 开发与打包规范

目标是从当前工作区生成指定渠道、可核验的候选包。交付以本次构建的 ZIP、报告、校验值和实际验证结果为准。正式包还要交付同渠道的更新日志。[渠道配置与上架说明](../../src/cocos/release/README.md)

[数据调试页](game-data.md)仅嵌入 HTML 测试导出。所有渠道构建先检查源表与生成文件。TapTap 与微信的测试、审核、游客及正式包均不得包含调试页、入口和模拟脚本。

## 两种玩法档位

未指定时用 `test`，普通测试包保留正常登录。仅当本次明确要求 release 或正式发布包时选择 `release`。沿用已有授权，不因选择档位扩大为提交、推送、上传、提审或公开发布。

## 打包入口与实现

从仓库根运行命令。只想检查参数、版本及路径时，在下列打包命令末尾加 `-- --check`，不会导出、分配版本或上传。

| 需求 | 命令 | 验收重点 |
| --- | --- | --- |
| TapTap 普通测试 | `npm run pack:taptap` | 真实小游戏 AppID、正常平台登录。尚待联调的服务据实列出。 |
| TapTap 正式包 | `npm run pack:taptap:release` | 正式预检、平台身份、关闭验证工具及游客绕过、更新日志。 |
| TapTap 游客测试 | `npm run pack:taptap:guest` | 仅明确指定时使用，游戏与清单标明游客，使用本机存档。 |
| 无身份本地审计 | `npm run build:tap:audit` | 只审计本地转换与包体，使用 test 规则。 |
| 分包 Web 预览 | `npm run build:tap:preview` | 仅预览资源路由，不升版。日常试玩用 `npm start` 或 `npm run start:test`，端口 7469。 |
| 微信普通测试 | `npm run pack:wechat` | 核对开发者工具工程 `wechatgame/`、资源目录 `cdn/remote/` 与实际资源服务地址。 |
| 微信正式包 | `npm run pack:wechat -- --mode release` | 已注册 AppID、公网 HTTPS 资源、微信渠道日志和交付清单。 |

[TapTap](../../src/cocos/tools/taptap/build.cjs)与[微信](../../src/cocos/tools/wechat/build.cjs)入口共用[构建流程](../../src/cocos/tools/minigame/build.cjs)、[资源路由](../../src/cocos/release/shared/resources.json)及构建锁。平台身份取各自 `release/<平台>/` 配置。`build:tap`、`pack:taptap:test` 和脚本默认均为 test。`Build-TapTap.ps1` 兼容转发 `-Profile`、`-TestPackage` 和 `-ValidateOnly`。游客选项仅适用于测试包。

## 机制隔离

- 两档新旅程遵循[普通旅程与章节开放规则](../design/standards/campaign.md#通关与开放)。平台、资源预览、登录方式和玩法档位独立。网页参数、缓存或存档不能启用满级、加速或验证工具。
- `test` 普通旅程使用 `singularity.test.normal.`，快速验证使用 `singularity.test.quick.`。进度定位、补给、材料与再战调整只写验证档，验证旅程不上报成就、不兑换真实奖励。无普通档时玩家可选择复制旧共享旅程。保留旧 `singularity.dev.` 原文，不读取、清理或迁移。
- `release` 保留原键，关闭验证档、快速验证和技能靶场，验证节点表为空。自 2026-12-15 起，旧 dev 档位在分配版本前被拒绝。
- [档位工具](../../src/cocos/tools/build-profile.cjs)生成只读 `BuildProfile.ts`。核对导出与转换后的实际编译标记，旧产物或混合档位重新构建。结束后检查编辑器恢复 test 配置。

### 按开放范围筛选贴图

[共享资源配置](../../src/cocos/release/shared/resources.json)中的普通分包用 `excludeFiles` 和 `releaseExcludeFiles` 填写包内路径。使用 UUID 引用的 `selectivePacks` 按 `assets/resources/` 起算，`htmlOnlySources` 只供 Web 预览，`releaseExcludeSources` 从正式档位排除。两者填写完整文件路径。生成工具先展开 `sources` 通配符，再从子包预制体和运行时路由排除指定文件。父包仍须排除全部原始匹配项，避免文件回流。

新增开放区域时，核对当前模型、备用图和跨区共用贴图。例子见[分包回归测试](../../src/cocos/tests/resource-packs.test.ts)。指令厅的遗物图仅用于黑冠城域，同组家具也用于第二章。核对包体变化时使用同一代码版本和玩法档位，按原始 UUID 对照 ZIP 内的资源和压缩字节数。

室内底图按样式分到 `indoor-*`，世界图和地区图分到 `atlas-*`。前两章共用的图保留在正式包，第三章专用分包通过 `excludeFromRelease` 整组排除。两类目录都在 `excludedResourceTrees` 中，避免退回默认资源包。石桥镇的旅店和商铺内饰各自按需加载。新增分组后运行 `python3 src/cocos/tools/taptap/prepare.py --routes-only --platform web-mobile`，同步 UUID 路由和引用预制体。

TapTap 的地图、场景和背景按[贴图策略](../../src/cocos/release/shared/texture-compression.json)中 `taptapScenery.sources` 选择 ASTC 6×6（thorough），路径从 `assets/` 起算。其余贴图包括界面、角色和地形控制图使用 ASTC 4×4。保留原图尺寸、采样和 Web 预设，微信在独立导出目录中恢复原有 4×4。每个小游戏包中每张贴图只保留一种规格。

调整范围后用 `python3 src/cocos/tools/prepare-mobile-textures.py --write` 同步预设和元数据，去掉 `--write` 可核对是否一致。导出检查按源图 UUID 校验每级 mip 的格式和尺寸。TapTap 完整 ZIP 的统计见 `checks/final-textures.json`。验收时对照同位置的地图细线、建筑透明边缘和背景渐变，分别统计 ZIP 占用和基础层块数据量。

TapTap 保留转换器原始 `game.zip`。报告工具核对游戏目录，省略重复的目录记录并用标准 DEFLATE 重新打包。逐文件解压字节一致且整体更小时才采用优化包。版本目录下的 ZIP、SHA-256、分包大小和上传设置均以最终文件为准。`report.json` 中 `converterZipBytes` 和 `losslessBytesSaved` 分别记录原包大小和压缩节省量。按需加载减少单次请求涉及的分包体积，不能计入完整 ZIP 的节省量。

## 版本与产物

- 版本来自根 `package.json.version`，渠道和档位共用三段整数。每次实际分配版本时 patch +1，含游客和审计。内部重试不重复递增，失败不回退。Web 预览与预检不升版。仅主动调整版本基线时用 `npm run version:tap -- minor`、`major` 或指定版本。
- 固定交付至 `src/out/<平台>/<版本号>/SwordAndFire_<版本号>.zip`，英文名取发布配置的 `projectName`，档位单独写入编译配置与清单。平台目录为 `taptap` 或 `wechat`，旧 TapTap 目录仅作兼容链接。交付目录由 Git 忽略。
- 核对本次版本、构建时间、源码提交及工作区快照、身份与登录方式、ZIP CRC、SHA-256、渲染与资源检查。分列完整上传包、首包和可玩前资源量，区分内部预算与平台限制。包内容变化后重新生成报告与校验值。导出期间输入变化时废止该次结果，排除原因后重建。
- 交付时标明档位、渠道、包路径、检查结果和已知问题。本地导出、官方转换、Web、开发者工具及真机分别记录。未验证的入口、登录、触控、前后台、存档或分包路径明确列出。

## release 更新日志

[日志工具](../../src/cocos/tools/release-notes.cjs)从同渠道上次已发布的正式版本对比到当前输入，包含中间测试版本最终保留的变化。以正式清单和实际内容为准，最近一次测试、相邻提交或上次提审号都不能独立确定上线基线。

核对版本、上海日期、发布状态、对比范围、玩家可感知的新增与修复、存档兼容、验证结果及已知问题。合并重复说明，排除未进入本包或已撤销的内容。构建生成 `RELEASE_NOTES.md`、`source-manifest.json` 和 `release-changes.json`。校验通过后随 ZIP 交付，并将同版日志归档到 `docs/releases/<平台>/<版本>.md`。失败的草稿不作为交付记录。

## 更新条目与正式发布基线

- 在 [changes.json](../../src/cocos/release/changes.json) 追加唯一 `id`、`category` 和说明实际效果的 `summary`。已发布条目的修正使用新 ID。工具自动汇总基线以外的条目和源码、资源哈希差异，包含进入构建的工作区变化。缺少语义记录时注明缺口。
- 基线在 `src/cocos/release/<平台>/published-release.json`。确认从未发布才写首次发布。微信渠道历史状态未知时标注待核实。已上线但基线缺失或损坏时先恢复真实清单。
- 仅在实际公开上线且获得登记授权后，检查已发布 ZIP、内嵌清单及旁置文件的一致性，登记对应渠道。TapTap 使用 `npm run release:tap:record -- <交付目录>`，微信使用 `node src/cocos/tools/release-notes.cjs --record-published <交付目录> --platform wechat`。本地出包不推进基线。

## test 快速验证

主菜单、暂停或设置 → 旅途打开同一个面板。进度定位按职业、等级和主线节点创建独立旅程。旅程操作提供复制当前旅程、补给、有限材料、装备美术对照、重试和返回。Boss 再战支持单独或全局间隔、按击败时间重算本轮、清除本轮等待。首胜和奖励规则不变。旧档恢复提供有效备份、旧共享档复制和不兼容验证进度的手动重建。

test 主菜单统一显示「继续游戏」，背景使用上次进入的存档所在地图。存档管理同时列出普通存档、快速验证存档和各自的备份，支持加载、另存备份和删除。普通档保留 3 份备份，验证档保留 1 份。选择列表行只查看详情。加载存档后，主菜单和下一次启动都跟随所选存档。「快速验证」用于选择节点和管理验证进度。重新开始创建普通旅程，保留快速验证存档。

`tools/quick-checkpoints.cjs` 在准备 test 时运行三章路线。它调用现有击败、任务、剧情、选择、宝藏及装备结算，按目标等级重新核算经验和点数，生成四职业的压缩差量。新增章节或变更行动标识后，更新工具中的路线及节点，校验当前任务与实际落点。普通存档不应用验证模板。详见[快速验证设计](../design/test-journey-proposal.md)。

技能靶场仅 test 档可见，在临时练习会话内测试技能、靶阵、资源和伤害，退出恢复原旅程。

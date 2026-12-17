# Cocos 工程约定

主工程的交付目标与专项技能见[项目入口](../../AGENTS.md)。以下路径相对 `src/cocos/`，npm 命令从仓库根运行。

## 功能接入

- 玩法依据见[统一游戏设计规范](../../docs/design/standards/README.md)。章节任务和敌群按[跨章回访](../../docs/design/standards/world.md)区分地图、任务和遭遇归属。玩法决策与验证方法分别维护。
- [功能与章节目录](../../docs/architecture/cocos-feature-modules.md)按领域组织 `assets/scripts/`。章内数据放在 `data/chapters/chapter-XX/`，专属演出放在 `chapters/chapter-XX/`，首领配置、专属演出和对应资源使用同一英文短名，存档使用稳定 ID。跨域会话归 `core/`，组合归 `app/`，公共能力归 `shared/`。
- 遵循[游戏数据与 Web 调试规范](../../docs/development/game-data.md)。所有可调玩法配置集中在 `assets/scripts/data/`。新增数值同时接入现有 `tools/data-lab/` 页面，使用实装规则。JSON 配表由 `tools/game-data/` 的 Node.js 工具生成 TypeScript。命令行、构建和 Web 沙盒共用同一份字段定义和校验逻辑。改表后运行 `npm run data:generate` 和 `npm run data:check`。页面和入口只能嵌入 HTML test，TapTap 和微信所有档位均排除。
- 剧情复用 `cinematics/` 的字幕、镜头、推进和恢复流程，对照[现行字幕规范](../../.agents/skills/singularity-ui-design/references/ui-layout-guidelines.md#剧情字幕与推进)验收跳过、继续与回看。新文案按功能维护语义键和词库，语言偏好走平台存储。
- 状态颜色由 `shared/ui/FeedbackPalette.ts` 定义，`FeedbackView.ts` 的 `tint`、`bar`、`ink` 分别用于文字图标、填充与绘制。透明度用 `color(role, alpha)`，保持共享颜色不变。暴击、未命中等读真实战斗结果，配合文字、数值或图形表达。

## 平台与存档

- 接入平台能力时，按[平台差异表](../../docs/development/platform-adapters.md)、目标平台官方文档与已安装接口核实参数、回调和支持版本。TapTap 依据[小游戏文档](https://developer.taptap.cn/minigameapidoc/quick-start/document-guide/)与 [Cocos 适配](https://developer.taptap.cn/minigameapidoc/dev/engine/Cocos-Laya-Egret/)。
- `RuntimePlatform` 只按 Cocos 构建与运行标志选宿主。平台 API 归 `assets/scripts/platform/<平台>/`，构建归 `tools/<平台>/`，身份及上线基线归 `release/<平台>/`。小游戏显式指定入口和人物模式，DOM、URL、网页缓存与调试参数留在 HTML 适配中。
- 优先复用 Cocos 已适配能力和 `PlatformServices`。旅程、偏好、迷雾等通过 `PlatformStorage` 按档位隔离读写、枚举和删除。验证能力缺失、取消、中断、恢复与监听清理，保留真实失败状态，避免切换后端或误读其他存档。
- 按[正常旅程规则](../../docs/design/standards/campaign.md#通关与开放)和[档位隔离](../../docs/development/build-profiles.md#机制隔离)接入。HTML 参数不能自动满级。快速验证与技能靶场仅 `test` 开放，验证档与普通档分开，验证操作不触发真实兑换或平台成就。
- 资源通过 `GameResources`、`AssetBundles` 和 [共享资源路由](release/shared/resources.json)加载。按[分包规范](https://developer.taptap.cn/minigameapidoc/dev/tutorial/basic/subpackage/)验证按需加载、失败重试和恢复。构建工具生成的版本、档位和身份文件由对应配置更新。

## 小游戏贴图压缩

TapTap、微信运行时贴图只交付单份 **ASTC 4×4**，包括 UI、字体图集、地图、法线、ORM、透明遮罩及模型内嵌图。保留源图、分辨率、UUID 与颜色空间。HTML 使用 Web 预设，宿主启动图遵循平台格式。Creator 3.8.8 的非二次幂贴图需复核 mipmap 采样。

预设与记录分别维护在 [builder.json](settings/v2/packages/builder.json) 和 [texture-compression.json](release/shared/texture-compression.json)。核查实际导出格式、每级 mip 块尺寸、细线、透明边缘、法线与粗糙度。包体变化和基础纹理占用分别计量。

## 验收

按[开发与交付流程](../../.agents/skills/singularity-development/SKILL.md)检查改动。平台相关变更覆盖受影响的入口、登录、触控、前后台、持久化或分包路径。Web 预览、本地转换、开发者工具和真实 AppID 下的目标设备结果分开记录。

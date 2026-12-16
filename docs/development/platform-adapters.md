# TapTap、微信小游戏与 HTML 平台隔离规范

当前主工程为 `src/cocos/`。TapTap 和微信小游戏使用各自的宿主入口，HTML 用于浏览器试玩和验证。

## 平台、档位与资源模式

- **运行平台**由 `platform/RuntimePlatform.ts` 选择。Cocos `MINIGAME` 确认进入小游戏；两个平台的最终入口在加载业务模块前设置 `__SINGULARITY_MINIGAME_TARGET__` 为 `taptap` 或 `wechat`。未配置的小游戏无法通过登录。`!MINIGAME && sys.isBrowser` 对应 HTML。
- **玩法档位**由 `BUILD_PROFILE` 决定。TapTap、微信和 HTML 复用档位规定的玩法规则与存档前缀。
- **资源模式**：`GameResources.usesAssetBundles` 决定资源路径路由。HTML 的 `__SINGULARITY_BUNDLE_PREVIEW__` 仅复现分包资源图，不启用 TapTap 登录、存储、更新或正式发布身份。旧 `__TAP_RELEASE__` 标记已从当前源码与构建注入中移除。

不得用 `tap` / `wx` / `window` 对象是否存在、URL 参数、玩法档位或资源预览标记猜测运行平台。引擎或工具可能注入同名对象；先选择平台，再检查该平台的能力是否存在。

## 微信小游戏

- 冷启动通过 `wx.login` 检查宿主能签发非空临时凭证。前台恢复检查 `wx.checkSession`，失效后重新登录。客户端不存储临时 code。游戏使用 `wx` 本机存储保存旅程和偏好，尚无基于 OpenID 的游戏账号和跨设备云存档。[微信小游戏登录](https://developers.weixin.qq.com/minigame/dev/api/open-api/login/wx.login.html)
- 更新、常亮、内存告警和系统菜单位置使用所选宿主的能力。触控、音频、前后台使用 Cocos 适配。微信不使用 TapTap 广告位、平台成就或广告时长限制。
- 共享美术路径沿用 Cocos Asset Bundle。微信资源从构建配置的服务器读取。引擎及业务脚本随小游戏交付，计算用 WASM 按本地分包路径交给 `WXWebAssembly`。后端不可用时沿用原有 JS 计算。构建命令、导入目录和真机验收见[微信上架说明](../../src/cocos/release/wechat/README.md)。

## 当前差异与适配入口

以下文件路径相对于 `src/cocos/assets/scripts/platform/`。

| 能力 | TapTap 小游戏 | 微信小游戏 | HTML | 适配入口 |
| --- | --- | --- | --- | --- |
| 启动与人物模式 | 宿主标记、发布场景 | 宿主标记、发布场景 | Web 模板和显式试玩参数 | `RuntimePlatform.ts` 选择小游戏宿主并识别 HTML，网页参数见 `html/HtmlPreview.ts` |
| 登录 | `tap.checkSession`、`tap.login`，游客为单独的 test 开关 | 冷启动 `wx.login`，恢复时 `wx.checkSession` | `preview` | `shared/MinigameLogin.ts` 处理临时凭证、重试与失败状态 |
| 旅程、偏好与地图迷雾 | TapTap 同步存储 | 微信同步存储 | 浏览器 `localStorage` | `PlatformStorage.ts` 统一键和档位前缀，沿用已有存档的写入失败保护 |
| 屏幕常亮 | `tap.setKeepScreenOn` | `wx.setKeepScreenOn` | `navigator.wakeLock` | `shared/MinigameScreenAwake.ts` 与 `html/HtmlScreenAwake.ts`，按前后台状态申请和释放 |
| 窗口与系统菜单 | 读取宿主菜单矩形及变化事件 | 读取宿主胶囊菜单矩形 | Cocos 窗口信息 | `ViewportMetrics.ts` 缓存安全区相关尺寸，窗口变化和回前台时刷新 |
| 业务 WASM | 加载分包后按文件路径实例化 | 加载分包后用 `WXWebAssembly` 实例化 | Cocos 下载字节后用 WebAssembly 实例化 | `WasmModule.ts`。失败时由调用方使用 JS 计算 |
| 资源加载与缓存 | 官方转换后的分包 | Cocos 托管分包与远程 Asset Bundle | resources 或分包预览 | 资源层的 `GameResources` 和 `AssetBundles` 共用引用计数、缓存和加载错误处理 |
| 前后台、输入、音频 | Cocos 适配 | Cocos 适配 | 浏览器键鼠、触控和音频解锁 | `PlatformServices.lifecycle` 与 Cocos `Input`、`AudioSource` 负责暂停、重试和恢复 |
| 自动更新 | `tap.getUpdateManager` | `wx.getUpdateManager` | 无小游戏更新服务 | `shared/MinigameUpdates.ts` 处理宿主的下载、就绪和失败回调 |
| 成就与激励视频 | 平台成就上报，release 启用自动／挂机激励视频门禁 | 本机成就、免费自动／挂机 | 本机成就、免费自动／挂机 | `taptap/TapAchievements.ts`、`taptap/TapRewardedVideo.ts` |
| 内存告警 | `tap.onMemoryWarning` | `wx.onMemoryWarning` | 无宿主内存告警 | `PlatformServices.memoryPressure` 成对注册、移除宿主监听 |
| 构建与交付 | 官方转换及 TapTap 包校验 | 原生微信工程与远程资源分别交付 | Web 导出与本地服务 | 共用构建锁和玩法档位，发布规则见 [构建档位](build-profiles.md) |

2026-11-18 新增激励视频广告的平台适配与自动／挂机共用时长。按用户最新要求，仅 TapTap 小游戏的 release 档位启用门禁；HTML（含release）、test 保持免费自动／挂机，不读取或扣减广告余额。TapTap 通过 `PlatformServices.rewardedVideo` 调用官方 API，不模拟观看成功；一次完整观看解锁30分钟，仅实际运行扣减。Dirichlet 账号已可用，但关联游戏列表为空，TapTap 项目线上页显示尚未发布，因此媒体／推广位尚未创建、ID仍为空；release 弹窗明确显示暂未开放，不能播放真实广告。配置、验证范围与限制见[激励视频与自动操作时长](automation-rewarded-ads.md)。

云存档、网络服务、支付及桌面入口能力仍未在本轮新增；后续接入分别核对官方 API 与 HTML 需求，不能用本地存储、浏览器请求或模拟回调宣称已接入。

## 旅程存档与历史备份

冷启动按当前旅程的 `opening.step` 选择首屏。空档直接进入角色外观，首次选择或进入下一步时保存。已有旅程在引导页中断时恢复原步骤，包括已掷出的初始武器结果。玩法介绍可选的 `opening.topic` 记录上次浏览的页签，缺失时默认「主线与支线」。点击「开始冒险」并保存成功后清除页签记录，`step` 变为 `complete`，下次启动显示主菜单。读档异常保留恢复入口。前后台切换不重新选择首屏。

test 复用验证存储下的 `sword-fire.last-verification` 记录上次进入的验证旅程标识。加载主菜单场景前先校验存档，标识匹配的有效验证档直接提供背景地图和「继续游戏」的进度。只有验证档且无历史偏好时也可继续。进入普通旅程清除验证偏好，验证进度仍独立保留。两类存档共用管理界面，操作使用各自的存储和列表校验值，禁止互相覆盖。异常档保留原文，release不访问验证存储。

每个存储命名空间保留 A、B 两个交替写入的旅程槽和 3 份历史备份。主菜单「存档管理」将两个槽中最新的有效进度显示成一个「当前旅程」。日常保存只更新旅程槽。新版存档额外记录保存时间，旧版缺失时间仍能读取。备份显示创建备份的时间。

「另存备份」与重新开始、回档时的自动备份共用三个名额。确认重新开始时，先将同一旅程中校验通过的最新版本按原样备份并读回核对，再写入新旅程。如果两个槽属于不同旅程或有无法校验的原始数据，分别保留原文，各占一个备份名额。加载备份时保护所选备份，满额时淘汰其余备份中最早的一份。重新进入场景沿用普通读档规则，成就继承各旅程的最佳进度。地图探索沿用旅程标识，同一旅程的多个时间点共用探索记录。

确认删除当前旅程会移除两个交替槽，删除备份只移除选中的项。列表里的损坏存档无法加载。执行操作前重新核对存档列表，检测到其他页面更新则取消本次操作。浏览启动菜单和存档列表时不写入旅程数据。

载入时按时间戳和批次序号清理超额备份，当前槽读取异常时暂停自动清理。范围仅限本档位的 `sword-fire.campaign90-v1.backup-<时间戳>-<序号>-a` 和同格式的 `-b` 键。地图探索、偏好、自动时长和其他命名空间不参与轮换。

## TapTap 平台成就

从装备或人物等管理页打开顶部「成就」页签，查看普通、稀有、史诗、传奇四种品级的八项成就。任务结算、狩猎计数、宝箱、关底和寻宝线索作为成就进度依据。本地通过主存档双槽写后校验，开启新旅程时继承解锁与单次旅程最佳进度。

TapTap 在正常 test / release 的平台登录就绪后，从已保存的进度提交解锁。微信、HTML、验证旅程和游客会话只记录本机进度。上报使用普通非分步成就，进度数字由游戏存档维护。匹配 ID 的成功回调停止本会话的重试。失败或缺少回调时退避重试，回前台复查，重启后从本地记录恢复待提交项。平台允许重复提交普通解锁，游戏使用原有提示区显示新解锁。

在同一小游戏 AppID 的开发者中心开启成就服务并创建下列普通非分步成就，ID 与 [成就目录](../../src/cocos/assets/scripts/data/achievements/AchievementCatalog.ts) 一致。后台配置与真实 AppID 真机回调仍待核验。自测需覆盖断网上报、恢复后提交、已解锁后重启、旧基础库，以及前后台恢复后本地状态和平台状态。

| 成就 ID | 条件 |
| --- | --- |
| `FirstJourneyTask` | 完成一项旅程任务 |
| `FirstTreasureChest` | 开启第一个宝箱 |
| `FiveTreasureChests` | 单次旅程开启五个不同宝箱 |
| `FieldHunter` | 单次旅程狩猎 25 只游荡怪 |
| `GreyCaptainDefeated` | 击败第一章关底灰披队长 |
| `BridgeWardenDefeated` | 击败第二章关底守桥铠卫 |
| `TreasureTrailCompleted` | 找齐一条支线寻宝的所有线索并开启对应密匣 |
| `HomewardBlueprintSet` | 单次旅程集齐归乡戒的三张图纸 |

2026-11-25 在 Cocos 3.8.8 的 `concept-2d` test 预览验证了结算首项旅程任务后的解锁提示与重载读档。本地专项检查覆盖宝箱开启与重复交互、狩猎计数、旧档补记、保存失败重试、开启新旅程继承，以及模拟平台回调失败或缺失后的重试。TapTap test 打包预检通过。

## 实现约束

1. 共用玩法、数据和状态契约；平台差异集中放入 `platform/`。已有 Cocos 适配足够时直接复用；确有差异时使用共同契约和各平台实现。不要为目录对称重复实现引擎已经适配的输入、音频或生命周期。
2. TapTap 的宿主 API 由 `taptap/TapPlatform.ts` 读取，微信由 `wechat/WechatPlatform.ts` 读取。使用能力前检查对应宿主是否提供接口。浏览器 DOM、navigator、location、history 和 URL 解析集中于 HTML 适配或 Web 模板，保留平台选择前的安全导入。
3. 所有持久化数据通过 `PlatformStorage` 或转发它的 `PlatformServices`，包括 UI 偏好、地图探索、音频设置与诊断。test 普通旅程和验证旅程的读写、枚举、删除分别隔离。正式旅程读取原有无前缀键。test 只按玩家选择读取并复制旧共享档，保留原文。
4. 能力不可用时，按功能语义返回“不支持”、降级或报错；禁止跨平台静默回退、模拟登录成功或以另一后端写入代替存档成功。可选常亮／偏好失败不阻断游玩；真实存档失败沿用双槽、写后校验与旧档保护。
5. 每项能力负责失败、异步结果、后台中断、前台恢复及监听清理；不因恢复而重复计奖、重复保存或重复注册事件。保留现有 JS 降级和资源生命周期。
6. 新增平台能力先核对当前官方文档、已安装官方插件声明及 Cocos 适配；不套用其他小游戏 API，不自行绕过引擎缓存或把平台分支散落到玩法层。

## 验证与证据

复用现有类型检查和规则检查，按改动检查平台隔离、前后台、存读档、档位命名空间与资源恢复。专项验证可用临时探针：HTML 放置会抛错的 `tap` getter，小游戏放置会抛错的 DOM／URL／浏览器存储 getter，确认错误平台的接口从未读取；这属于边界验证，不是平台验收。

分别记录浏览器、Cocos 导出、TapTap 官方转换、微信开发者工具及各宿主的真机结果。记录权限拒绝、接口缺失和待验证项。浏览器常亮受安全上下文、权限和系统策略限制，需要在目标设备上验证屏幕行为。

历史 TapTap 与 HTML 适配检查保存在 `src/cocos/release/platform-adapters-validation.json`。微信导出与真机验收以对应微信版本的构建报告和设备记录为准。

## 官方依据

- [TapTap Cocos 官方适配与运行环境差异](https://developer.taptap.cn/minigameapidoc/dev/engine/Cocos-Laya-Egret/)
- [TapTap 小游戏成就接入](https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/achievement/)
- [TapTap 小游戏成就管理器](https://developer.taptap.cn/minigameapidoc/dev/api/open-api/achievements/AchievementManager/)
- [TapTap 分包加载](https://developer.taptap.cn/minigameapidoc/dev/tutorial/basic/subpackage/)
- [W3C Screen Wake Lock](https://www.w3.org/TR/screen-wake-lock/)
- 已安装官方插件声明：`src/cocos/extensions/taptap-minigame-tools/tap-minigame.d.ts`（本轮版本 1.2.2）。

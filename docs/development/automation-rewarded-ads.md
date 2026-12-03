# 激励视频与自动操作时长

完整观看一次 TapTap 激励视频，可解锁 **30 分钟自动／挂机共用时长**。按 2026-11-18 确认的范围，仅 TapTap 的 release 档位启用。微信小游戏、HTML 及 TapTap dev／test 免费使用自动／挂机。真实广告位仍待后台关联。

## 当前开关与后台配置

- `platform/taptap/TapPlatform.ts` 按 `BUILD_PROFILE.name` 决定是否启用广告时长。玩法通过 `platform/RuntimePlatform.ts` 读取 `automationAdsEnabled`，用于解锁入口、视频播放和计时。
- 广告位配置位于 `platform/taptap/TapAdConfig.ts`。取得本游戏的真实激励视频广告位后填写 `TAP_AD_CONFIG.adUnitId`，广告对象在玩家选择观看时创建。
- 已进入 Dirichlet 后台并填写《剑与火：破晓之战》的正式 Tap 小游戏媒体表单，行业为游戏-中重度。必填的“选择 TapTap 上架的游戏/应用”列表为空，搜索剑与火仍显示无匹配结果，未提交媒体或创建广告位。TapTap 项目概览同时显示线上页“尚未发布”。账户审核通过不能代替媒体／广告位创建。
- 需要先解决游戏发布状态或媒体关联列表，再创建激励视频推广位并取得真实 ID。不能用游戏 ID、MiniApp ID、其他项目或示例广告位代替。当前 TapTap release 点击后会明确显示“暂未开放”，观看按钮禁用，不模拟成功或赠送时长。取得广告位并完成下方验收后才制作可验证真实广告的 release 交付包。

## 已准备的流程

1. 启用入口后，点击自动或挂机时检查共用余额；有余额直接按既有模式切换、恢复和停止。
2. 无余额时打开公共暗金弹窗，显示30分钟奖励、剩余时长与“观看广告”操作；不会因打开顶部菜单或到时自动播放广告。
3. 玩家主动观看后，通过 `tap.createRewardedVideoAd({adUnitId})`、`load()`、`show()` 接入。只有 `onClose` 中的 `isEnded === true` 才结算时长；`show()` 成功、取消、缺少回调数据、错误和超时都不能奖励。
4. 结算成功并通过存储写后校验后，显示开始自动／挂机按钮。由玩家点击开始，避免广告关闭、后台返回或登录检查期间意外启动。
5. 提前关闭或失败不增加时长；重复点击被串行锁拦截，监听使用同一引用移除，旧请求的迟到回调不能完成新请求。奖励按观看前捕获的领取序号去重。
6. 时长耗尽暂停自动操作并提示，保留模式／任务上下文；再次点击模式才提供续用选择。手动操作和普通目标寻路保留原规则。

## 计时与持久化

- 只对前台、未暂停且实际运行的 `quest`／`idle` 模式扣减。手动接管、菜单、剧情、检定、加载、死亡、横屏限制和后台不计时。等待怪物刷新仍属于挂机运行。
- 使用实际前台帧时间，不用玩法模拟的0.1秒帧长截断值；切换模式共用同一账本，不重新赠送时长。
- `AutomationTimeBank` 经 `PlatformServices` 保存 `sword-fire.automation-time.v1`；沿用公共存储命名空间，实际仅在 TapTap release 使用。账本独立于成长存档，新建旅程不重置已获得的余额，也不改写装备、经验、每日额度或掉落规则。dev／test 不读取、扣减或更改该余额。
- 完成视频后先保存新增时长，保存失败仅重试同一份记录，不要求重看广告，不允许先使用未验证的余额。读取损坏时保留原记录，不静默重置。
- 运行时最多提前保存15秒用量，正常暂停／退出归还未用部分，避免每帧写存储和重启恢复已花时长。进程被直接终止可能损失最多15秒；这属于当前本地持久化方案的限制。
- 这是客户端本地余额，未接入服务端广告奖励校验或账号云端同步，不宣称能防御本地存储篡改。

## 平台边界

- TapTap 的广告适配位于 `platform/taptap/TapRewardedVideo.ts`，由 `TapPlatform` 提供给 `PlatformServices`。空广告位或宿主缺少能力时返回不可用状态。微信和 HTML 使用各自的平台入口。
- 激励视频为原生单例，适配器只维护一个请求与一组监听；加载可超时，后台期间完成的加载不能迟到弹广告。
- 原生视频可能触发游戏进入后台，正在展示时保留真实关闭回调；只有加载阶段的后台中断会取消请求。广告期间暂停游戏输入与音频，返回后不绕过登录和生命周期门禁。
- 销毁场景时清理广告监听、待处理请求和原生实例。没有引入第三方原生 SDK、npm 依赖或 Maker / Lua 广告流程。

## 验证与待验收

首版类型／核心类型检查与现有181项检查通过，临时探针15项通过，记录在 `src/cocos/release/automation-rewarded-ads-validation.json`；该记录对应当时入口关闭的历史版本。最新的平台／档位门禁验证另记在 `src/cocos/release/automation-rewarded-ads-release-only-validation.json`。未新增长期测试用例或依赖；探针回调不是广告真实播放证据。

尚需真实广告位下验证：加载与完整观看、取消／无填充／断网、前后台回调顺序、声音恢复、30分钟跨模式计时、进程重启及存储失败。公共弹窗复用现有组件，新增流程的844×390等真实场景触控、安全区和长文本验收仍待入口开放前执行。本轮不打包、不升版、不上传、不提审。

## 官方依据

- [TapTap 激励视频指引](https://developer.taptap.cn/minigameapidoc/dev/tutorial/open-capabilities/ad/rewarded-video-ad/)
- [激励视频组件 API](https://developer.taptap.cn/minigameapidoc/dev/api/ad/RewardedVideoAd/)
- [创建激励视频](https://developer.taptap.cn/minigameapidoc/dev/api/ad/tap.createRewardedVideoAd/)
- [Dirichlet 小游戏后台接入](https://ssp.dirichlet.cn/docs/mini-program-guide/)

采用项目已有 Cocos／官方平台能力、公共存储和菜单组件；不需要为单个平台 API 引入额外广告库。新增代码仅承担平台异步状态、时长规则与现有流程接入。

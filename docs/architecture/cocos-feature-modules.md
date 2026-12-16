# Cocos 源码、章节与资源归属

主工程使用 Cocos Creator 3.8.8 和 TypeScript，面向 TapTap 与微信小游戏，同时提供 HTML 试玩。

## 目录与职责

```text
src/cocos/assets/
  scripts/
    app/                 启动、主循环、HUD 与系统组合
    core/                跨域状态契约与 GameSession
    platform/            平台选择、服务组合、统一存储
      shared/            小游戏共用的登录、更新、常亮和能力契约
      taptap/            TapTap 宿主入口、激励视频、成就与配置
      wechat/            微信宿主入口与微信 API
      html/              浏览器宿主、试玩参数与屏幕常亮
    shared/              通用资源、输入、界面及国际化
    combat/              命中、弹道、通用演出与渲染
    world/               地理汇总、场景与地图资源生命周期
    journey/             章节导航、任务进度及旧档续接
    cinematics/          过场播放与跨章索引
    equipment/           装备系统，其余系统也直接使用域名
    data/                全部玩法配置的统一入口
      tables/            JSON 源表和生成快照
      combat/            技能、战斗参数与派生查询
      chapters/          跨章 Boss 注册和资源索引
        chapter-01/      地图、路线、任务、剧情
          bosses/grey-captain/  灰披队长招式与阶段
        chapter-02/      守桥铠卫及第二章内容
        chapter-03/      地宫等第三章内容
        chapter-04/      第四章规划内容
    chapters/
      runtime/           专属演出注册
      chapter-01/bosses/grey-captain/runtime/   灰披队长的释放与特效表现
  resources/
    chapters/chapter-01/bosses/grey-captain/
      appearance/      形象、动作清单和图集
      vfx/             专属贴图图集
    chapters/chapter-02/bosses/bridge-warden/
      appearance/
      portrait.png
      vfx/
    shared/vfx/boss-ground/  共用的粒子贴图和材质
```

按[游戏数据与 Web 调试规范](../development/game-data.md)，所有配置从 `scripts/data/<领域>/` 按需引用。功能域内的 `common/`、`runtime/`、`locales/` 分别维护无引擎规则、引擎呈现和文字。章节文件维护各自的地图资料、主线、过场和遭遇。跨章入口继续提供 `AREAS`、`CAMPAIGN_STAGES`、`CAMPAIGN_SCENES` 和 `ENEMY_COMBAT_PROFILES`，并使用原有顺序和 ID。

Boss 图片和装饰性头像通过 `data/chapters/BossAssets.ts` 查询。灰披队长和守桥铠卫有直属演出脚本，其他 Boss 可从所属目录交给共享的波锋、弹道及材质实现。`BossGroundEffects` 按需要的图集分批绘制，专属图集由当前地图在开战前加载，图鉴图标单独走小图包。共享骨骼和共用贴图只有一个资源所有者。

战斗共用 `EnemyCombat` 的阶段、锁向、命中和冷却，使用 `BossEncounterRules` 组装冲锋、区域攻击及多段连招。每位 Boss 在 `data/chapters/chapter-XX/bosses/<name>/` 定义数值和招式。专属演出按需实现 `BossVisuals`，由 `chapters/runtime/BossVisualRegistry.ts` 按 Boss ID 注册。未提供或未接管的演出调用公共特效。

移动既有 Cocos 资产和脚本时保留 `.meta` 和 UUID。拆出的新图集各有自己的 UUID。跨章复战按稳定的 Boss ID、技能 ID、地图 ID 和凭证读取既有存档。

## Boss 目录名

目录采用 Boss 称号或专名对应的小写英文短名。源码、运行资源和章内美术原件使用同一个短名。存档、任务和遭遇索引沿用稳定的 Boss ID。

| 章节 | 游戏内名称 | 目录名 | Boss ID |
| --- | --- | --- | --- |
| 01 | 裂隘统领·灰披队长 | `grey-captain` | `BOSS_R1` |
| 01 | 断镐监工 | `pick-foreman` | `ELITE_01` |
| 02 | 断岳铁卫·守桥铠卫 | `bridge-warden` | `BOSS_R2` |
| 02 | 裂风督猎 | `riftwind-hunter` | `ELITE_02` |
| 02 | 震炉巨像 | `furnace-colossus` | `ELITE_05` |
| 02 | 断誓锁卫 | `oath-sentinel` | `ELITE_06` |
| 02 | 截路督军 | `roadblock-warlord` | `SIDE_C2_BRIDGE` |
| 02 | 夺料机首 | `cargo-reclaimer` | `SIDE_C2_FORGE` |
| 02 | 井链号令卫 | `chainwell-warden` | `SIDE_C2_ORDERS` |
| 02 | 裂岳獠王 | `ridgebreaker` | `BEAST_RIDGEBREAKER` |
| 03 | 焚潮统领·灰烬掠夺者 | `ash-tide-commander` | `BOSS_R3` |
| 03 | 沉船打捞王 | `salvage-king` | `ELITE_03` |
| 03 | 深闸镇守 | `deepgate-keeper` | `ELITE_07` |
| 03 | 覆文守秘者 | `runic-custodian` | `ELITE_08` |
| 04 | 黑冠统帅·阿德里安 | `black-crown-adrian` | `BOSS_R4` |
| 04 | 铁棘典狱长 | `ironthorn-jailer` | `ELITE_04` |

## 共用系统

宠物系统按[当前v3规则](../design/pet-system-v3-acquisition.md)维护12位西方伙伴，等级不受角色或品阶限制，能力统一派生为角色百分比增益。`PetJourneys`负责已有地图上的真实相遇、机关、路径护送与无普通掉落的专属试炼；`PetSystemV3`负责共享研究、培养和来源重放，`PetSkillEffects`负责真实事件触发与冷却。`pets/common/PetAccess.ts`集中管理开放条件：发布开关`PET_POLICY.enabled`与第三章`available`同时满足，且玩家已成功进入真实开放的第三章或后续章节、取得结构化进入凭证后才可使用。第一、二章和第二章通关不解锁；解锁后返回旧章节仍可使用。当前第三章显示敬请期待，现可玩章节继续关闭宠物；世界交互物、入口、操作、收益、属性与技能遵循同一开放规则，构建档位或单独布尔存档不能自行启用。宠物状态并入公共存档，旧格式先校验后迁移并保留投入；Cocos跟随表现按需创建，当前原生简模尚不代表最终美术验收。

目录划分参考 slash-dsh 按职责组织工作区、模块和服务的方式，以及 Chromium 为跨处复用的代码指定公共归属的原则。Cocos 脚本和资源目录采用对应的章节与 Boss 标识。[Chromium 模块组织说明](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/components/README.md)

## 平台能力

平台接口集中在 `platform/`。玩法通过 `PlatformServices` 使用能力，旅程和偏好共用 `PlatformStorage`。根目录的 `RuntimePlatform.ts` 根据 Cocos 环境和小游戏入口标记选择宿主。三端分别从 `taptap/TapPlatform.ts`、`wechat/WechatPlatform.ts` 和 `html/HtmlPlatform.ts` 提供实现。构建档位与 Asset Bundle 资源模式各自独立。[三端平台适配规范](../development/platform-adapters.md)

屏幕常亮共用 `platform/shared/ScreenAwake.ts` 的前台、后台和销毁契约。

- `platform/shared/MinigameScreenAwake.ts` 使用所选小游戏宿主的 `setKeepScreenOn`。TapTap 和微信的宿主入口各自提供对应 API。[TapTap 常亮接口](https://developer.taptap.cn/minigameapidoc/dev/api/device/screen/tap.setKeepScreenOn/) · [微信常亮接口](https://developers.weixin.qq.com/minigame/dev/api/device/screen/wx.setKeepScreenOn.html)
- `platform/html/HtmlScreenAwake.ts` 在页面可见且处于安全上下文时请求常亮，页面隐藏或退出时释放。系统撤销后，在下次前台、可见性变化或用户交互时重试。[浏览器 Screen Wake Lock](https://www.w3.org/TR/screen-wake-lock/)

## 剧情过场

`cinematics/` 集中管理当前全部 21 段过场、54 条对白。章节内容在 `data/chapters/chapter-01/Cinematics.ts`、`data/chapters/chapter-02/Cinematics.ts`；`CampaignScenes.ts` 是显式内容入口。

- `common/CampaignDirector.ts`：触发、排队、已看回执；存档逻辑不依赖字幕与镜头。
- `common/CinematicTypes.ts`：稳定内容契约；文案使用语义键。`focusActor` 指向已有场景人物，仅在该人物实际存在时参与取景。
- `common/CinematicLayout.ts`：设计尺寸、触控区、两行分页和阅读时间。
- `runtime/CampaignPresentation.ts`：播放编排、推进、跳过、暂停、收尾与 HUD 恢复。
- `runtime/CinematicSubtitles.ts`：柔和渐变、说话人、字幕及两个文字按钮。
- `runtime/CinematicCamera.ts`：等距中景、取景与恢复；不会逐句重新拉近。
- `runtime/CinematicCues.ts`：保留原有烽光、炉心、号令等提示，与字幕和镜头分离。

统一对齐确认稿 `source-art/ui/cinematic-dialogue-v4/cinematic-dialogue-proposal-v4.png`。844×390 逻辑参考下，正文 18、行高 27、说话人 14、操作文字 13；正文中心参考为 `(422,323)`，说话人中心 y 为 274。“继续”和几何箭头按字形中线成组布局，取消悬浮皇冠。独立控制触区至少 48×48，相邻区域至少间隔 8。安全区约束优先于图片中的固定边距。

UI 取消实心上下黑条、常驻章名、句数、边框和大按钮。底部为 148 逻辑像素高的柔和黑色渐变；右上“跳过剧情”，右下“继续”。正文不缩字，长句按阅读宽度分页。点击空白不推进剧情。进入 180ms、换句 120ms、退出 160ms；减少动态时直接显隐并停止缓慢取景。

剧情播放暂停正常规则推进并清空输入；失去允许条件或进入后台时隐藏字幕与临时演员，保留当前句与页；结束后恢复镜头位置、旋转、缩放及 HUD。跳过只完成原有已看回执，不直接结算任务或额外奖励。剧情回看读取同一份已翻译内容。

设计稿中的生成场景只作构图参考。实装使用真实游戏场景和人物，不把设计图当成已完成的角色动画、矿区救援或交火镜头。

## 翻译

使用已安装缓存中的 i18next 26.4.0（MIT），仅核心库；全部词库随包携带，不使用浏览器语言探测、网络翻译、远程词库或 URL 参数。共享入口为 `shared/i18n/Localization.ts`。界面通过 `PlatformServices` 保存剧情语言偏好，设置 → 旅途 → 剧情语言可切换简体中文和 English。

`cinematics/locales/zh-CN.ts` 是键集合基准，`en.ts` 使用同一键类型强制覆盖，`index.ts` 只注册 `cinematics` 命名空间。所有 21 段过场的标题、说话人、54 条对白、推进／跳过和剧情回看操作均已接入，共 104 个词条。其他功能的中文内容尚未翻译，因此设置名明确为“剧情语言”；不宣称整个游戏已经支持英文。

新增功能词条放入自身 `locales/`，命名使用稳定语义键，不以中文原句充当键。不要把存档 ID、玩法比较条件、平台错误码、资产路径或关卡 ID 翻译成本地化文案；参数用 `{name}` 插值，避免在 UI 内拼接可翻译句子。

## 维护与验证

第一次功能模块迁移的历史记录见 `script-migration.json`。当前路径和资源归属见本页。启动场景继续引用原 `ChapterGame` UUID。`tools/taptap-config.cjs`、资源分包生成器、玩法数据生成器、资产流水线、既有检查和文档代码链接均指向新目录；生成的版本与登录配置仍由原构建流程管理。

验证复用 `npm run check`、`npm --prefix src/cocos run check:core`、`npm test`、`npm run check:tap`、`npm run build` 和真实 `concept-2d` Web 画面。静态设计、Web 与本地构建不能代替 TapTap 真机验收。运行截图、各过场覆盖、触控、前后台及恢复结果见 `test-results/cinematic-v1/`。

依据：[Cocos 资源工作流与 meta](https://docs.cocos.com/creator/3.8/manual/en/asset/asset-workflow.html)、[Label 公共 API](https://docs.cocos.com/creator/3.8/api/en/class/Label)、[i18next API](https://www.i18next.com/overview/api)。

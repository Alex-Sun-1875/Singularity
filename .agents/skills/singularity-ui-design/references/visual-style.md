# 现行 UI 视觉风格

本文件维护剑与火当前 UI 的视觉来源与复用入口。尺寸适配、触控和生命周期见[布局规范](ui-layout-guidelines.md)，不在这里另存一套规则。表中组件数值与资源版本以链接到的源码为准。

## 来源优先级

1. 用户本轮明确要求和已确认修改，优先于旧稿及旧记录。
2. 当前已确认的游戏外观、原稿提取皮肤和对应逐项对照；核对被修改的具体部位，不能仅凭文件夹版本号判断。
3. 实现该外观的共享组件、skin 与语义 token。运行画面若与确认稿有差异，应记录偏差，不能直接把偏差提升为风格规范。
4. 外部游戏参考只用于任务层级、地图组织、阅读与选择方式，不接管本项目的页头、字体、材质、装饰或关闭样式。
5. 未确认稿标为候选；用户已否定的稿只留历史。生成完成、类型检查和浏览器验收分别记载，不等同于美术或用户确认。

本轮`source-art/ui/adventure-journal-v2/`的顶部和整体风格已被用户否定，不能作为新页面的视觉基线；后续稿仍须对齐下列现行来源，未确认方向不能先写成新的审美规则。

2026-11-17 用户已确认装备与技能条目的选中态采用 [`selection-colors-v1`](../../../../source-art/ui/selection-colors-v1/README.md) 中的**灰蓝**方案：保留原材质和细铜边，叠加灰蓝内衬与克制的内边，不用亮金双框或白色四角。品质、已穿戴与当前查看分别表达；技能图标原色保留。已否定的 `equipment-selection-v1` 象牙白角标及其 `skill-selection-v1` 派生稿只留历史。接入使用 `FeedbackPalette` 的 `selection.*` 角色与 `PREPARATION_SKINS.selection-row/selection-inlay`；页签文字等既有 `state.selected` 语义不随此条改色。设计确认、实际运行及 TapTap 真机验收分别记录。

## 可核查的现行来源

| 来源 | 用于核对什么 | 状态边界 |
| --- | --- | --- |
| [管理页原稿](../../../../source-art/ui/equipment-profession-points-v1/03-profession-preview.png)、[rpg-alignment-v5/README](../../../../source-art/ui/rpg-alignment-v5/README.md)、[局部对照](../../../../source-art/ui/rpg-alignment-v5/marked-regions-comparison.jpg)、[取样记录](../../../../source-art/ui/rpg-alignment-v5/reference-parts.json) | 原稿提取的姓名牌、侧栏、装备框、选中边框、属性／技能条和暖色材质 | 使用其已确认外观与提取依据；个别新绘图标的待确认状态不能被略去。 |
| [rpg-shared-v6/README](../../../../source-art/ui/rpg-shared-v6/README.md)、[运行总览](../../../../source-art/ui/rpg-shared-v6/runtime-overview.jpg)、[实现记录](../../../../source-art/ui/rpg-shared-v6/implementation-result.json) | 将上一版外观归入公共配置和组合组件，保持原有配色与布局 | 这是复用入口，不是另一套新美术。 |
| [header-navigation-v1/design](../../../../source-art/ui/header-navigation-v1/design.json)、[确认记录](../../../../source-art/ui/header-navigation-v1/review.json) | 同一 Header 的细线直向左箭头／细线关闭、标题、分隔线与状态反馈 | 已有用户确认；平台胶囊与真机安全区验收仍单独登记。 |
| [设置原图](../../../../source-art/ui/double-gold-frame-v6/reference-design.png)、[settings-alignment-v11/provenance](../../../../source-art/ui/settings-alignment-v11/provenance.json)、[分隔线来源](../../../../source-art/ui/settings-alignment-v11/rules-provenance.json) | 设置页原稿比例、淡出金线、鹿首透明轮廓及贴形暗衬 | v11保存提取件与溯源，不是另一张新增确认的整页稿；不将鹿首、比例或全部装饰套到其他页面，保留来源文件中的待验收状态。 |
| [工坊原稿](../../../../source-art/ui/forge-alignment-v7/references/approved-forge.png)、[提取资源](../../../../source-art/ui/forge-alignment-v7/runtime-assets.json)、[既有运行对照](../../../../source-art/ui/forge-alignment-v7/review/forge-runtime.jpg) | 三栏构图、房间与武器石台、等级与词条预览、独立费用图块和金色确认板 | 2026-11-17 确认沿用原稿美术，随后取消原稿的通用装备制作。2026-12-01 起，工坊在指定商人的工位内打开。洛恩处理强化、强化石合成与强化传承，珠宝商处理开孔、镶嵌、宝石合成与孔位传承。页头显示现场工坊名称，费用、预览与随机词条读取本次操作的数据。公共 Header、灰蓝选中态与手机触区继续沿用已确认规范。 |

独立背包使用「装备」「补给」「材料」三个页签。2026-12-04 按用户反馈统一人物页和背包的三栏骨架，共用中栏的拉斐尔全身立绘、比例与取景。两页左侧显示角色信息和属性，右侧分别显示战斗概览和装备格。石厅背景延伸到中栏的穿戴槽下方，[拉斐尔透明全身立绘](../../../../source-art/ui/character-panels-bg3-v2/sources/hero-cutout-generated.png)独立等比显示，职业与技能加点沿用同一人物。防具居左、饰品居右，空间不足时两侧可各自滚动，主手与副手固定在脚边并排显示。点装备原地弹出属性卡，点空槽或卡内「同部位装备」进入相应筛选，「装备详情」保留比较与商人操作。人物各页签与背包共用相同的顶栏比例，手机基准高度为 48 逻辑像素。两窗的页签组按整个弹窗水平居中，页名和关闭图标与页签共用顶栏视觉中线；标题起点、页签间距和选中线沿用同一布局。[人物与背包顶栏实景对照](../../../../source-art/ui/standalone-backpack/compact-sheet-headers-48.jpg) [844 × 390 人物页与背包装备属性卡实景](../../../../source-art/ui/standalone-backpack/worn-equipment-property-card.jpg)

## 应保留的视觉语言

- **地点图与小地图。** 区域总览概括地标、方向与地方色彩，普通开图显示所属区域全貌。实景按角色尺度设计道路和材质。行走实景、地点图与小地图共用同一套地形轮廓、道路和建筑足迹。地图页的边框、文字和任务标记沿用公共 UI 样式；底图的材质色与地标位置按实景核对。[地图美术与跨视图设计规范](../../../../docs/maps/map-art-style-v1.md)
- **材质与边框**：暖深棕、近黑内衬及克制的金属高光。管理页沿用原稿空白纹理，普通菜单沿用现有深色实底；圆角双细暗金边保持角与直边色泽连续，不另加厚黑框。已有雕纹按原皮肤与适用部位保留，不从外部参考新加大卷草、花冠或满屏装饰。
- **文字与层级**：沿用`RpgFont.applyRpgFont`的公共衬线字库、暖白正文和暖金强调。标题、导航、列表标题、正文、辅助文字从相应组件的字级字段读取，不临时套一组网页字体或把整页文字缩小来补布局。
- **页头与页签**：页名、标签文字和细分隔线优先复用现有 Header／管理页导航。选中态使用原有细金线、暖金或组件指定的语义强调；不将普通页签改成蓝绿大牌匾、厚金属招牌或带大块发光底色的主视觉。
- **颜色与状态**：状态读取`FeedbackPalette`／`FeedbackView`。现有浅青选中文字、数值与局部徽记可以继续按语义使用，不能把这个 token 扩成整条蓝绿页头或新的主色体系。选中、悬停、按下、禁用不能只靠装饰表达或挪动布局。
- **按钮与图标**：普通明确动作复用既有暗金菜单按钮；管理页使用对应原稿按钮与行卡。可见按钮和触控范围分别计算，不为填满热区放大整张按钮贴图。返回与关闭只使用公共细线图标，不另画弯曲回转箭头、圆形关闭徽章或第二套常驻底板。

## 组件、skin 与 token 映射

以下路径均位于`src/cocos/assets/scripts/shared/ui/`；设计稿先核对这些入口，运行实现也从同一入口取值。

| 部位 | 共享入口 | 应读取的配置／皮肤 |
| --- | --- | --- |
| 管理页整体与分栏 | [RpgPanel](../../../../src/cocos/assets/scripts/shared/ui/RpgPanel.ts)、[PreparationTheme](../../../../src/cocos/assets/scripts/shared/ui/PreparationTheme.ts) | `PREPARATION_DESIGN.shell/header/layouts`；`PREPARATION_SKINS.header/surface/logo/rule/active`。当前 Header 高度取`UI_PANEL_HEADER.height`，旧`header.visibleHeightLogical`仅是原稿测量，不能当作当前 Header 高度。 |
| 管理页字级与行距 | [PreparationTheme](../../../../src/cocos/assets/scripts/shared/ui/PreparationTheme.ts)、[RpgFont](../../../../src/cocos/assets/scripts/shared/ui/RpgFont.ts) | `typography.navigation/body/rowTitle/small/lineHeight`等角色字段；`ui/quiet-bronze/rpg-serif-v2`公共字体。`minimumLogical`是下限，不是所有正文的目标字号。 |
| 姓名牌、侧栏、行卡和点数盒 | [PreparationControls](../../../../src/cocos/assets/scripts/shared/ui/PreparationControls.ts)、[PreparationSkin](../../../../src/cocos/assets/scripts/shared/ui/PreparationSkin.ts) | `identity`、`side-tab`、`side-tab-selected`、`attribute-row`、`skill-row`、`skill-selected`、`point-counter`等原稿皮肤；不重画近似版本。 |
| 共用金属框与内衬 | [DoubleGoldFrame](../../../../src/cocos/assets/scripts/shared/ui/DoubleGoldFrame.ts)、[UiSkin](../../../../src/cocos/assets/scripts/shared/ui/UiSkin.ts)、[UiChrome](../../../../src/cocos/assets/scripts/shared/ui/UiChrome.ts) | `UI_FRAME_LAYOUT`、`UI_FRAME_GOLD`；`double-gold-frame-v6`、管理页`double-gold-frame-rpg-v4`及对应内衬／切片。不能拉粗边框或把特定页面鹿首作为通用页头。 |
| 普通内容框、设置与开关 | [GoldPanelShell](../../../../src/cocos/assets/scripts/shared/ui/GoldPanelShell.ts)、[GoldPanelToggle](../../../../src/cocos/assets/scripts/shared/ui/GoldPanelToggle.ts) | `UI_GOLD_PANEL_RULES`、设置专属`UI_SETTINGS_REFERENCE`；`settings-title-rule-v11`、`settings-row-rule-v11`、`settings-footer-rule-v11`。 |
| 列表与按钮交互反馈 | [ButtonSurface](../../../../src/cocos/assets/scripts/shared/ui/ButtonSurface.ts)、[ButtonFeedback](../../../../src/cocos/assets/scripts/shared/ui/ButtonFeedback.ts) | 普通行沿实际标题／说明高度设置可见底板；有原稿皮肤的控件使用内衬叠色，边框、品质、灰蓝选中态及文字独立保留。状态机处理悬停、按下、拖出回入、滚动取消、禁用、隐藏与后台清理，原生Button继续管理点击和触区。 |
| 返回／关闭 | [GoldPanelHeader](../../../../src/cocos/assets/scripts/shared/ui/GoldPanelHeader.ts)、[UiChrome](../../../../src/cocos/assets/scripts/shared/ui/UiChrome.ts) | `UI_PANEL_HEADER`的高度、图标、线宽与反馈面。根据完整触区与真实安全区／胶囊关系选择左返回或右关闭，只留一个入口；切换样式不改变原路由。 |
| 菜单动作 | [GoldMenuButton](../../../../src/cocos/assets/scripts/shared/ui/GoldMenuButton.ts)、[GoldMenuActions](../../../../src/cocos/assets/scripts/shared/ui/GoldMenuActions.ts) | `UI_MENU_BUTTON`；`start-menu-primary-v8`／`start-menu-secondary-v8`。管理页则从`PREPARATION_SKINS.button-dark/button-gold`等对应原稿部位取材，不混成另一套按钮。 |
| 文字、强调与业务状态色 | [UiTheme](../../../../src/cocos/assets/scripts/shared/ui/UiTheme.ts)、[FeedbackPalette](../../../../src/cocos/assets/scripts/shared/ui/FeedbackPalette.ts)、[FeedbackView](../../../../src/cocos/assets/scripts/shared/ui/FeedbackView.ts) | `UI_COLORS`、`PREPARATION_DESIGN.colorRoles`与`text.*`／`state.*`等语义角色；不在页面另存RGB。 |
| 战斗技能图标 | `CombatSkillIcons`、[HudSkillAtlas](../../../../src/cocos/assets/scripts/shared/ui/HudSkillAtlas.ts)、[UiSkin](../../../../src/cocos/assets/scripts/shared/ui/UiSkin.ts) | 技能书读取单张图，HUD 常用技能读取 `hud-circular/atlases/` 合并图集。更换图标须用现有 `src/cocos/tools/build-hud-render-assets.py` 同步圆形 alpha 和图集后构建，并核对实际按钮；单图预览不能代替 HUD 验收。 |

## 本轮地图／任务设计稿补充

用户已批准[冒险日志v6](../../../../source-art/ui/adventure-journal-v6/design-spec.json)开始运行接入；设计文件原有`pending`记录是批准前的静态阶段状态，不等于运行或手机触控验收已通过。

- 整体紧凑通过减少可见皮肤、重复边框、说明与空白实现，沿用既有字级且任何文字不低于11逻辑像素；除下一条明确的右栏例外，不能借此缩小其他控件触区。
- **28逻辑像素仅适用于地图右栏传送点列表行**，选中皮肤高22；列表独立滚动，传送动作固定右栏底部并保留48触区及列表间8像素净空。逐行命中不得叠加重合的隐形48触区，也不能宣称已满足48触控标准；接入后单独验证点选相邻行和滑动精度。任务树仍为连续48行，Header、页签、地图工具与主要动作仍保留48触区，独立按钮间距规则不变。
- 本次地图与任务接入明确使用左侧返回，覆盖这两个页面的Header自动选侧，不将全部页面一律左返写成全局规则；其他页面继续按原安全区／胶囊规则处理。
- 返回复用公共20逻辑像素细线直箭头与48逻辑像素触区，不新增常驻底板；设计批准、Cocos运行接入、浏览器触控和TapTap真机验收分别记录。

## 使用时的最小核对

先选一个最接近本次页面的已确认部位，对照其字体、标题／页签、材质、按钮和边框；从上表复用对应字段。新稿中仍需决定的布局或插画标候选，不把外部参考的整体装饰复制进来。接入后在实际游戏核对同一部位；来源、设计稿、生成结果、运行接入和用户确认分别记录。

2026-11-17 商店物品栏按用户红框参考独立实现：由 `trading/runtime/TradeWindow.ts` 与 `ShopInventoryPanel.ts` 负责商人页头、顶部分类／排序、连续物品格及空槽、详情和购买动作。商品页不使用任务列表承载，也不带人物／装备等六个管理页导航；商人服务目录仍负责找人导航。复用公共字体、暗金边框、关闭、按钮反馈和滚动原语，外部参考仅取物品栏结构。

2026-11-17 用户否定独立商店物品栏首版的审美。该版及同轮五色同形宝石试验只保留历史，不能因其类型／触控检查通过作为视觉基线。后续五种轮廓与轻量商店修订的原图、提示词及运行记录位于 `source-art/ui/merchant-inventory-polish-v2/`；原始生成、Codex画面检查和用户确认分开记录。

2026-11-17 用户进一步否定不规则尖角／三角晶体，要求钻石、红宝石、绿宝石等常规珠宝，或考虑斗战神经文方向。本轮按当前西方奇幻风格先采用规则珠宝：白钻圆切、红宝石椭圆、祖母绿方切、蓝宝石圆切、紫水晶枕形；名词与效果分开显示。尖角版保留历史，不能再作为美术基线。新稿生成、Codex运行检查与用户确认仍分开记录，见 `source-art/ui/gem-classic-v3/`。

2026-11-17 用户最终明确选择：统一使用钻石，不同颜色即可。本指令覆盖此前不规则轮廓与红宝石／祖母绿混合珠宝方案；五种属性使用同一规则钻石切工，以红、绿、蓝、白、紫区分，名称与效果独立。切工原图为已有云端生成白钻，本地仅做确定性改色；记录见 `source-art/ui/diamond-colors-v4/`。

2026-11-17 用户新参考指定宝石表现：圆润凸面、薄金属包边、内部晶体折射与局部高光。保持五色分类与统一轮廓，包边本色固定，只改变内部宝石颜色；本轮覆盖此前高密度裸钻切面表现。原图、用户参考、生成提示词、遮罩及实装记录见 `source-art/ui/gem-orbs-v5/`；样张、运行检查和用户确认分别记录。

2026-11-17 用户要求移除白色并加入金色：当前宝石配色为红、绿、蓝、金、紫，继续共用圆润晶体轮廓和固定金属包边；金色替换原白色的暴击率宝石，其他风格和玩法保持。

2026-11-17 用户纠正宝石命名：使用“一级宝石”至“五级宝石”，颜色表示等级，属性另列。结合此前去白色要求，当前按绿／蓝／紫／金／红映射一至五级；同一级五种属性共色。此条覆盖此前按属性命名红钻石等的表现。斗战神历史真言资料仅核实了二阶绿名、三阶蓝名，不将项目适配顺序宣称为原作完整规则；研究和运行记录见 `source-art/ui/gem-levels-v6/`。

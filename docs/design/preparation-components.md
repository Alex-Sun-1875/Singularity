# 管理界面公共设计与组件

人物、装备、职业、属性／技能加点、技能配置和锻造共同使用本套设计。当前外观以[已校正运行稿](../../source-art/ui/rpg-alignment-v5/README.md)为基准；这次整理提取公共配置和组合组件。

## 修改入口

| 内容 | 公共入口 | 页面职责 |
| --- | --- | --- |
| 画布、安全区留白、浮层大小、页头、底栏、字号、间距、控件尺寸和主要分栏 | `shared/ui/PreparationTheme.ts` 的 `PREPARATION_DESIGN` | 提供真实内容，计算滚动范围及页面特有位置 |
| 皮肤名称、素材版本、九宫格切片 | 同文件的 `PREPARATION_SKINS`、`PREPARATION_SKIN_INSETS` | 按语义名称引用，不再拼接素材版本 |
| 暖白正文、金色强调、选中和禁用颜色 | `PREPARATION_DESIGN.colorRoles` 绑定 `FeedbackPalette.ts`；通用底色继续由 `UiTheme.ts` 管理 | 只选择状态，不在页面复制 RGB |
| 圆角浮层、遮罩、导航、底部动作、滚动区及文字基线 | `RpgPanel`；金属外框复用 `DoubleGoldFrame` | 选择当前标签，提供正文与动作 |
| 姓名牌、页签、职业卡片、属性行、技能行、点数盒、列表底板 | `PreparationControls` | 提供文字、数值、可用状态、回调 |
| 材质、分隔线、徽记、金色标签、加减控件、双色职业标注 | `PreparationSkin` | 使用语义皮肤，不另做近似图形 |
| 装备槽位边框与裁切 | `equipmentIconFrame(..., {appearance:'preparation'})` | 提供装备图像和选中状态；`quality` 外观继续服务已有品质展示 |

`UiTheme.ts` 也导出 `PREPARATION_DESIGN` 与 `PREPARATION_SKINS`，便于从通用主题入口访问。沿用现有公共颜色定义，不在页面新建一套色值；材质亮度由公共素材目录引用已校正纹理。

## 组件接入

人物、背包和职业页共用 844 × 390 设计稿。可见尺寸乘以 `RpgPanel.scale`（面板宽度除以 844），文字仍遵守公共最小字号。`sheetDetail` 定义详情标题、正文、行内图标和技能图标的尺寸。人物页「当前构筑」与职业页预览中的同一技能均以 44 × 44 个设计单位绘制。手机穿戴区的四格防具、三格饰品和脚边主副手同时展示。每格至少留 48 × 48 逻辑像素的点按区，相邻点按区间隔至少 8 逻辑像素。矮屏可将人物台座向底栏中央延伸，底栏文字和按钮分别留在两侧。

```ts
import {PreparationControls as Controls} from '../../../shared/ui/PreparationControls';
import {PREPARATION_DESIGN as Design} from '../../../shared/ui/PreparationTheme';

Controls.identity(ui, {
  value: heroName,
  x: 102, y: ui.contentBottom - 32,
  width: 174,
});

Controls.tab(ui, {
  x: 93, y: 67, width: 160,
  label: title,
  action: 'example:attributes',
  selected: true,
  run: openAttributes,
});

// 技能配置、加点、锻造和服务列表共用同一组选中底板。
Controls.rowBackground(ui, rowNode, rowWidth, rowHeight, selected);

// 属性行不读取或修改 GameSession，业务层决定是否允许加减。
Controls.attributeRow(ui, {
  y: rowY, height: rowHeight,
  label: attributeName, icon: 'attribute-strength',
  before, after,
  decrease: {action: 'example:decrease', enabled: canDecrease, run: decrease},
  increase: {action: 'example:increase', enabled: canIncrease, run: increase},
});
```

`professionCard`、`skillRow` 和 `pointCounter` 同样只接受展示数据与 `PreparationAction`。新页面复用组件，不复制对应的底板、文字与按钮组合；场景、成长规则、装备适配、存档和确认流程仍由功能模块负责。

## 单位与状态

- `PREPARATION_DESIGN.canvas` 使用844×390原稿坐标；九宫格切片是1844像素源图中的尺寸。公共组件在渲染时换算到 Cocos 坐标。
- `Logical` 后缀表示实际屏幕逻辑像素。手机热区48、间隔8；不能为了缩小可见皮肤一起缩小热区。
- `identity`、`tab`、`professionCard`、`attributeRow`、`pointCounter` 的位置是面板原稿坐标。`skillRow` 的位置是列表父容器内的原稿单位，y沿用Cocos局部坐标方向。
- 低层 `PreparationSkin.art`、`caption`、`badge` 以及 `Controls.icon` 保留已有Cocos位置参数，宽、高和字号按原稿单位传入；新页面优先使用高层组合组件。
- 当前值、草稿值、是否可用与动作均来自页面。公共组件不推断职业、不修改点数，也不写入存档。
- 组合组件继续创建原生Node、Button、Label、Sprite与既有裁切节点，随所属`RpgPanel`统一销毁；没有新增运行依赖。
- 公共Header下的正文边界统一读取`RpgPanel.contentTop/contentBottom`；`column`背景不向上补到旧原稿顶线。宽桌面保留原稿字级与控件尺寸，原稿正文坐标通过`referenceY`映射到当前正文范围，避免64逻辑像素Header被分栏、人物图或首排内容覆盖。底部动作继续由`RpgPanel.footer`固定布局。

2026-11-17正文边界修复通过类型检查与正常test的`concept-2d`构建；1920×1080桌面连续切换六个管理页签，844×390与932×430／3倍密度检查加点、技能和培养，均未发现正文覆盖Header。实际触摸滚动后Header保持固定，关闭后无残留模态节点；截图与测量见`test-results/rpg-header-content-boundary-v1/review.json`。使用隔离浏览器会话并禁用保存回调，TapTap真机与真实安全区仍待单独验收。

2026-11-25 成就加入人物、装备等管理页的共用页签。顶部优先放下全组页签，遇到受限安全区可横滑，继续保留手机触区与间距。

同日 `concept-2d` test 预览通过 844×390／3 倍密度的装备与成就互切、触摸滚动、点选、完成实际任务后显示解锁、关闭后重新打开装备。667×375 模拟受限安全区通过页签横滑，七个触区实测宽 48 逻辑像素，间隔 8 逻辑像素。TapTap 真机安全区待单独验收。

按用户反馈，管理页收紧左栏留白及分隔线间距，字标和页签沿用原尺寸及字号。页签组和金币图标之间预留 18 逻辑像素，手机页签触区和间距继续沿用公共规则。

管理页顶栏再次微调后，844×390 试玩实测字标左移 4 逻辑像素，金币和余额右移 6 逻辑像素。关闭触区宽 48 逻辑像素，余额文字区与触区间隔 2 逻辑像素。667×375 模拟受限安全区通过页签横滑和关闭验证。

按用户确认稿，成就页采用卡片网格。普通、稀有、史诗、传奇继续使用暖灰、浅蓝、紫色、橙色和品级文字。名称、条件和进度集中在同一张卡上，一次性成就显示解锁状态，累计成就显示进度条和数值。底部按全部或品级筛选，同步统计当前所选范围的解锁总数。窄屏自动减少列数，卡片可独立滚动，横屏触控目标遵循公共尺寸。

日常 test 预览在 844×390 中文下核对了四列两行、五种筛选、卡内进度、筛选统计与装备互切。667×375 英文模拟受限安全区覆盖了两列滚动、横划品级筛选及关闭复位。两组浏览器均使用隔离存档演示进度，TapTap 真机待单独验收。

点选成就卡片后，右侧显示该成就的名称、品级和达成方法。进度继续显示在卡片里。点选同一张卡片或点击「收起」可恢复网格及原滚动位置。安全区过窄时，详情占用正文区域，仍可收起返回卡片。品级筛选移除当前所选成就时自动收起详情。

日常 test 预览以隔离存档在 844×390 中文横屏检查卡片点选、进度、收起和品级筛选，在 667×375 英文模拟安全区检查双栏详情、说明滚动和极窄时替换正文。运行截图见 `test-results/achievement-detail-live-844@3x.png`，TapTap 真机待验收。

成就双栏视图为列表滚动条预留 22 逻辑像素的栏间留白，滚动条居中。日常 test 预览在 844×390 和 667×375 模拟安全区实测滚动条与卡片、详情两侧各有约 10 逻辑像素净空。修复截图见 `test-results/achievement-divider-live-844@3x.png`。

## 人物与属性加点的数值列表

「战斗概览」与「本次变化」共用 `PreparationControls.statList`。名称、当前值、预览值与箭头共用 `PREPARATION_DESIGN.statList.font` 字级，在 844 单位画稿中为 14。名称左对齐，数值末尾右对齐。预览值有变化才显示箭头和新值。长数值对换到下一行，超出栏高时在栏内滚动。列表初始显示完整行，标题、当前构筑或成长说明保持可见。

火、雷、奥三项减伤的显示值相同时只列一个百分比。数值有差异时分别列出三项。紧凑布局的加减控件保留 48 个逻辑像素的点按区和至少 8 个逻辑像素的间隔，可见按钮收在属性卡内侧。

844 × 390 横屏 Web 预览的[人物页](../../source-art/ui/mobile-stat-typography/character-844.jpg)、[加点页](../../source-art/ui/mobile-stat-typography/allocation-844.jpg)与[右栏调整前后对比](../../source-art/ui/mobile-stat-typography/right-column-comparison.jpg)使用同一角色和装备。加点图中预览了四点力量。

### 手机属性加点左栏

属性加点左栏沿用 PC 原稿的纵向顺序。先放两枚同宽页签，再放上分隔线、居中的剑与月桂徽记、独立姓名等级牌、当前职业、下分隔线，底部固定两行点数框。手机把两个页签的可见边缘靠近，相邻边缘与点按区均留 8 逻辑像素，两枚页签的点按区至少 48 × 48 逻辑像素。剑徽居中，常规横屏的宽度约为页签宽度的 35%，矮屏先保证全部信息可见。[页签间距与剑徽实景对照](../../source-art/ui/mobile-stat-typography/allocation-crest-spacing.jpg)。较矮的横屏可占用底栏左侧空白，状态提示随之右移。[手机横屏左栏实景](../../source-art/ui/mobile-stat-typography/allocation-sidebar-stacked.jpg)。

## 穿戴图标与装备浮卡

人物和背包的主副手槽围绕人物中线对称，图案与点按框使用相同的中心。长柄武器按各件装备自己的原画斜放，盾牌保持正向。界面裁切和旋转只作用于槽位和浮卡，地面掉落、角色持握与强化展示仍使用原图。

点击已穿戴装备或背包物品时，在所点槽位旁显示装备浮卡。优先保留槽位可见，临近面板边缘时换侧或向内移动。卡头显示名称、品质、部位、穿戴状态和装备图，正文展示真实属性与效果，长内容在卡内滚动。点击卡外仅收起浮卡，保持原页、筛选及滚动位置，底层按钮须等下一次点击才执行。卡头左侧依次显示品质色名称、品质与装备类型及等级、穿戴状态，右上角展示完整装备原画。古金双线边框和带菱饰的细金线沿用人物页样式。背包格和详情页使用同一件物品的图。品质、材质和无光环的呈现要求见[装备品质与工艺](../../.agents/skills/singularity-ui-design/references/visual-style.md#装备品质与工艺)。底部左键是深色「装备详情」，右键是金色「卸下」或适用的穿戴操作。卡内没有关闭按钮。详情页可比较候选装备、查看强化与宝石、前往商人。卸下可替换的主手会换回已持有的职业初始武器，物品留在背包。无法卸下时禁用按钮并显示原因。空槽继续打开同部位筛选。[主副手调整对比](../../source-art/ui/equipment-hover-card/hand-slots-comparison.jpg)、[844 × 390 武器浮卡](../../source-art/ui/equipment-hover-card/restored-weapon-card-844.jpg)及[780 × 360 武器浮卡](../../source-art/ui/equipment-hover-card/restored-weapon-card-780.jpg)。

## 后续调整

1. 改颜色：修改公共颜色表对应语义；改适用范围则改`colorRoles`。
2. 改控件尺寸／间距：修改`PREPARATION_DESIGN`中对应组件或布局配置。
3. 换材质：在`PREPARATION_SKINS`登记版本与切片，通过`PreparationSkin`引用。
4. 增加组合控件：放在`PreparationControls`，参数提供数据和回调，避免引入功能模块规则。
5. 复用现有手机、桌面与安全区检查；整理公共代码时，对比已有运行截图，确认外观没有意外变化。

本轮构建和运行结果记录在`source-art/ui/rpg-shared-v6/`。Web预览不代替TapTap平台与真机验收。

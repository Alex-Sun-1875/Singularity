# 暗金菜单公共组件

按钮皮肤取自已确认的[居中菜单稿](../../source-art/ui/start-menu-v8/centered-menu-proposal-v8.png)，继续复用现有 Cocos Sprite、Button 与衬线字体，不新增依赖或图片。

| 组件 | 职责 | 接入位置 |
| --- | --- | --- |
| `GoldMenuButton` | 切角皮肤、居中文字、主次样式、按下与禁用状态、点击回调 | 纵向操作组、普通列表底部按钮 |
| `GoldMenuActions` | 按数据排列等宽按钮，支持不同行高、间距和异步就绪状态 | 主菜单、新建确认、帮助与各类提示／恢复弹窗 |
| `DoubleGoldFrame` | 双层面板边框、内衬、阴影与可选鹿首 | 普通菜单和设置面板 |
| `GoldPanelShell` | 公共标题栏、关闭、页签、淡出分割线、简短底部动作 | 设置与 `MenuPanel` 各类内容面板 |
| `GoldPanelToggle` | 金属开关与实时状态文字，不重复注册点击区 | 设置及后续需要同类开关的面板 |

组件只管理显示和输入。游戏操作、返回目标、存档、登录和前后台恢复仍由页面负责。设置标签、关闭符号、开关行继续用对应的控件语义，不能注册成重复的操作按钮。

完整外壳与局部复用范围、预设选择及接入示例见[暗金面板公共组件](gold-panel-components.md)。

## 使用操作组

在已有 UI 节点上添加组件，传入文案和动作标识；节点坐标代表整组中心。`height` 是单项触控高度，`unit` 是每个逻辑屏幕像素对应的 Cocos 设计单位。手机传入至少 `48 * unit` 的触控高度、`8 * unit` 的间距和足够的按钮宽度。

```ts
const unit = sys.isMobile ? hud.touchTargetSize / 48 : 1;
const node = hud.node('MenuActions', parent, x, y, 220 * unit, 0);
node.addComponent(GoldMenuActions).configure([
  { label: '继续旅途', action: 'begin', primary: true },
  { label: '设置', action: 'settings' },
], {
  width: 220 * unit,
  height: 48 * unit,
  gap: 8 * unit,
  unit,
}, action => hud.actions.click(action));
```

`primary` 选择深青色，普通项使用深棕色；`disabled` 同时禁用点击并改变文字和皮肤状态。长文案可传 `wrap: true` 和实际测量的单项 `height`，由页面保留足够高度。短按钮的可见条带与触控区分开，不为压缩外观而缩小触控区。

单独使用按钮时调用 `GoldMenuButton.configure(options, callback)`；可用 `setLabel` 和 `setInteractable` 更新内容或状态。重复配置会更新原控件，不叠加点击监听。操作组重复配置只重建自己创建的按钮，不删除调用方添加的装饰或页面节点。

`GoldMenuActionsLayout.visualGap` 可单独收紧可见条带间距。组件将皮肤和文字的偏移限制在原触控区内，按钮中心、触控高度和触控区间距保持不变。主菜单用 `gap` 调整整行间距，让图案、文字和触控区一起移动。

`loaded` / `ready` 表示皮肤加载状态，可用于截图验收。页面清理继续通过 `Hud.clearModal()` 销毁节点，不保留隐藏触控区。

## 手机主菜单

[JourneyStartScreen](../../src/cocos/assets/scripts/journey/runtime/JourneyStartScreen.ts) 按原稿比例排布「剑与火」与主按钮。在主按钮列正下方居中预留一行版本号，游客测试说明与版本号同行。中间一列根据安全区可用高度和行数分配间距。极矮窗口依次收起装饰线和副标题，空间仍不足时只滚动中间的按钮列表。

测试包的「快速验证」和「技能靶场」固定在安全区右侧，按这个顺序从上到下排列，与中间最后两行对齐。改变屏幕尺寸时保持分列。release 关闭两个入口，中间按钮和版本号的位置不变。

2026-12-16 在 `concept-2d` 的 test 预览中核对了[石桥镇的横屏画面](../../source-art/ui/start-menu-v8/mobile-menu-844.png)。844×390 逻辑视口模拟左右各 47、底部 21 的安全边距，标题宽约 124，主按钮宽约 198，触控高度 48，触区净距约 8.8。版本号和「设置」按钮共用横坐标 422。以上尺寸均为逻辑像素。宿主测试提示、胶囊和真实手势区仍待 TapTap 真机核对。

## 样式维护

`UI_MENU_BUTTON` 集中维护公共皮肤、源图尺寸和可见高度，`UI_START_MENU` 维护主菜单的位置比例。颜色与文本反馈复用 `UiTheme`、`FeedbackView`，页面不复制按钮绘制代码，也不重新生成近似皮肤。

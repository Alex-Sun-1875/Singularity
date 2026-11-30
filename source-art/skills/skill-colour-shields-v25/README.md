# 蛋形护盾 v25 · 技能配色

[四系护盾和实际技能对照](shield-skill-colour-comparison.jpg) · [火盾、雷盾在浅石地上的大图](shield-on-pale-stone.jpg)

沿用 v20 的椭圆投影轮廓和 v21 的脚底包覆思路。去掉四系原有的罩面纹样。正面薄膜的设计不透明度约为 1%，职业色在两侧与脚边的窄反光中呈现。材质着色使用技能的同系色阶，在这张维持状态的设计稿中压低高光。

| 职业 | 技能参考 | 护盾色阶 |
| --- | --- | --- |
| 战士 | [战士月牙斩击实录](../warrior-crescent-ground-clearance-v43/floor-clearance-comparison.jpg)及运行银色刃光 | `#A0ADB5` / `#CAD4DB` / `#E5F2EE` |
| 弓系 | [青绿箭矢实录与配色](../archer-teal-v6/README.md) | `#89C9AC` / `#A9D7AD` / `#F1EFDF` |
| 火系 | [琥珀金焰色阶](../fire-family-amber-v40/palette.json)和[陨星实录](../fire-family-amber-v40/native-C-kit.png) | `#F98A0B` / `#FFC544` / `#FFF7A1` |
| 雷系 | [连锁雷弧实录](../thunder-natural-arcs-v13/media/repeated-casts.jpg)和 `THUNDER_COLORS` | `#4D6DFF` / `#AABAFD` / `#E8EDFF` |

护盾样图使用 Pillow 和 NumPy 投影、着色与排版。四系战斗底图来自 `src/.tmp/unified-shields-v21-feet/final/` 各职业的 `000.jpg`。右侧实拍只裁切与缩放，弓系局部源为 `src/.tmp/archer-teal-v6/probe/integrated/CHARGED_BOW/045.jpg`。浅石地大图沿用 [v23 截图和既有局部清理稿](../unified-shields-v23-scene/README.md)。本轮无新增生成式编辑。

两张设计图已检查四系配色、脚部轮廓及火雷两系在浅石地上的透明度。2026-11-18 用户确认采用本稿。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| `shield-skill-colour-comparison.jpg` | 1488 × 1004 | `180CD192D565A40C46F495B3EF80A0321E88B13C24149C3B56627C5C29E38AFD` |
| `shield-on-pale-stone.jpg` | 1066 × 632 | `0123B7AB2D0AC8F6F7127D25E28D80C475842801413250FB104FC360D7C02AF6` |

## 游戏接入与验证

[四系 Web 实录对照](runtime-shields.jpg)于 `concept-2d` 的正常 `test` 档录制。逻辑视口为 844 × 390，按项目的渲染比例上限实际输出 1688 × 780。图册仅裁切、缩放与排版。

通用吸收护盾沿用原椭球网格和前后透明通道。材质去掉罩面纹理采样，正面薄膜约 1% 不透明，职业色集中在镜头可见的窄边。四系复用现有技能配色，火系由 `FIRE_PALETTE` 传入色阶。继续按实际吸收事件驱动局部波纹，保持地面和角色的真实深度遮挡。[Cocos 3.8 材质接口](https://docs.cocos.com/creator/3.8/manual/en/material-system/material-script.html) · [透明混合与深度状态](https://docs.cocos.com/creator/3.8/manual/en/shader/pass-parameter-list.html)

验证复用了原护盾实景录制流程。战士和火系实际施放主动技能，弓系和雷系通过现有通用规则进入吸收护盾状态以核对外观。六段均记录到真实吸收、局部反馈及最终清理。另查火系行走、提前击破、暂停恢复以及护盾跟随。采样的 2588 个脚部骨骼点均在椭球内，画面另外检查了鞋底可见性。

`npm run check`、181 项已有测试及 Cocos Web 导出通过，最终浏览器实录无脚本或着色器错误。TapTap 真机画面待验证。原帧与逐帧结果保存在 `src/.tmp/skill-colour-shields-v25/`。运行对照图 SHA-256 为 `46F26CB497C281D8539E8FCC903F4174B2BBD581B82DBB04EAB2E86D15A4D4F9`。

## 整面淡色渐层

按用户反馈，将四系颜色铺到整面。默认正面的薄膜约一成不透明，随视角向边缘平滑加深，最后叠少量窄边反光。沿用四系技能色阶和无纹样蛋形罩面。

[调整后的四系 Web 实录](runtime-shields-full-surface.jpg)使用 844 × 390 逻辑视口。同机位同帧比较启用护盾与仅暂时隐藏护盾的画面，四系均观察到罩内变色、边缘变色更强，罩外采样区域像素一致。重新通过类型检查、正常 `test` 档 Web 导出，并录制四系维持、火系移动和提前击破。各段结束后护盾均清理，着色器和浏览器控制台均无错误。TapTap 真机画面待验证。

原帧和验证数据位于 `src/.tmp/skill-colour-shields-full-surface/`。运行对照图 SHA-256 为 `E4F1E466334735D81F36BEE502DA90232F258389FBB7483B0D74773C3B42383A`。

## 不规则半透明罩面

四系改用两层平滑噪声产生深浅不均的薄雾质感。纹理跟随护罩，中心降低叠色，边缘反光的强弱随纹理变化。战士用冷灰打出暗部，并局部加强银白反光。原椭球由已有网格绘制，纹理变化由顶点计算并插值，无新增贴图。

[调整后的四系 Web 实录](runtime-shields-texture.jpg)使用与上一轮相同的浅石地及 844 × 390 逻辑视口。开关护盾的同帧消融比较中，四系在罩内相同区域的平均叠色差均降低。战士盾肩部的局部亮斑和暗部差异扩大。类型检查和 Cocos `test` 档 Web 导出通过，四系维持、火系移动及击破共六段实录的浏览器错误为零，护盾在结束时正常清理。TapTap 真机画面待验证。

原帧和验证数据位于 `src/.tmp/skill-colour-shields-texture/`。运行对照图 SHA-256 为 `ACFDC67E14477B603BE7958DD9AB0B00DBBC2EF66FD876935A5552C44CC4EACB`。

## 无花纹罩面

2026-11-19 按用户确认从游戏材质中移除罩面花纹及其贴图。四系蛋形护盾使用技能同系的半透明色、深浅不均的薄雾和窄边反光。战士为银白，弓系为青绿，火系为琥珀金，雷系为蓝白。

[四系浅石地实录](runtime-shields-clear.jpg)来自 Cocos `test` 档 Web-mobile 分包构建。战士和火系实际施放技能，弓系和雷系通过通用吸收盾状态取样。实录检查四系鞋底包覆、受击波纹、火系移动和提前击破。另验证雷光护幕在减伤就绪时显示腕纹、移动时出现脚后电痕，以及与蛋形护盾同时生效的画面。

`npm run check` 和 181 项现有测试通过，八段实录无脚本或着色器错误。TapTap 真机效果待验证。原帧与逐帧结果位于 `src/.tmp/shield-clear/`。运行对照图 SHA-256 为 `2ad525af205559b61284c099528bdd0b2fb36979cf0f588e8c1a3e4faeed3176`。

# 四系护盾重设计 v22

[四系并排设计稿](shield-redesign.jpg) · [火盾与雷盾横屏预览](shield-mobile-scale.jpg)

四系共用圆肩、宽底的全身护罩。下沿在鞋底下方留出空隙，躯干正面的薄膜更淡，主要纹样沿两侧分布。四系共用从脚边向上成形、持续附着、在受击侧起波纹和原地消散的动效构想。本轮设计图展示稳定维持时的效果。

| 职业 | 颜色与纹样 |
| --- | --- |
| 火系法师 | 以 [v40 琥珀金焰](../fire-family-amber-v40/palette.json) 为配色参考。外缘用焦橙，沿两侧上卷的焰纹用亮琥珀，金黄集中在焰尖。 |
| 雷系法师 | 钴蓝护罩夹浅蓝电光。两侧各有一道可辨认的折线与短分叉，亮段沿罩面分布。 |
| 战士 | 冷银钢色护罩配两道切面刃纹，少量旧铜集中在边角。 |
| 弓系 | 青绿色护罩配两缕沿边缘收尖的羽状风纹。 |

## 来源与状态

- 使用云端 OpenAI `image_gen` 生成 [四系透明小样](raw-shield-study.png)，原图为 1254 × 1254 RGBA。生成输入为[纯文本提示词](prompt.txt)。
- 使用 Pillow 与 NumPy 裁切小样、对齐四系屏幕范围、降低人物正前方薄膜的不透明度，并将火系小样的饱和偏红像素往橙色校准。预览底图来自 `src/.tmp/unified-shields-v21-feet/final/` 下 `fire-active`、`thunder-state-fixture`、`war-active`、`bow-state-fixture` 的 `000.jpg`。角色、武器与地面保留原生帧像素，随排版裁切缩放。底图未上传给生图工具。
- 已检查四系同机位排版、脚部包覆、武器可见性和火雷两系在 844 × 390 逻辑视口里的静态识别度。设计待用户审阅，尚未接入 Cocos，动效、运行遮挡和 TapTap 真机效果待验。

| 文件 | 尺寸 | SHA-256 |
| --- | --- | --- |
| `raw-shield-study.png` | 1254 × 1254 | `B6E2536CD938DFB11C6AF0D36E9C07525B892936A43E3BD54D67D5BB2C20E5E0` |
| `shield-redesign.jpg` | 1440 × 1222 | `C0BEF9FD9DF4EB0BCFE5D5D0530644373516B1A41D0192FDBDD0D0DDF8EEBE38` |
| `shield-mobile-scale.jpg` | 884 × 957 | `13C730957E73900E0DBEE3E3A60F50662B7401B2326B24FC4888514FDEBDD472` |

# 三件高级武器的造型小样

本目录用于美术评审。游戏资源、装备 ID、属性、动作和打包配置均未替换。之前的两排平直武器方案已否定。五颗养成宝石沿用现有游戏资源。

## 参考与取舍

- [Phalar Aluve](https://bg3.wiki/wiki/Phalar_Aluve) 的剑铭与武器来历有关。风暴王的遗嘱小样在剑根刻短纹，保留钢刃上的冷蓝反光，护手缩为锤打钢件。
- 对照 [Gontr Mael 的六款概念探索与游戏模型](https://bg3.wiki/wiki/Gontr_Mael#Gallery)，关注弓臂轮廓与负形。王庭的逐星用浅金色片材覆盖深色角弓，上臂嵌一小段银星图。
- [Cacophony 的背负实景](https://bg3.wiki/wiki/Cacophony)用于观察法杖与肩膀、躯干的比例。王庭的余烬另作灰木长杖，顶端天然木裂内嵌暗红石。三件均为独立设计，未使用参考游戏的像素或模型。

## 小样与验证

[原画](concepts.png)由云端 OpenAI image_gen 按[简报](brief.txt)生成。实际游戏资源包未改。[手机浮卡](phone-cards.jpg)来自本地 Cocos Web test 预览，在独立浏览器会话中将小样临时装入对应装备的实际 Sprite。截图使用 844 × 390 逻辑视口、3 倍像素密度。下方 48 px 图标单独排版，用于辨认剪影。

[背负对照](back-carry.jpg)使用同一副拉斐尔骨架、同一个 W12 背挂点和同一视角。右侧模型按原画截面制作，保留长柄、木节和小镶石。此图用于检查站姿背挂比例。尚未验证移动、施法或 TapTap 真机，亦未将小样登记为已确认美术。

在仓库根运行 `python source-art/equipment/named-weapon-studies/prepare.py src/cocos/temp/named-weapon-review` 裁出预览素材。本地 test 预览在 7469 端口就绪后，在 `src/cocos` 下运行 `node ../../source-art/equipment/named-weapon-studies/preview.cjs` 重现浮卡与背挂。脚本只修改临时浏览器会话。

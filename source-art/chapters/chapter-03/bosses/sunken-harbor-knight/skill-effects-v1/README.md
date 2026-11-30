# 沉港骑士·加雷斯的五招技能效果

本页为旧港场地招式的历史稿。现行设计见[重骑兵五招效果稿](../skill-effects-v2/README.md)。

[新版五招效果图](five-skill-effects-v2.jpg)使用[第二张角色确认稿](../concept-v1/character.png)的尖面甲、分层板甲、弯马刀和冷灰蓝幽灵战马。港口的冷灰石、湿木和水本身决定特效色调。五招各有独立起手。刀弧、碎片、水和泡沫只在对应接触时出现。[初版效果图](five-skill-effects.jpg)保留早期回鞍后斩供比较。

| 招式 | 特效出现与结束 |
| --- | --- |
| 斜鞍落刀 | 骑士压向持刀侧，落刀时由刃后拖出一道朝下的薄冷银刀弧。刀尖擦地时出现稀疏暖灰火星，收刀时消隐 |
| 扬蹄踏桥 | 双前蹄落到木桥时，各自从蹄下带出少量翘起的碎木与缝中浊水。石岸和另一条桥保持可读 |
| 截港冲锋 | 蹄后随踏步间断溅起湿细砂与水沫，尾迹随时间消散。冲锋的危险随马身与刀锋向前推进 |
| 勒缰后踹 | 玩家在马后近身时独立起手，也可在冲锋停稳且玩家仍在后方时接续。收缰后双前蹄撑地，抬臀使双后蹄朝后直踹，只带少量湿尘和水滴。玩家向马身侧面绕开 |
| 断缆放驳 | 绷紧的缆绳在刀口散开，空驳船随潮移过。暗灰水面上的泡沫贴住漂动的船帮，石岸留作退路 |

[斜鞍落刀三帧小样](saddle-cut-keyframes.png)从左到右为抬刀、接触、收刀，每格 518 × 820 像素，共用最低蹄边线。刀弧和火花画在接触帧中用于审阅，实际接入时拆为受动作时钟驱动的透明贴图。已核对三帧持刀方向、触点与蹄位。五招目前处于效果设计阶段，三帧小样的预览时间仅用于阅读动作，游戏镜头和战斗结算待接入验证。

## 生成来源

使用 Codex 内置 Images 2.6。效果图以角色确认稿为参考，提示词要求 *fixed elevated action-RPG camera, same wet grey-stone harbor, short downward steel crescent, planted hooves striking wet planks, staggered wet grit behind a charging horse, and foam following an actual moving wooden barge*. 新版后踹提示词要求 *horse facing right, both forehooves visibly planted, hindquarters lifting and both hind hooves kicking left, reins held close, low inactive sabre, small water droplets near the rear hooves*. 已检查画面能看清前蹄承重和后蹄出脚。落刀三帧用前斜向站姿和落刀效果图作参考，提示词要求 *exact same mounted character, fixed planted hooves, raise the right-hand sabre, dip for contact with a short blade trace and sparks, and return upright, isolated on transparent background*. 裁切、图集排版与预览循环使用 Pillow。

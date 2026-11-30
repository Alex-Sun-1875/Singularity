# 沉港骑士·加雷斯的三向站姿

这是以[第二张全身原稿](../concept-v1/character.png)制作的单刀站姿样张，提供前斜向、右侧向和后斜向的整身站姿。三向均使用原画，便于保持持刀手一致。后续整身动作以[横举长枪造型稿](../concept-v4/character.png)为准。

[透明贴图](idle-directions.png)从左至右为前斜向、侧向、后斜向，三个 600 × 680 像素的格子共用最低蹄边线。使用 Pillow 裁切、整理低透明度边缘与排版。已用同一缩放比例检查轮廓、蹄部和武器。实际游戏镜头下的马蹄地面锚点、八向动作与技能尚待接入验证。第三章仍处于未开放状态。

## 来源和生成提示

Codex 内置 Images 2.6，以确认稿中骑士与战马的裁切为参考。提示词为 *Create an isolated 2D isometric turnaround in three full-body poses on true transparent backgrounds, front three-quarter toward lower right, side profile facing right, and rear three-quarter facing upper right. Keep one fixed 35-degree elevated orthographic camera, stance, scale, and worn charcoal steel. Match the pointed V-visor, close-fitting etched segmented breastplate, multilayer shoulder armor, dark blue cape, right-hand curved sabre, left-hand reins, and the charcoal warhorse with cold-blue mane, weathered leather and bronze chest bell. Keep the complete hooves, tail and sword inside each pose, with clear transparent gutters.*

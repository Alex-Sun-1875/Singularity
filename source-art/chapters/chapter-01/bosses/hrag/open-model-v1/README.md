# 熄炬狼王·赫拉格 3D 底模

采用 NewDLC 在 OpenGameArt 发布的 [3d wolf](https://opengameart.org/content/3d-wolf)，许可为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，可商用、修改和分发。用于磨坊支路 Boss 的造型和动作原型。

| 文件 | 用途 |
| --- | --- |
| `hrag-base.glb` | 2,923 个源网格顶点、5,358 个三角面、36 根骨骼。内嵌 1024×1024 的底色、法线和粗糙度图。 |
| `hrag-coat.png` | 在原底色图上调整为炭灰狼背和浅灰胸颈，保留原 UV 与纹理分区。 |
| `upstream/dog2.blend` 与同目录贴图 | 作者的可编辑源文件及全部原始贴图。 |
| `preview.webp` | 从实际网格渲染的试色预览。 |

在 Blender 4.5.15 中重建材质并导出 GLB，重新导入后核对了三角面、骨骼与贴图，并转动头骨实测蒙皮形变。原 Blender 和 FBX 包均只提供骨架与蒙皮。游戏原型使用相同的 GLB，位于 `assets/resources/chapters/chapter-01/bosses/hrag/appearance/`。暂用受战斗时钟驱动的骨骼姿势表现伏身、走跑和扑咬，正式动作和场景演出待制作。

| 校验项 | SHA-256 |
| --- | --- |
| [作者 Blender 压缩包](https://opengameart.org/sites/default/files/3dwolf_blend.zip) | `6bd5e25ce8d9f9661f74199a755e7827927545973fa4081eecb4598a9d5e49dc` |
| `hrag-base.glb` | `d1bb453ce75fe1d1373bb11a8da42fbda294be659acc4dab5d969fe07b9f8035` |

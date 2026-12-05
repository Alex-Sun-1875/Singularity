# 王庭法杖、风暴剑与菱形宝石

2026-12-05 更新。游戏当前使用[四张选定原画](../selected-artifacts.md)。[游戏内截图](../selected-in-game/weapons-in-game.jpg)展示了装备图标、手持与背负。下方旧版镶石设计仅作制作记录。

## 当前版本的导出与试装

从仓库根目录依次运行本目录的 `prepare.py`、用项目 Blender 后台执行 `models.py`、运行 `install.py`，最后执行 `source-art/equipment/field-kit-icons/build.py`。原画文件保持不变。弓保留动态弓弦和独立风带，两支法杖使用各自的握点与头部轮廓。剑收起时使用对应的剑鞘。

王庭的余烬和惊雷的手持握点现位于距杖尾约全长 37% 处，比上一版再向杖首移动约 6 厘米。握持段平滑收细，杖轴移入四指与拇指之间。两支杖按各自原画恢复了扁菱形杖尾、两端宝石切面和束环轮廓。外围火舌与电弧取自选定原画的透明部分，与绕杆流动的特效共用一次绘制。背负挂点和角色动作保持原样。

[手持前后与施法近景](../selected-in-game/staff-refit.jpg) · [两支杖的原画与游戏模型](../selected-in-game/staff-design-match.jpg)。[更早的握点对比](../selected-in-game/staff-grip-in-game.jpg)记录从约 15% 调至 33.2% 的上一轮修改。截图均取自本地 test Web 构建。

启动 `src/cocos/Run-Concept2D.ps1 -Profile test`。从 `src/cocos` 执行本目录的 `preview-selected.cjs`，在实际游戏角色上核对四件武器的装备卡、手持和背负，额外检查「王庭的黄昏」的模型。运行 `selected-proof.py` 可用截图重新排出对照图。

本机交互试装使用独立端口和存档。将本目录的 `try-on.html` 复制到已完成的本地 test Web 构建，执行 `python src/cocos/tools/serve-web.py --port 7475 --directory src/cocos/build/concept-2d`，打开 `http://127.0.0.1:7475/try-on.html`。试装入口留在开发资源中，不随小游戏打包。

## 旧版镶石修改

以用户照片中的蓝剑为准。找回了[同一把剑的高清原画](../field-kit-icons/artifact-refinement.png)，直接取护手中央的蓝石、金属倒角和接缝阴影，用于护手、柄尾、弓把与两支杖首。火杖沿用红色，杖柄、银羽、武器轮廓和元素光雾保留。五档独立宝石以同一块原石的近景为依据，由内置 OpenAI image_gen 绘制。原稿为 square-jewel-source.png，[完整生成简报](square-jewels-brief.txt)记录颜色和镶口。prepare_gems.py 提取五格的透明边缘，compact_settings.py 处理武器局部的配准和材质色。

[镶口与宝石实装图集对照](square-jewel-review.jpg) · [镶孔界面](socket.jpg) · [材料库存](gem-stock.jpg)。844 × 390 横屏 Web test 已复核四件武器的手持和背负、雷杖浮卡、库存与已镶的绿宝石。对照前一轮，武器母图的像素差异限于五个镶口，四件武器的模型轮廓和握点相同，沿用原有网格。尚未进行这版的 TapTap 真机验收。生成输入、输出及文件校验见 square-jewel-sources.json。历史对比图保留为修改记录。

## 上轮设计与制作记录

蓝刃剑护手保留用户标出的成对银羽和弧形嵌蓝。剑柄中央镶石作为杖首宝石的尺寸参照。火杖、雷杖各用一颗小菱形主石、双层刻纹镶座和顺着杆身的羽肩。深红、深蓝两组交叉缠皮与剑柄配套，后半段增加短握区、刻花束环与金属柄尾。最后一轮保留黄金弓的原格像素，五档独立菱形宝石也没有随杖首缩小。

[本轮同尺度镶口与握柄](staff-setting-comparison.jpg) · [五档宝石与武器局部](gem-and-inlay-review.jpg) · [角色背负动图](back-carry.gif) · [运行时物品卡](equipped-card.jpg) · [镶孔界面](socket.jpg)

## 来源与制作

原画由 Codex 内置 OpenAI 图像工具生成。初稿、羽饰修订、菱形校正和本轮镶口握柄修改分别记录在 brief.txt、ornament-brief.txt、inlay-brief.txt 和 setting-brief.txt。五色宝石的简报为 gems-brief.txt。参考包括用户提供的背杖画面、银羽剑护手和项目上一轮装备图。本轮没有引入外部游戏模型或贴图。

inlaid-weapons.png 是本轮前的原画。staff-settings.png 是本轮生成结果。fit.py 在保留外层金工的情况下调整两颗主石，并从上一张原画保留弓格。fitted-weapons.png 用于实际构建。以该 1254 像素母图上相连的有色切面测量，剑护手、火杖和雷杖的切面长轴约为 35、41、40 像素，剑尾约为 27 像素。这些数值用于美术对照。

prepare.py 提取四款透明图和模型轮廓。models.py 复用既有 Blender 原点、剑鞘和弓弦 Draw。install.py 注册 PBR 材质、弓弦校准与运行资源。背包、浮卡和拾取使用同一图稿。五档宝石从 gem-masters.png 导出到既有资源路径，工坊、库存与商店继续复用同一套宝石图。它们的等级色和属性规则保持原样。

## 运行核对

核对的物品为 L01 风暴王的遗嘱、DG_A03 王庭的逐星、DG_A04 王庭的余烬和 DG_A05 王庭的惊雷。两把法杖在背负和手持时各用一道包含两条薄带的网格表现光雾。色温随武器变化，王庭延迟重演事件会短暂提亮它。减弱动态效果时冻结流动与提亮，装备图标保持静态。

在 844 × 390 逻辑视口的 test Web 构建检查了四款装备的实际手持／背负模型、武器属性卡和宝石界面。preview.cjs 使用临时角色样例，四次有效主动技能命中后验证真实规则产生的延迟重演事件，核对对应元素材质与减弱动态效果。背负动图取自同一角色与两件实装模型，以固定后侧镜头并排拍摄。未进行 TapTap 真机验收或重新打包。

## 旧版制作顺序

从仓库根依次运行 prepare_gems.py、fit.py、prepare.py、使用项目 Blender 执行 models.py、运行 install.py，再运行相邻 field-kit-icons 目录中的 build.py 与本目录的 review.py。正常全量导出全部四件，如只修改其中几件，VEILED_BUILD_IDS 可指定逗号分隔的真实物品 ID，并复用前一次的本地导出清单。启动项目的 test Web 预览后，从 src/cocos 执行本目录的 preview.cjs 复核运行画面。

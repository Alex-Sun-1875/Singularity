# 剑与火：破晓之战

[游戏设计规范](docs/design/standards/README.md) · [地图与跨章回访](docs/design/standards/world.md) · [游戏设计技能](.agents/skills/singularity-game-design/SKILL.md)

从仓库根运行 `npm run pack:wechat` 或 `npm run pack:taptap` 可分别制作微信、TapTap 正常测试包。各平台的配置、交付目录及上架步骤见[小游戏发布入口](src/cocos/release/README.md)。

从仓库根运行 `npm start` 试玩。新旅程从 1 级开始，指定进度用 test 的独立快速验证档。当前工作流见[项目协作](AGENTS.md)和[构建档位](docs/development/build-profiles.md)。下方按日期记录当时的玩法与验证条件。

2026-11-13 按用户要求改用 TapTap 小游戏原生平台登录：`tap.login` 获取平台凭证，回到前台通过 `tap.checkSession` 检查并在失效后重登；移除自建登录 HTTP 请求和 `serviceUrl` 打包门禁。本机存档沿用原键，尚未账号隔离或云同步；真实平台登录、账号切换及认证能力待真机验收。[当前接入说明](src/cocos/release/README.md)。

2026-11-13 [性能防劣化用例](docs/performance/performance-regression.md)：日常默认Android模拟器连续5分钟边走边打，自动挂机仅补充；逐分钟校验移动、命中和击杀。V17走打最低滑动1秒51FPS、进程族PSS峰值532MB，CPU25.64%×4核≈102.57%（约1.026核），与V16基本持平，尚不能宣称走打降耗。仅批准该H12弓角色走打用例基线，历史完整回归失败保留。140项检查通过，0.3.32游客包完成本地转换与校验，未上传；真机温升未验收。

2026-11-12 [前两章野外支线与隐藏任务](docs/design/field-quests-v1.md)：每章两条固定紫装支线、一条约5%探索触发的隐藏任务；第一章隐藏给橙色传奇，第二章隐藏给成长神器四流派自选。传奇和神器都用橙色，仅神器有高级雕纹。下方早期特色任务奖励按本次修订更新。

2026-11-12 [全部技能恢复与七按钮布局](docs/design/restored-skill-library-v1.md)：原30项技能全部恢复，并保留陷阱、撤射与雷光护幕，共33项。右侧总共7个战斗按钮：独立大普攻、闪避、4个普通技能、1个独立终极；旧存档保留加点迁移，职业资源规则继续生效。下方早期技能数量与免费／无冷却描述为历史记录。

2026-11-11 剧情过场统一采用已确认的渐变字幕设计，全部 21 段过场共用播放、字幕与镜头；脚本按功能模块组织，剧情中英文词条就近维护。设置 → 旅途 → 剧情语言可切换字幕与回看语言。[目录、翻译与维护约定](docs/architecture/cocos-feature-modules.md)。

2026-11-10 [八章完整剧情已规划](docs/design/campaign-v8.md)，当前开放第一章兽潮之夜、第二章群山战火。前两章任务与狩猎均可独立成长、挑战共同关底通关；10段战役任务、狩猎40只史诗保底、关底武器自选与八章旅程目录已接入。按N或点击左侧旅程查看，第3—8章显示尚未开放。[当前接入与验证](docs/design/chapter-journey-integration-v1.md)。

2026-11-10 默认试玩入口恢复为[3D主角](http://127.0.0.1:7469/?view=2d&player=3d)，省略 `player` 也使用3D人物。`view=2d` 继续表示绘制场景，历史2D人物需显式指定 `player=2d`；攻击射程圈、无脚边定位圈及小地图朝向提示继续生效。

2026-11-10 武器攻击射程提示已接入：按住攻击时显示脚下最大射程圈，剑附带前方扇形，弓/杖附带瞄准线；超距或受阻显示文字和叉号，技能保留作用范围并增加施放距离外圈。[交互、距离与验证](docs/design/weapon-range-indicator-v1.md)。

2026-11-10 八件成长装备已接入：六件橙色传奇、两件神器，支持指定Boss随机掉落、固定支线、场景发现和随机隐藏任务。Lv1起可用，属性随人物等级自动成长，每件同一旅程只能获得一次，读档和切换来源不能重复领取。六处来源Boss支持首胜后再战；复用现有装备美术。[装备效果、获取路线与验证](docs/design/growing-equipment-catalog-v1.md)。

2026-11-09 自由狩猎已接入。前两章及配套地下区新增 31 处狩猎地、198 个可刷新怪物位置与 14 种命名变种，每轮均可获得经验和掉落。当时 Lv11 开放高地，后续地区按章节推进。HUD、地图、入口和怪物姓名血条同步更新。[玩法与验证](docs/design/free-hunting-v1.md)

2026-11-09 战斗节奏提速：普通箭24m/s、技能箭32m/s，法杖基础弹18m/s、火焰技能弹24m/s；主动技能与终极前摇缩短约25%、后摇缩短20%。人物释放动作继续跟随同一规则时钟，默认2D及可选3D主角共用新时序。

2026-11-09 的试玩规则已停用。当时本地链接会补足经验至 Lv40，保留装备、加点和剧情进度。普通主动技能、治疗、闪避及终极无施放冷却，终极无需蓄能或 45 秒共享锁。动作前后摇、装备与被动触发间隔、敌人招式及药剂和火油间隔仍生效。脱战后可直接换装备。

2026-11-08 当前为**四系WAR/BOW/FIR/THU＋通用，共30技能、150阶**。按用户明确要求，**破军战技已改回近战**：近身扇形连斩、碰撞安全突进、贴身护盾及短距圆盘落刃，保留当前倍率、段数、等级门槛与装备联动。当前范围与来源覆盖见[近战修订](docs/design/melee-restoration-v1.md)。弓术仍区分直线主箭与首击后限额子箭，火雷保留既定范围和目标规则；奥术暂撤、冰系移除，历史资料保留。运行功能与设计稿观感分别验收，本轮正在修正材质和动作表现，尚未宣称全部视觉对齐通过。

当前入口：[技能v2](docs/design/combat-skills-v2.md)、[空间规则v2](docs/design/skill-spatial-v2.md)、[特效v2](docs/design/skill-vfx-v2.md)、[97地点战斗v4](docs/design/world-combat-v4.md)、[74装备联动v4](docs/design/equipment-skills-v4.md)。人物1—40级、属性成长及保留技能的等级门槛沿用[成长基础](docs/design/character-progression-v1.md)，原97节点、12首领和74装备保留。

BOW_02“分裂箭”主箭有效命中后，从首击点分出1/2/3/4/5支子箭，总共最多命中2/3/4/5/6个不同目标；首目标射程12/13.5/15/16.5/18m，固定首击包络半径3/4/5/6/7m。子箭在首击时冻结各自平滑弹道弧线（fixedBallisticPath/noMidflightRetarget），不在飞行中追踪、不补位、不递归分裂、不穿墙，细淡青箭路清楚区分主箭与子箭。THU_02固定原首击中心，五级连接半径3/4/5/6.5/8m、总目标2/3/4/6/8（含首目标），不从接点向圈外递推。

[图集与审阅](source-art/skills/pure-skills-v2/README.md)登记静态概念及阶段来源。原[WAR飞刃稿](source-art/skills/pure-skills-v2/combat-war.png)保留为远程阶段历史，当前破军以近战修订为准；[首版分裂箭](source-art/skills/pure-skills-v2/combat-bow.png)继续作为弓术结构参考。图稿、动作接入和实机美术对齐分别记录，不能互相代替；曲线单箭和后续直线版保留作过程对照。奥术历史方案保留过程记录，已撤出当前交付与待补完列表，v1图保留可复用材质基础。当前运行版已按各技能实际射程接入瞄准、动态镜头、弹体/区域判定及敌方招式；实现与代表画面见[远距接入记录](docs/design/ranged-combat-integration-v2.md)和[原生战斗特效](docs/assets/combat-vfx-v2.md)。

2026-11-08 六区97处地点、12场首领、24种普通敌、74件装备（含32件新增掉落）已接入运行规则；首章保留正常指令通关验证，后章另有任务门槛、奖励与受控战斗验证，尚未逐关完成自然实战和美术终验。[设计总入口](docs/design/encounters-and-loot-v2.md)包含[新命名与剧情](docs/design/campaign-v6.md)、[逐关表](docs/design/world-levels-v2.md)、[丰厚奖励与掉落规则](docs/design/loot-catalog-v2.md)。当前接入范围与证据以[运行记录](docs/design/ranged-combat-integration-v2.md)为准。

当前主角以[选人和装备页立绘及 Blender 工程](source-art/characters/hero-concept-v2/README.md)为准。草稿、临时预览和过期设计遵循[美术文件存放与清理](docs/assets/image-processing.md#美术文件存放与清理)。

2026-11-06 的 2D 版本记录如下。保留原Cocos暖金任务、小地图、血条、技能栏、行囊及全部规则，只替换地图与人物为2D。人物依据既有v5设定图，未使用旧3D模型预渲染。根目录 `npm start`（或 `npm run start:2d`）进入 http://127.0.0.1:7469/?view=2d ，`npm run build` 重建2D。原3D对比入口为 `npm run start:3d`（7458），早期Phaser原型仅作历史记录。当前范围与验证见[2D版本记录](docs/assets/concept-2d-preview.md)。

当时的 2D 外观基线为 **face-v3**：主角采用阿斯代伦、盖尔与杰洛特气质的原创融合脸，保留银白半束发、酒红深蓝衣装和原身体标尺；68张动作图及独立头像统一，88个动作完整保留，探索背负与战斗持握继续生效。95项既有规则、同一构建的合法首章通关、1,364个原生姿态样本、七武器携行及桌面/手机横屏输入与存档重载通过。[2026-11-06试玩归档](src/cocos/artifacts/first-chapter-playable-concept-2d-face-v3-2026-11-06.zip)与[验收记录](src/cocos/test-results/face-blend-v3/final-audit.json)已保存；历史源图和阶段验收记录保留，旧试玩ZIP已按下方清单移入回收站。远景脸受屏幕像素限制，近景和行囊可看更多细节。

正式开发工程已迁移至 **Cocos Creator 3.8.8 / TypeScript**：[`src/cocos`](src/cocos/README.md)。当前交付目标是保留原界面、可保存和通关的 2D 第一章“阵亡者的晚饭”，Android 横屏优先，同时支持桌面键鼠。

位图、角色源文件及动作二进制使用 Git LFS 管理；新检出环境需已安装并启用 Git LFS，通过 `git lfs pull` 获取完整素材。构建缓存、临时安装备份和本地模型权重不纳入版本；图像处理环境保留在 `F:\Models`，使用方式见[图像处理规范](docs/assets/image-processing.md)。

TapTap 正常测试包使用 `npm run pack:taptap`。构建读取本渠道的 AppID、分配版本并执行官方转换。ZIP、`upload-settings.json`、报告和 SHA-256 校验文件在同一目录 `src/out/taptap/<版本>/`。微信使用 `npm run pack:wechat`，交付到 `src/out/wechat/<版本>/`，其中 `wechatgame/` 可导入微信开发者工具，`cdn/` 用作资源服务根目录。[TapTap 发布说明](src/cocos/release/taptap/README.md) · [微信上架与真机预览](src/cocos/release/wechat/README.md)

TapTap 游客试玩使用 `npm run pack:taptap:guest`，同样交付到 `src/out/taptap/<版本>/`，档位与游客标记见交付清单。游客使用本机存档，标题与暂停页显示游客模式。TapTap 普通测试与正式构建通过平台登录进入游戏。

在仓库根目录运行：

```powershell
npm start
```

打开终端输出的本地地址（默认 http://127.0.0.1:7469/?view=2d）。首次启动会构建；修改后使用 `npm run build`，或在 Cocos 中打开 `src/cocos/` 预览 `assets/FirstChapter.scene`。

第一章包含石桥边地 20 个地点、33 条道路、石桥镇六个内部空间、U1 五区与 U2 前厅；支持接约、拒约独立调查、先下城三种顺序，武器、符咒、探索、交易、整备和双槽存档。实际验证范围、操作和构建说明见[工程说明](src/cocos/README.md)与[实施进度](docs/PROGRESS.md)。

v0.3.0 已加入 D20 剧情与探索检定：洞悉、游说、巧手、调查，包含属性/熟练加值、优势/劣势、1d4 协助、灵感重掷和真实成功/失败分支。新旅程可从旅店弥菈与铜簧匣开始体验；按 C 查看技能及检定记录。即时战斗保持原玩法，兼容已有 Cocos 存档。

人物依据[最新版 v5 设定](docs/story/revision-v5/README.md)适配，地理依据[v3 图册](docs/maps/world-atlas-v3.md)。保留的3D对比版曾复用Quaternius原生模型/模块化衣装与UAL1/2动作、KayKit弓动作和武器；当前2D人物已改为设定图派生图集。原件许可、哈希和转换入口见[原生库接入](docs/assets/native-library-runtime.md)。旧Blender源文件保留；免费衣装和部分发型仍与完整设定有差距。

2026-11-05 的美术整合版以手机横屏为主要目标，默认输出 `web-mobile`。已接入参考《博德之门3》色调研究设计的原创古铜界面、六组有来源记录的 PBR 材质、更新后的十名角色与十一套动作、剑弓杖和技能效果。手机界面支持双指移动与攻击，行囊及对话列表可滑动。正式构建已验证首章正常指令通关、存档恢复与触控操作；真机帧率、发热、安装包与最终美术验收仍未完成，当前画面与参考作品仍有差距。

7张参考界面已接入实际游戏：真实3D人物和换装行囊、属性/技能、当前区域顶视地图和探索黑雾、三层世界地图、圆形小地图、原创加载背景与横竖屏暂停恢复。实际截图和验证范围见[界面落地记录](docs/assets/reference-ui-v4.md)。

最新配色按用户新参考校准为蜂蜜金、香槟高光、棕铜暗边与深棕黑底；按钮/面板保留内凹金属层次及古典角饰，场景与加载图为温润暖日光，保留自然绿植、灰石与青蓝水。源文件与运行截图索引见[最新暖金校准](docs/assets/warm-gold-alignment-v6.md)。

TapTap 官方小游戏适配插件已安装；创建真实小游戏项目并取得 AppID 后才能生成身份有效的测试包、进行真机验收。没有进行公开上架。旧 UrhoX/Lua 工程保留作为迁移基线，当前启动入口使用 Cocos。

2026-11-07 已将多余的3D试制、重复导出、候选构建和6份重复下载ZIP移入Windows回收站：共8,212个文件，约4.36 GiB，可恢复；回收站中的这些文件永久清除后才会释放磁盘空间。2D与3D对比入口、运行资源、可编辑源文件和许可证均保留，7,917个受保护文件的SHA-256全部一致。[清理清单](tools/3d-resource-cleanup-2026-11-07.json)记录具体范围；此前涉及旧剧情、地图和JS原型的全面清理计划未执行。

同日按全项目资源范围继续清理：另将9,019个文件、约3.98 GiB移入回收站，包含旧试玩包、早期停用图稿、重复下载包、退役图集副本、失败探针与可再生缓存。当前face-v3与3D对比版的运行资源、构建和最新试玩包保留，代码、必要源图、提示词、许可证和验收记录保留。Cocos下次打开时会重新生成导入缓存；历史原型重新制作图集时需先重渲染离线帧。范围及恢复记录见[全项目资源清单](tools/resource-cleanup-2026-11-07.json)。旧计划中的剧情文档、规则数据和JS源码未删除。

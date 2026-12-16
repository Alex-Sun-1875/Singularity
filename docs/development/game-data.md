# 游戏数据与 Web 调试

## 从哪里改

Cocos 的游戏配置统一从 [assets/scripts/data](../../src/cocos/assets/scripts/data) 进入。各系统保留子目录，游戏按需引用具体文件。不要在运行时代码维护第二套掉率、价格、等级门槛或成长表。

| 内容 | 维护位置 | 使用方式 |
| --- | --- | --- |
| 章节、地图、任务与首领 | `data/chapters/chapter-XX/`、`data/world/`、`data/campaign/`、`data/journey/` | 保持地图、角色、事件、奖励 ID 稳定。首领数值随章节保存在 `bosses/<name>/` |
| 职业、技能、战斗与成长 | `data/combat/`、`data/progression/` | 共用公式按同一等级和属性取值。技能、装备等带生成头的文件从原有设计源重新生成 |
| 装备、宝石、掉落与经济 | `data/equipment/`、`data/gems/`、`data/treasure/`、`data/automation/`、`data/crafting/`、`data/economy/`、`data/trading/` | 数值源表为 JSON，由项目的 Node.js 工具校验并生成 TypeScript。每个系统负责类型、索引和派生值 |
| 其他配置 | `data/achievements/`、`data/cinematics/`、`data/pets/`、`data/redemption/` | 可查询的普通配置自动进入调试页。兑换码、登录凭据、发布身份、个人记录不进入配置查询 |

影响平衡的可调参数写进数据源。业务层 `<系统>/common/` 读取配置，执行校验、随机、事务和存档回放。界面在 `runtime/`，翻译在 `locales/`，玩家状态由会话和存档管理。数据模块可提供纯查询、派生索引和内容装配，禁止依赖 Cocos 场景、DOM、调试页或玩家存档。平台身份、贴图和地图烘焙资源继续使用对应的专用构建流程。

## 配表与校验

在 [data/tables](../../src/cocos/assets/scripts/data/tables) 编辑 JSON 源表。每张表是非空数组，每个元素是一条记录，`id` 按行从 1 连续编号。游戏只引用生成的 [Balance.ts](../../src/cocos/assets/scripts/data/tables/Balance.ts)。改表时保留表名、记录 ID 和对应的 Cocos 元数据。

[字段定义](../../src/cocos/tools/game-data/schema.json)按表名列出所有必填字段。`int` 是 0～10000000 的整数，`probability` 是 0～1 的数字，数组表示可选值，如宝箱品质。JSON 字段顺序可以不同，生成和展示都按字段定义排序。禁止把数值写成字符串。

[校验器](../../src/cocos/tools/game-data/validate.cjs)由命令行、Web 沙盒和构建流程共用。缺表、多表、漏填、未知字段、类型错误或越界都要修正。校验器还会核对跨表引用、等级门槛、强化步数和 D20 覆盖。沙盒校验失败会保留上次有效配置。

| 表 | 含义与单位 |
| --- | --- |
| `bounty.json`、`contract.json` | 接单等级下界、各级宝石的 D20 上界、开放等级、日上限、章节金币加成和满点倍率。前置零表示跳过低级宝石，20 后补零 |
| `chest.json`、`quality.json` | 五阶箱基础金币、材料、药水、宝石单位及上限、非掷骰概率和 D20 装备品质。概率取 0～1。金币按章节计算。图纸箱单列 |
| `gem.json`、`synthesis.json`、`shop.json` | 宝石等级、孔位门槛、开孔消耗、商店门槛和价格、由该级升至下一级的工费、配方及 D20 产出。标准宝石为 5 单位 |
| `chapter.json` | 各章金币预算和普通击杀基础金币 |
| `rank.json`、`forge.json` | 强化等级门槛与累计步骤，各步骤的金币、铁料、符文和核心消耗 |

从仓库根运行下列命令。

```sh
npm run data:generate
npm run data:check
npm run data:test
npm run check
npm test
```

[配表生成器](../../src/cocos/tools/game-data/generate.cjs)只使用 Node.js 内置模块。`data:generate` 先校验全部 JSON 配表，再生成 `data/tables/Balance.ts`，内容相同则跳过写入。提交时保持源表、字段定义、生成结果和 Cocos 元数据同步。禁止手改生成结果。`data:check` 以只读方式离线核对，预览和打包会复用该检查。若快照过期，先重新生成再复查。

战役、技能与装备沿用 [Python 设计导出器](../../tools/design/export-combat-runtime.py)。上述生成和检查命令也会调用它，需本机有 Python 3，可用 `PYTHON_EXE` 指定解释器。原始设计稿保留在 `source-art/`，前两章后加的关卡、首领、地图坐标和装备说明维护在 [StoryRevisions.json](../../src/cocos/assets/scripts/data/campaign/StoryRevisions.json)。新增同类内容时更新对应源文件，禁止直接覆盖导出结果。

## 一个调试入口

- `npm start` 启动 [Web 测试](http://127.0.0.1:7469/?view=2d&player=3d)。点击顶部「数据调试」或按 F9，入口可拖动。返回游戏、Esc 或 F9 关闭，恢复本工具暂停的场景。首次打开页面时才加载计算模块。
- 可直接打开[同一页面](http://127.0.0.1:7469/data-lab/)。只做数值试算时，`npm run data:web` 独立编译并启动 [7470 预览](http://127.0.0.1:7470/)，无需启动 Creator。数据按构建时快照加载，改源表后重新生成并重启预览。
- 「配置查询」支持按领域、字段、中文名称或 ID 查找公开导出值。「配表沙盒」通过中文表格修改、校验、重算、还原和导出 JSON。计算页点「调整配表」可直达相关源表，应用后点「返回试算」可同时查看新结果与原值。切换模块保留已应用的修改。刷新页面清空。导出源表不会写回工程。确认试算结果后再按配表流程更新对应源表。
- 标为「游戏数值」的模块引用游戏代码，保留展示条件。悬赏按正常交付，宝箱可固定种子并指定点数，图纸箱独立处理。章节预算和技能倍率是条件测算。未开放章节仅用于规划。
- 「设计提案」与游戏掉落隔离。V5.2 方案和百日模拟复用 [同一模拟器](../../tools/design/gem-simulation.cjs)。网页为 500 次固定种子抽样，完整评估用 `node tools/design/gem-pacing-v5.cjs --trials=10000 --json`。文档中的历史数值是当次测算记录。提案转实装时，先迁移到游戏数据源，再切换计算器和回归测试。
- 调试页源文件仅放在 [tools/data-lab](../../src/cocos/tools/data-lab)。构建后只向验证过的 HTML test 导出嵌入入口。TapTap 和微信的 test、release、游客、审核包均排除整个页面、入口、模拟器和工具。禁止通过运行时参数给小游戏打开入口。

## 后续新增数据

1. 优先复用已有表和公共公式。新增常规表时在 `data/tables` 增加小写命名的 JSON，在 `tools/game-data/schema.json` 登记同名字段定义，在 `validate.cjs` 补充业务约束和跨表检查。生成器会按表名导出 `<大写表名>_ROWS`。同步更新本页字段单位和调试页中文表名、列名。复杂场景或生成型数据放到对应系统的 `data/<领域>/`。新增资源保留 .meta，移动时保留 UUID。
2. 同步游戏读取点、试算和相关生成脚本。新增公开数据模块会自动进入查询目录。添加数值计算时在 [calculators.js](../../src/cocos/tools/data-lab/calculators.js) 注册稳定 ID、标题、来源、参数与计算函数。返回 `stats`、`columns`、`rows`、`note`，可选 `chart` 和 `picked`。复用公共页面的参数、导出和重置。不要另建独立调试入口。
3. 用同一组参数比对游戏结算、网页结果和离线测算。覆盖边界等级、D20 档位、重复领取、异常输入和还原。需要校验旧存档重放时，对已发奖励使用保存的版本或履约记录，不能用新表重新抽取历史收益。
4. Web 改动用 `npm run data:test` 验证，需本机已有 Playwright Chromium 或 Chrome。进入实际 Web 测试场景检查触控、暂停、返回和存档隔离。小游戏构建继续执行 `tools/build-profile.cjs`，禁止出现 `data-lab/` 或调试入口标记。

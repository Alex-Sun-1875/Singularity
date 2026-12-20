---
name: singularity-playtest
description: 为《剑与火》设计或执行玩法试玩、最小原型和改前改后对照，判断机制是否值得保留，识别初见困惑、单一最优打法和失败重试成本。常规功能回归与打包走开发技能。
---

# 剑与火玩法试玩

把「好不好玩」改写成一个会改变设计决定的问题。比如「守卫能让近战和远程考虑不同的击杀顺序吗？」先约定看到什么会保留、调整或放弃这个想法。只要求方案或评审时，交付判断依据和待验证的问题，不动运行工程。

## 让一次试玩能回答问题

- **选最小场景。** 优先复用实际遭遇、任务或[数据调试](../../../docs/development/game-data.md)。试做新机制时保留影响判断的操作、反馈和失败重试，其余可简化。验证打击感要保留真实时序，验证地图引导要保留角色镜头。独立原型和临时材料放在[项目约定](../../../AGENTS.md)的仓库外工作目录，隔离存档，不带入发布资源。
- **先跑原版。** 记录档位、进度、设备、职业、装备、敌群、进场路径和操作模式。保持相同起点和正常冷却，能固定随机种子时按种子配对。按问题选取胜负、失败位置、受伤来源、补给和重新回到决策点的时间。比较时保留失败和超时样本。
- **试着推翻预期。** 对照认真读招和省事打法，加入一次按早、按晚、走错或主动中断。自动模式单列。要判断奖励是否掩盖重复操作，可在隔离试做中保持收益相同，观察玩家还会不会换做法。
- **观察初见。** 有新玩家时给目标，先不讲解解法。记下第一次停顿、做了什么、是否自行纠正、重试时改变了什么。事后再问当时以为会发生什么。把观察与解释分开。没有真人试玩就保留疑问，熟悉机制的自测和模拟胜率无法证明玩家偏好。
- **比较后再决定。** 每轮优先改变一个原因，用原场景复测，再换一条未参与调参的路线或职业检查代价。改差时只撤回本次试改，尊重任务范围和预算。有足够证据就给结论，证据不足时写清最小补测条件。保留原型思路和将其接入游戏是两次决定。

## 示例 · 怒潮码头的目标选择

[配装工具](../../../src/cocos/tools/boss-loadout-balance.ts)只放入受测首领。[第三章记录](../../../docs/design/chapter-three-riverbend.md#焚潮统领)里带守卫的动作录像调整过血线。验证击杀顺序时，在开放第三章的档位从接近桥进入 B10，保留统领和三名守卫，按正常血量推进至清场。[地图目录](../../../src/cocos/assets/scripts/data/chapters/chapter-03/MapCatalog.ts)给出初始编成，[遭遇配置](../../../src/cocos/assets/scripts/data/chapters/chapter-03/Encounters.ts)会按统领等级覆盖，复测以进场时的实际敌群为准。

同职业分别试先清守卫和集火统领，再看换位分散守卫是否可行。记录首个目标、首次被迫换位的原因、清场用时和药耗。若抢攻更快但代价更高，检查玩家能否看出风险。若一条路线始终更快也更安全，先查守卫能否影响站位，再决定是否要调数值。换职业复核，避免把一种职业的优势推广到全局。

交付时用一组具体前后结果说明取舍和剩余风险，注明哪些来自规则模拟、Web 操作、真机或真人观察。示例和计划不计入实测。

方法参考　[Prototype Fast](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/workflows/prototype-fast/SKILL.md) · [Game Loop](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/workflows/game-loop/SKILL.md) · [试玩方法](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/47ad654288b1dfa9056d8109af64e0e337e9e4d9/skills/workflows/game-loop/references/playtesting.md)

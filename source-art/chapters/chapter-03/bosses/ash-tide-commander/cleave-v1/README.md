# 焚潮统领的八向动作

角色沿用本作 whole-body.png。OpenAI image_gen 生成六张整身动作原稿，提示词和参考关系见 prompts.json、additional-prompts.json。cardinal 是正、左、背、右，diagonal 是左前、左后、右后、右前。return 与 palm 各有这四正四斜两张原稿。武侠动作的重心变化参考 [Wuxia Blademaster](https://hsdsz.itch.io/wuxia-blademaster-2d-animated-saber-martial-arts-character-pack)，朝向与脚底锚点参考 [Sova Digital](https://sovdigital.itch.io/free-blade-assassin)。运行贴图没有使用商店预览帧。

## 重导和接入

用项目制图环境在本目录运行 `python3 prepare.py`，复用 boss_palette 和 enemy-relief。整身动作限于平面玩法视图，原模型预览保留。原图集提供站立和走路。cleaver.png 每方向注册 12 个动作格，共 96 格。左、后和左前的出掌复用原有掌击，左前沿用原图集的正面出掌。部分聚气帧复用相邻角度，以避免生成稿中的反向转身。每格记录裁切、脚底和显示比例，cutTip 与 palm 记录出手位置。

正斩先沉肩拔高，刀身在释放时横过胸前。下一拍从压刀处低身、踏出、反撩，手臂沿原路返回的旧动画已移除。侧退和双印各有衔接动作。连续远距火线从上一掌收臂、聚气、再推出。动作时钟的 0.50 对应实际释放，0.78 对应交接。只有整套结束才进入收招。伤害、锁向、位移、连段距离和阶段仍由战斗规则决定。

检查八向图集裁切、锚点、脚底和首尾帧后再验证游戏内的方向、动态遮挡及技能时机。第三章资源沿用既有 dev、test 开放范围。

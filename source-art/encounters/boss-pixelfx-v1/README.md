# 首领刀光和命中

[参考视频](https://www.douyin.com/video/7713628513203753317) 第 15 秒前后可见突进残影、亮刃和短闪，第 35 秒前后可见深色内弧和青白外缘。只参考演出节奏和色彩，视频帧不随项目分发。

## 来源与取舍

- [Weapon Trails & Hit Sparks](https://sovdigital.itch.io/projectile-impact-effects) 的八向弧光、明暗分层和 [Ink Wuxia VFX](https://sllbailuo.itch.io/ink-wuxia-vfx-vol-1) 的飞白笔触用于视觉选型。刀光原稿 blade-source.png 由 OpenAI image_gen 生成，见 blade-prompt.txt。项目现有的 BossGroundEffects 按实际出手方向和扇形范围播放。马刀亮边复用原有刀浪的刀尖、位移和遮挡计算。莫德兰大小横扫保留原有土浪。没有打包商店预览或引入其他引擎。
- 使用 [PixelFX](https://github.com/patch-gg/pixelfx) 的 [crit-hit.js](https://github.com/patch-gg/pixelfx/blob/main/src/fx/impacts/crit-hit.js) 导出命中碎光。版权归 Patch 和 Hugo Duprez，见 [MIT 许可](LICENSE)。发布声明在 src/cocos/build-templates/web-desktop/THIRD_PARTY_NOTICES.txt。碎光只在真实命中后播放。原来的程序化横扫序列已从运行图集移除。
- 冲锋参考 [dash-strike](https://github.com/patch-gg/pixelfx/blob/main/src/fx/moves/dash-strike.js) 与 [SuperTrail](https://github.com/soidaken/SuperTrail) 的位移采样。残影复用实战整身帧、纹理和材质，最多三个。刀气尾迹沿实际经过的路径绘制，减少动态效果时关闭。

## 重导与贴图预算

在本目录运行 `python3 pack.py`，用 Pillow 将原稿和 impact.png 打包。重导 PixelFX 命中帧时在仓库根目录执行 `sh source-art/encounters/boss-pixelfx-v1/render.sh /path/to/pixelfx`。使用本地上游源码、Node 22、FFmpeg 和 Python。脚本按 pixelfx-sources.json 校验 Git blob。渲染工具不会随游戏发布。

共享图集 272 × 720，六行刀光各一格宽 264，四行命中帧各两格宽 128。格高均为 64，四边各留四像素边距。保持分包按首领场景请求。按 ASTC 4×4 基础层估算，共享图集从 235,008 字节降至 195,840 字节。[焚潮统领动作](../../chapters/chapter-03/bosses/ash-tide-commander/cleave-v1/README.md) 图集从 595,680 增至 1,280,400 字节，材质图从 58,656 增至 94,848 字节。相较上一版试做，开发和测试档三张贴图基础层合计增加约 0.65 MiB。正式档资源配置排除焚潮统领。实际安装包、压缩和真机占用应以平台验收为准。

## 2026-12-14 验收

- 素材检查覆盖焚潮统领八个方向的脚底、刀口和掌心位置。反撩从正斩压刀的位置起身。部分方向的出掌沿用原有帧，细节见动作目录。
- Cocos 3.8.8 的 test 档 Web 预览通过两项 TypeScript 检查和 262 项现有测试。以 844 × 390 正常速度录制，检查了莫德兰双斧横扫、加雷斯冲锋和刀浪、焚潮统领的双斩、横斩、退步推掌、双火印及三段火线。
- 焚潮统领的 37 秒近战采样中，五次双斩都接上反撩。起手与释放期间未采到待机或受击动作。在另一段录像中，角色脱离后首刀结束即进入收招。侧移时可见淡影，开启减少动态效果后同招未出现残影。测试中分别记录到首刀、反撩命中。
- 录制使用临时 30 级角色，关闭写档和任务推进。为覆盖三个阶段，长录像在战斗第 9 秒和第 19 秒按需压低首领血量至 48.5% 和 21.5%。部分短片预选首招和站位，移动、出招、伤害和命中仍由游戏处理。对比片为两次实战按招式对齐，角色走位和闪避结果有差异。
- 本地录像位于 src/cocos/test-results/boss-wuxia，未随游戏分发。TapTap 真机的画面、帧耗、贴图压缩和包体尚待验证。

# 未熄的黎明 · 远路

当前游戏使用[晴川改编版](../first-light-river-v13/README.md)。本页保留原版母带和当时的验证记录。

以用户选中的原试听 15–40 秒为配器方向。原试听的木槌节奏和低频脉冲从开头进入，中段换低音笛并疏开鼓点，后半段逐渐加入轻鼓，再回到开头。旋律和段落重新编写，配器为木管、木槌、低频合成音、圆号和轻打击乐。 [原试听](../first-light-v11/audition/first-light-scenes.mp3)

游戏使用同一首曲目贯穿探索、城镇和战斗。曲目采用 4/4 拍、150 BPM 网格和 75 BPM 的半拍感，全长 48 小节、76.8 秒。制作入口为 [make_music.py](../../../src/cocos/tools/music-first-light-road-v12/make_music.py)。 [原版试听](music-road-master.flac)

## 验证

- `npm run check` 及正常 test 档 Web 导出通过。浏览器从旅店开局，往返石桥镇，并以实际按键对控制目标命中。换图、进出战斗、静音恢复、暂挂恢复和循环边界检查通过。浏览器暂挂使用生命周期钩子。 [浏览器结果](web-check.json) · [本地试玩](http://127.0.0.1:7469/?view=2d&player=3d)
- MP3 解码时长为 76.8 秒，无削波。Web 导出文件与源文件哈希一致，TapTap 背景音乐分包选中这一首曲目，文件为 1,537,126 字节。 [解码检查](encoded-check.json) · [资源检查](web-asset-check.json)
- TapTap 真机外放和实际前后台恢复待验收。

# 未熄的黎明 · 远路（晴川）

[游戏内完整曲目](../../../src/cocos/assets/resources/audio/music/first-light-road.mp3) · [无损母带](music-road-master.flac) · [原版母带](../first-light-road-v12/music-road-master.flac)

以[《远路》原谱](../../../src/cocos/tools/music-first-light-road-v12/make_music.py)的主题、木槌节奏和低音为基础，保留 [CrazyAllen 的青石镇演示](https://www.douyin.com/video/7719573235788670309)中拨弦与笛声交替的听感。视频仅作听感参考，成品未采入视频音频。

上一版的拨弦滑音与竖琴在同一个音上重叠，密集的过门、刷鼓和沙锤又挤占了乐句间隙。这次用竖琴单独演奏拨弦旋律，笛子只留轻微的自然音高变化。去掉扫弦、连拨、短弓和反拍，保留少量低鼓。整曲从 1,371 个发声事件减至 317 个。

| 时间 | 听点 |
| --- | --- |
| 0:00 | 竖琴弹出原主题，约 3.2 秒后笛声接句。大提琴在下方保持长音。 |
| 0:13 | 笛声和竖琴各演奏四小节，句尾留出换气的空隙。 |
| 0:26 | 低音笛接过旋律，撤去鼓点，第 19 小节用 F 小和弦平稳过渡。 |
| 0:38 至结尾 | 木槌和低鼓渐次回归。后段的笛声留在中音区，结尾由竖琴引回开头。 |

## 制作

4/4 拍，恢复原谱的 150 BPM 网格，听感约 75 BPM。共 48 小节，76.8 秒。在仓库根目录用已安装 NumPy、SciPy 和带 libmp3lame 的 FFmpeg 运行[制作脚本](../../../src/cocos/tools/music-first-light-river-v13/make_music.py)。

```powershell
python -B src/cocos/tools/music-first-light-river-v13/make_music.py --ffmpeg ffmpeg
```

默认输出到仓库外的 `../Singularity-asset-archive/work/first-light-clear-v14/`。笛声由脚本合成，伴奏复用项目的[木槌和低音](../../../src/cocos/tools/music-first-light-v11/make_music.py)及[合成低鼓](../../../src/cocos/tools/audio-direction-v2/music_samples.py)。竖琴和大提琴取自现有 CC0 采样，详见 [VCSL 竖琴](../scene-music-v10/sources/source-manifest.json)和 [VSCO 弦乐](../iron-rally-v2/sources/vsco/source-manifest.json)的来源和校验值。

## 验证

- [解码检查](encoded-check.json)记录了 MP3、母带哈希和响度。前后两版分别为 −22.99 和 −24.54 LUFS。成品为 44.1 kHz 双声道，3,386,880 帧，无削波。将末尾和开头各四秒连听，未听到明显停顿或爆音。按游戏音量离线混入同一组挥剑、放箭和法术释放声，55–61 秒的笛声和竖琴下仍可分辨出手。
- [Web 测试记录](web-check.json)来自独立的 Chrome 测试会话，横屏 844 × 390。首次触摸后从酒吧启动，通过测试代码切换到白鹿桥镇和鹿角湾。检查剧情与菜单降音量、音乐开关、前后台钩子、靶场连续出手和接近结尾时的循环。另一次会话拦截音乐请求，恢复网络请求后调用音乐开关重试成功。
- Web 导出文件哈希与游戏源文件一致。小游戏共享分包的 test、release 配置均只选中 `first-light-road.mp3`。未打包，TapTap 真机外放、设备循环和系统切后台仍待验收。

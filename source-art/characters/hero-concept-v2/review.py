"""Review local Cocos captures. Keep boards and per-frame data outside the game."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

here = Path(__file__).resolve().parent
archive = here.parents[3] / 'Singularity-asset-archive/work'
work = archive / 'hero-refinement'
art = here.parents[1] / 'ui/character-panels-bg3-v2/sources/hero-cutout-generated.png'
out = archive / 'hero-sable/review'
font = ImageFont.truetype('msyhbd.ttc', 21)
skin = '#272e32'
ids = {'W07': '弓手', 'W11': '法师', 'W01': '战士'}
looks = [('conceptCurly', '卷发 · 修改前'), ('wave-curly', '卷发 · 本次'),
         ('conceptFinal', '中长发 · 修改前'), ('wave-dante', '中长发 · 本次')]


def label(page, x, y, caption, highlight=False):
    ImageDraw.Draw(page).text((x, y), caption, font=font, anchor='mm',
                             fill='#efd39d' if highlight else '#e1e3e4')


def save(page, name):
    page.save(out / (name + '.jpg'), quality=96, subsampling=0)


def data(folder, name):
    return json.loads((work / folder / (name + '.json')).read_text('utf8'))


def board():
    # Identical framing for both versions. Archived comparison frames are optional.
    panels = [(folder, text) for folder, text in looks
              if folder.startswith('wave-') or (work / folder / 'body-0.png').exists()]
    page = Image.new('RGB', (336 * (len(panels) + 1), 764), skin)
    heads = Image.new('RGB', (396 * len(panels), 445), skin)
    label(page, 168, 34, '装备页 2D 立绘')
    pic = Image.open(art).convert('RGBA')
    pic = pic.crop(pic.getbbox())
    pic.thumbnail((320, 647), Image.Resampling.LANCZOS)
    page.paste(pic, (168 - pic.width // 2, 737 - pic.height), pic)
    for k, (folder, text) in enumerate(panels):
        fresh = folder.startswith('wave-')
        label(page, 504 + 336 * k, 34, text, fresh)
        pic = Image.open(work / folder / 'body-0.png').convert('RGB')
        page.paste(pic.crop((76, 41, 436, 751)).resize((336, 663), Image.Resampling.LANCZOS),
                   (336 * (k + 1), 83))
        label(heads, 198 + k * 396, 31, text, fresh)
        portrait = Image.open(work / folder / 'head-0.png').convert('RGB')
        heads.paste(portrait.crop((72, 84, 952, 940)).resize((396, 385), Image.Resampling.LANCZOS),
                    (396 * k, 60))
    save(page, 'comparison')
    save(heads, 'heads')
    page = Image.new('RGB', (1440, 420), skin)
    for k, (style, caption) in enumerate([('curly', '卷发'), ('dante', '中长发'),
                                         ('nero', '短碎发'), ('vergil', '后梳发')]):
        report = data('wave-' + style, 'report')
        assert report['info']['revision'] == 'silver-wave-v3' and not report['errors']
        assert len(report['records']) == 6 and report['info']['validMeshes'] == report['info']['skins']
        pic = Image.open(work / ('wave-' + style) / 'head-35.png').convert('RGB')
        page.paste(pic.resize((360, 360), Image.Resampling.LANCZOS), (360 * k, 60))
        label(page, 180 + 360 * k, 31, caption)
    save(page, 'hair')


def check():
    summary = {'world': data('wave-world', 'info')}
    assert summary['world']['intro'][2] == 'silver-wave-v3' and not summary['world']['errors']
    assert data('wave-motion', 'info')['intro'][3] == 'silver-wave-v3'
    taps = data('wave-motion', 'taps')
    assert len(taps) == 5 and all(abs(t['modelYaw'] - t['expected']) < .001 for t in taps)
    for weapon in ids:
        for mode in ('still', 'move'):
            name = weapon + '-' + mode
            frames = data('wave-motion', name)
            assert len(frames) == 118
            assert all(np.isfinite(list(item['bones'].values())).all() for item in frames)
            summary[name] = {'frames': len(frames)}
            if (work / 'conceptMobile' / (name + '.json')).exists():
                before = data('conceptMobile', name)
                assert len(before) == len(frames)
                for a, b in zip(before, frames):
                    assert all(a[k] == b[k] for k in ('i', 'root', 'pose'))
                    assert all(a.get(k) == b.get(k) for k in ('kind', 'stage', 'elapsed', 'emitted'))
                summary[name]['samePathAndClock'] = True
    (out / 'review.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf8')
    shots = Image.new('RGB', (1122, 390), skin)
    for k, (weapon, title) in enumerate(ids.items()):
        pic = Image.open(work / 'wave-world' / (weapon + '-world.png')).convert('RGB')
        shots.paste(pic.crop((565, 200, 939, 535)), (374 * k, 55))
        label(shots, 187 + 374 * k, 28, title)
    save(shots, 'field')


def motion():
    takes = []
    for mode in ('still', 'move'):
        for frame in range(0, 100, 3):
            page = Image.new('RGB', (1080, 378), skin)
            for k, (weapon, title) in enumerate(ids.items()):
                pic = Image.open(work / 'wave-motion' / f'{weapon}-{mode}-{frame}.png').convert('RGB')
                page.paste(pic.transpose(Image.Transpose.FLIP_TOP_BOTTOM), (360 * k, 58))
                label(page, 180 + 360 * k, 30, title + (' · 定点攻击' if mode == 'still' else ' · 移动攻击'), True)
            takes.append(page)
    takes[0].save(out / 'actions.gif', save_all=True, append_images=takes[1:], duration=50,
                  loop=0, disposal=2, optimize=False)


if __name__ == '__main__':
    out.mkdir(parents=True, exist_ok=True)
    board()
    check()
    motion()

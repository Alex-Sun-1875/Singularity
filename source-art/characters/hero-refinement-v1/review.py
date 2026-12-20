"""Review local Cocos captures. Keep boards and per-frame data outside the game."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

here = Path(__file__).resolve().parent
archive = here.parents[3] / 'Singularity-asset-archive/work'
work = archive / 'hero-refinement'
out = archive / 'casting-stride/review'
font = ImageFont.truetype('msyhbd.ttc', 21)
skin = '#272e32'
ids = {'W07': '弓手', 'W11': '法师', 'W01': '战士'}


def label(page, x, y, caption, highlight=False):
    ImageDraw.Draw(page).text((x, y), caption, font=font, anchor='mm',
                             fill='#efd39d' if highlight else '#e1e3e4')


def save(page, name):
    page.save(out / (name + '.jpg'), quality=96, subsampling=0)


def data(folder, name):
    return json.loads((work / folder / (name + '.json')).read_text('utf8'))


def board():
    styles = ['dante','curly','nero','vergil']
    sheet = Image.new('RGB', (1440, 438), skin)
    for i, (style, name) in enumerate(zip(styles, ['银白中长发', '银白卷发', '银白短碎发', '银白后梳发'])):
        folder = 'mantle-' + style
        report = data(folder, 'report')
        assert report['info']['revision'] == 'mantle-v1' and not report['errors']
        assert len(report['records']) == 6 and report['info']['validMeshes'] == report['info']['skins']
        image = Image.open(work / folder / 'head-35.png').convert('RGB')
        sheet.paste(image.resize((360,360), Image.Resampling.LANCZOS), (360*i,63))
        label(sheet,180+i*360,34,name,True)
    save(sheet,'hair')
    # Rendered studio views and Cocos stills use separate cameras and lighting.
    page = Image.new('RGB', (1174,720), '#181f22')
    page.paste(Image.open(out / 'portrait.png').convert('RGB'),(454,0))
    full = Image.open(out / 'studio.png').convert('RGB')
    page.paste(full.resize((450,720),Image.Resampling.LANCZOS), (0,0))
    save(page,'design')
    page = Image.new('RGB', (1280,720),skin)
    for i,(angle,description) in enumerate(zip((0,45,90,180),('正面','斜侧','侧面','背面'))):
        img=Image.open(work / 'mantle-dante' / f'body-{angle}.png').convert('RGB')
        page.paste(img.crop((79,36,433,762)).resize((320,656),Image.Resampling.LANCZOS), (320*i,60))
        label(page,160+320*i,34,description)
    save(page,'turnaround')


def check():
    summary = {'world': data('mantle-world', 'info')}
    assert summary['world']['intro'][2] == 'mantle-v1' and not summary['world']['errors']
    assert data('mantle-motion', 'info')['intro'][3] == 'mantle-v1'
    taps = data('mantle-motion', 'taps')
    assert len(taps) == 5 and all(abs(t['modelYaw'] - t['expected']) < .001 for t in taps)
    for weapon in ids:
        for mode in ('still', 'move'):
            name = weapon + '-' + mode
            frames = data('mantle-motion', name)
            assert len(frames) == 118
            assert all(np.isfinite(list(item['bones'].values())).all() for item in frames)
            summary[name] = {'frames': len(frames)}
            if (work / 'coast-motion' / (name + '.json')).exists():
                before = data('coast-motion', name)
                assert len(before) == len(frames)
                for a, b in zip(before, frames):
                    assert all(a[k] == b[k] for k in ('i', 'root', 'pose'))
                    assert all(a.get(k) == b.get(k) for k in ('kind', 'stage', 'elapsed', 'emitted'))
                summary[name]['samePathAndClock'] = True
    (out / 'review.json').write_text(json.dumps(summary, indent=2) + '\n', encoding='utf8')
    shots = Image.new('RGB', (1122, 390), skin)
    for k, (weapon, title) in enumerate(ids.items()):
        pic = Image.open(work / 'mantle-world' / (weapon + '-world.png')).convert('RGB')
        shots.paste(pic.crop((565, 200, 939, 535)), (374 * k, 55))
        label(shots, 187 + 374 * k, 28, title)
    save(shots, 'field')


def motion():
    takes = []
    for mode in ('still', 'move'):
        for frame in range(0, 100, 3):
            page = Image.new('RGB', (1080, 378), skin)
            for k, (weapon, title) in enumerate(ids.items()):
                pic = Image.open(work / 'mantle-motion' / f'{weapon}-{mode}-{frame}.png').convert('RGB')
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

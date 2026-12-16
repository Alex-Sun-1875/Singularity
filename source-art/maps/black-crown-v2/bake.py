"""Pack the night paintings into independently loadable 4x4-aligned pages."""
from pathlib import Path
import hashlib
import json
import re
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
sheets = {
    'street': ['lamp', 'banner', 'cargo', 'brazier'],
    'citadel': ['gate', 'tower', 'arcade', 'hall'],
    'borough': ['house', 'forge', 'kiosk', 'store'],
    'court': ['archive', 'treasury', 'pavilion', 'barracks'],
    'works': ['hoist', 'pump', 'prison', 'shrine'],
}
images, sprites = {}, {}
for source, names in sheets.items():
    page = 'crown-furniture-streets' if source == 'street' else 'crown-' + source + '-streets'
    image = Image.open(HERE / (source + '.png')).convert('RGBA')
    assert image.size == (1254, 1254)
    cell = 256 if source == 'street' else 512
    atlas = Image.new('RGBA', (cell*2, cell*2))
    # Split only in empty rows/columns. The flags on the gate and the
    # small crown over the notice board reach past the mathematical midline.
    split_x = 640 if source == 'citadel' else 627
    split_y = 627 if source == 'citadel' else 620
    for i, name in enumerate(names):
        x, y = i % 2, i // 2
        tile = image.crop((split_x if x else 0, split_y if y else 0,
                           1254 if x else split_x, 1254 if y else split_y))
        tile.putalpha(tile.getchannel('A').point(lambda a: a if a >= 28 else 0))
        tile = tile.crop(tile.getbbox())
        tile.thumbnail((cell-16, cell-16), Image.Resampling.LANCZOS)
        left, top = cell*x+8, cell*y+8
        atlas.paste(tile, (left, top))
        sprites[('crown-detail-' if source == 'street' else 'crown-night-') + name] = dict(image=page, rect=[left, top, *tile.size])
    # Extrude RGB into the transparent gutter for linear filtering and ASTC.
    alpha = atlas.getchannel('A')
    extended = atlas.convert('RGB')
    mask = alpha.point(lambda a: 255 if a > 20 else 0)
    for _ in range(4):
        extended = Image.composite(extended, extended.filter(ImageFilter.MaxFilter(3)), mask)
        mask = mask.filter(ImageFilter.MaxFilter(3))
    extended.putalpha(alpha)
    output = OUT / (page + '.png')
    extended.save(output, optimize=True)
    images[page] = dict(resource='flat2d/terrain-v1/'+page, dimensions=list(atlas.size),
                        sha256=hashlib.sha256(output.read_bytes()).hexdigest())

manifest = OUT / 'manifest.json'
text = manifest.read_bytes().decode()
eol = '\r\n' if '\r\n' in text else '\n'
for section, entries in [('images', images), ('sprites', sprites)]:
    for key, data in entries.items():
        line = f'    "{key}": {json.dumps(data)},'
        pattern = rf'^    "{key}": \{{.*?\}},(?=\r?$)'
        if re.search(pattern, text, re.M):
            text = re.sub(pattern, line, text, flags=re.M)
        else:
            marker = f'  "{section}": {{'
            text = text.replace(marker, marker+eol+line)
assert all(json.loads(text)['sprites'][k] == v for k, v in sprites.items())
manifest.write_bytes(text.encode())

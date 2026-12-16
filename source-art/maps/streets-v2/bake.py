"""Pack the selected street paintings, including the canopy survey faces."""
from pathlib import Path
import hashlib
import json
import re
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
sheets = {
    'highland': ['highland-inn', 'highland-observatory', 'highland-engine', 'highland-registry'],
    'river': ['river-mill', 'river-lodge', 'river-warehouse', 'river-chapel'],
    'vault': ['vault-kitchen', 'vault-bedroom', 'vault-survey', 'vault-tools'],
    'market': ['market-greens', 'market-bread', 'market-cloth', 'market-fish'],
}
# Left, bottom left, bottom right, right ridge of the awning in the source.
canopies = [
    (191, 56, 49, 206, 420, 233, 512, 101),
    (812, 57, 667, 209, 1041, 237, 1134, 101),
    (186, 688, 52, 824, 412, 849, 507, 725),
    (802, 688, 668, 825, 1040, 851, 1129, 728),
]
images, sprites = {}, {}
for source, names in sheets.items():
    page = source + '-streets'
    image = Image.open(HERE / (source + '.png')).convert('RGBA')
    assert image.size == (1254, 1254)
    atlas = Image.new('RGBA', (1024, 1024))
    for i, name in enumerate(names):
        x, y = i % 2, i // 2
        split_x = (638 if not y else 666) if source == 'river' else 630
        split_y = (629 if not x else 591) if source == 'river' else (606 if y else 640)
        if source == 'vault':
            split_x = split_y = 627
        tile = image.crop((split_x if x else 0, split_y if y else 0,
                           1254 if x else split_x, 1254 if y else split_y))
        alpha = tile.getchannel('A')
        if source == 'market':
            # A finial and the foot on the next row slightly overlap in Y.
            if y:
                alpha.paste(0, (300, 0, tile.width, 34))
            else:
                alpha.paste(0, (0, 609, 270, 640))
        tile.putalpha(alpha.point(lambda a: a if a >= 28 else 0))
        tile = tile.crop(tile.getbbox())
        row = 432 if source == 'market' else 512
        tile.thumbnail((500, row - 12), Image.Resampling.LANCZOS)
        left, top = 512*x+6, row*y+6
        atlas.paste(tile, (left, top))
        sprites[name] = dict(image=page, rect=[left, top, *tile.size])
        if source == 'market':
            roof = image.transform((208, 144), Image.Transform.QUAD, canopies[i], Image.Resampling.BICUBIC)
            left, top = 256*i+12, 872
            atlas.paste(roof, (left, top))
            sprites['roof-' + name] = dict(image=page, rect=[left, top, *roof.size])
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
    images[page] = dict(resource='flat2d/terrain-v1/'+page, dimensions=[1024, 1024],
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

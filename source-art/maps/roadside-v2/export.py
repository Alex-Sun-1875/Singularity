"""Export the painted interaction props. Run from the project checkout with Python 3.10+."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

here = Path(__file__).resolve().parent
terrain = here.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
manifest = terrain / 'manifest.json'
hashes = {name: sha256((here/name).read_bytes()).hexdigest() for name in ('materials.jpg', 'prompts.json')}
sprites = {}
images = {}


def sheet(name, columns=3, rows=3):
    path = here / (name + '.png')
    hashes[path.name] = sha256(path.read_bytes()).hexdigest()
    image = Image.open(path).convert('RGBA')
    alpha = np.asarray(image.getchannel('A'))
    # Segment silhouettes instead of slicing through grips or roof corners
    # that extend a few pixels into an adjacent empty gutter.
    labels, count = ndimage.label(alpha >= 40, structure=np.ones((3, 3)))
    counts = np.bincount(labels.ravel())
    pieces = {}
    for label, box in enumerate(ndimage.find_objects(labels), 1):
        if counts[label] < 1200:
            continue
        y, x = box
        col = int((x.start+x.stop)*columns/(2*image.width))
        row = int((y.start+y.stop)*rows/(2*image.height))
        index = row*columns+col
        assert index not in pieces, (path, index)
        rect = (x.start-2, y.start-2, x.stop+2, y.stop+2)
        assert rect[0] >= 0 and rect[1] >= 0 and rect[2] <= image.width and rect[3] <= image.height, (path, index, rect)
        part = image.crop(rect)
        local = np.s_[rect[1]:rect[3], rect[0]:rect[2]]
        mask = ndimage.binary_dilation(labels[local] == label, iterations=2)
        part.putalpha(Image.fromarray(np.where(mask & (alpha[local] >= 16), alpha[local], 0).astype('uint8')))
        pieces[index] = (rect, part)
    assert len(pieces) == columns*rows, (path, len(pieces), count)
    return [pieces[i] for i in range(columns*rows)]


def write_if_changed(path, data):
    if not path.is_file() or path.read_bytes() != data:
        path.write_bytes(data)


def save(image, name):
    path = terrain / (name + '.png')
    data = BytesIO()
    image.save(data, format='PNG', optimize=True)
    write_if_changed(path, data.getvalue())
    hashes[path.name] = sha256(data.getvalue()).hexdigest()


def atlas(name, prefix, keys, cells, rows):
    # Power-of-two atlases preserve the existing mip and ASTC settings.
    output = Image.new('RGBA', (2048, sum(height for _, height in rows)))
    y = 0
    slots = []
    for columns, height in rows:
        widths = [output.width//columns]*columns if isinstance(columns, int) else columns
        assert sum(widths) <= output.width
        x = 0
        for width in widths:
            slots.append((x, y, width, height))
            x += width
        y += height
    for key, (_, body), (left, top, w, h) in zip(keys.split(), cells, slots, strict=True):
        body = body.crop(body.getbbox())
        body.thumbnail((w-18, h-18), Image.Resampling.LANCZOS)
        x, y = left+(w-body.width)//2, top+h-9-body.height
        assert left+9 <= x and top+9 <= y and x+body.width <= left+w-9, key
        output.paste(body, (x, y))
        sprites[prefix+key] = dict(image=name, rect=[x-2, y-2, body.width+4, body.height+4])
    save(output, name)
    images[name] = dict(resource='flat2d/terrain-v1/'+name, dimensions=output.size, sha256=hashes[name+'.png'])


field = [piece for k in 'abcd' for piece in sheet('field-'+k)]
vault = [piece for k in 'abc' for piece in sheet('vault-'+k)]
# Reclaim the unused margins beside the mailbox, banner and key. Preserve
# the original pixel size of each cutout and the gutter around every cell.
field[15:15] = sheet('white-stag', 1, 1)
stag_row = [242, 341, 280, 224, 277, 341, 341]
atlas('wayside-v1', 'wayside-', '''
    valve direction bell board chart lectern parcel bolt mooring
    stele cairn mail dial banner key white-stag tools cook bread
    seat scope samples orders pennant wheel gear verge wreck
    branch snag ledge haul rushes rail drum scales lamp''', field,
    [(5, 408), (6, 328), (stag_row, 328), (6, 328), (6, 328), (7, 328)])
atlas('worksite-slate-v1', 'slate-', '''
    board direction chart lectern stele cairn bell bolt gear
    tools banner lamp dial mooring orders parcel drum key
    bread seat cook mail valve snag ledge''', vault[:25],
    [(6, 256)]*3 + [(7, 256)])


def register(name, left, right, dx, change):
    """Align the two footings by their measured source offset. Keep the entire moving envelope."""
    (x, y, r, b), first = left
    (u, v, s, t), second = right
    x0, y0 = min(x, u-dx), min(y, v)
    size = (max(r, s-dx)-x0, max(b, t)-y0)
    before, after = Image.new('RGBA', size), Image.new('RGBA', size)
    before.paste(first, (x-x0, y-y0))
    after.paste(second, (u-dx-x0, v-y0))
    side = 512
    pair = Image.new('RGBA', (side*2, side))
    mask = Image.new('L', before.size)
    # Only the dial, lever, pan or other changing area comes from the second
    # painting. Static timber, bolts and the contact edge remain pixel aligned.
    ImageDraw.Draw(mask).rectangle(tuple(round(n*size[i%2]) for i,n in enumerate(change)), fill=255)
    after = Image.composite(after, before, mask.filter(ImageFilter.GaussianBlur(2)))
    assert np.count_nonzero(np.asarray(before) != np.asarray(after)) > 1600, name
    for i, body in enumerate((before, after)):
        body.thumbnail((side-28, side-28), Image.Resampling.LANCZOS)
        pair.paste(body, (i*side+(side-body.width)//2, side-side//32-body.height))
    assert abs(before.getbbox()[3] - after.getbbox()[3]) <= 1, name
    save(pair, name)


register('worksite-gauge-v1', *vault[25:], 417, (.10,.09,.71,.59))
for source, rows in {
    'machinery': [
        ('worksite-valve-v1', 512, (.55,0,.78,.99)),
        ('worksite-ratchet-v1', 468, (0,0,1,.50)),
        ('highland-workshop-switch-v1', 482, (.14,0,.87,.42)),
    ],
    'works': [
        ('worksite-lever-v1', 492, (0,0,1,.45)),
        ('worksite-winch-v1', 495, (.74,0,1,.74)),
        ('worksite-scales-v1', 496, (0,.06,1,.65)),
    ],
    'light': [
        ('story-prop-watch-lamp-v1', 480, (.53,.32,1,.81)),
        ('worksite-lamp-v1', 480, (.10,.24,.90,.69)),
        ('story-prop-record-board-v1', 480, (.48,.43,.79,.81)),
    ],
    'mill': [
        ('story-prop-repair-bench-v1', 512, (.42,.06,.97,.45)),
        ('story-prop-mill-wheel-v1', 512, (.10,0,1,.89)),
        ('highland-quarry-hoist-v1', 512, (.75,.04,1,.59)),
    ],
}.items():
    pairs = sheet(source, 2)
    for i, (name, dx, change) in enumerate(rows):
        register(name, pairs[2*i], pairs[2*i+1], dx, change)


def write_manifest():
    # Preserve ordering, formatting and identifiers of the original catalog.
    text = manifest.read_text(encoding='utf8')
    for key, entry in {**images, **sprites}.items():
        old = next(line for line in text.splitlines() if line.startswith(f'    "{key}":'))
        existing = json.loads(old.split(': ', 1)[1].rstrip(','))
        if key in sprites:
            assert existing['image'] == entry['image']
        else:
            assert existing['resource'] == entry['resource']
        text = text.replace(old, f'    "{key}": {json.dumps(entry)},', 1)
    result = json.loads(text)
    assert set(sprites) == {k for k, v in result['sprites'].items() if v['image'] in images}
    write_if_changed(manifest, text.replace('\n', '\r\n').encode())
    write_if_changed(here/'sha256.json', (json.dumps(hashes, indent=2)+'\n').encode())


write_manifest()

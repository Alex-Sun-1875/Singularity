"""Pack Stonebridge scenery, trail scenery and registered two-state machinery."""
from pathlib import Path
from hashlib import sha256
import json
from PIL import Image, ImageChops, ImageDraw, ImageFilter

here = Path(__file__).resolve().parent
terrain = here.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
manifest = terrain / 'manifest.json'
sprites = {}
hashes = {}

def sheet(name, cols, rows):
    source = here / (name + '-source.png')
    hashes[source.name] = sha256(source.read_bytes()).hexdigest()
    image = Image.open(source).convert('RGBA')
    # The light matte on the mill sheet is partially opaque in the source.
    # Recover the silhouette using its alpha, keeping pale stone highlights.
    if name == 'rigs':
        alpha = image.getchannel('A').point(lambda a: max(0, min(255, (a - 203) * 8)))
        image.putalpha(alpha)
    else:
        image.putalpha(image.getchannel('A').point(lambda a: a if a > 24 else 0))
    xs = [round(i * image.width / cols) for i in range(cols+1)]
    ys = [round(i * image.height / rows) for i in range(rows+1)]
    return [image.crop((x, y, right, bottom)) for y, bottom in zip(ys, ys[1:])
            for x, right in zip(xs, xs[1:])]

def save(sheet, name):
    target = terrain / (name + '.png')
    sheet.save(target, optimize=True)
    hashes[target.name] = sha256(target.read_bytes()).hexdigest()

scenes = {}
def add(names, cells):
    scenes.update(zip(names.split(), cells, strict=True))

add('board direction parcel bolt mooring bell chart stele lectern', sheet('street',3,3))
add('cairn mail dial banner key tools cook bread seat scope samples orders pennant wheel gear verge', sheet('trades',4,4))
trails = sheet('trails',3,3)
add('wreck branch snag ledge haul rushes rail',trails[:7])

# Keep the stonework and feet pixel-identical across saved states. Each mask
# admits only the moving part of the second painting.
machines = sheet('rigs',4,3)
mines = sheet('mines',4,3)
slate = dict(zip('board direction chart lectern stele cairn bell bolt gear tools banner lamp dial mooring orders parcel'.split(),
                 sheet('crypt',4,4),strict=True))
slate.update(zip('drum key bread seat cook mail'.split(),mines[6:],strict=True))
slate.update(valve=mines[0],snag=trails[7],ledge=trails[8])
scenes.update(drum=machines[0],valve=machines[2],scales=machines[4],lamp=machines[11])
for key, source, index, bounds in [
    ('winch',machines,0,(12,89,110,202)),
    ('scales',machines,4,(81,18,324,192)),
    ('lever',machines,6,(55,4,324,189)),
    ('lamp',machines,10,(24,106,157,248)),
    ('valve',mines,0,(122,58,199,297)),
    ('ratchet',mines,2,(32,26,334,222)),
    ('gauge',mines,4,(108,70,250,211)),
]:
    left, right = source[index:index+2]
    mask = Image.new('L',left.size)
    ImageDraw.Draw(mask).rectangle(bounds,fill=255)
    right = Image.composite(right,left,mask.filter(ImageFilter.GaussianBlur(3)))
    if key == 'winch':
        # The alternate painting mounted its crank on the far side. Keep the
        # original hub and turn the near crank around its actual pin.
        grip = Image.new('L',left.size)
        ImageDraw.Draw(grip).polygon([(31,115),(36,104),(43,103),(75,126),(81,134),
            (110,186),(112,195),(101,202),(94,195),(90,184),(66,140),(59,135)],fill=255)
        handle = left.copy()
        handle.putalpha(ImageChops.multiply(left.getchannel('A'), grip.filter(ImageFilter.GaussianBlur(.7))))
        right.alpha_composite(handle.rotate(-90, center=(104,192), resample=Image.Resampling.BICUBIC))
    pair = Image.new('RGBA',(512,256))
    bottom = left.getbbox()[3]
    for j, frame in enumerate((left,right)):
        frame = frame.resize((246,246), Image.Resampling.LANCZOS)
        pair.paste(frame,(j*256+5,248-round(bottom*246/362)))
    save(pair, 'worksite-'+key+'-v1')

images = {}
def pack(paintings, name, prefix, columns):
    atlas = Image.new('RGBA',(1024,1024))
    step = atlas.width//columns
    for i,(key,cell) in enumerate(paintings.items()):
        body = cell.crop(cell.getbbox())
        body.thumbnail((step-18,step-18), Image.Resampling.LANCZOS)
        x, y = i%columns*step+(step-body.width)//2, (i//columns+1)*step-9-body.height
        atlas.paste(body,(x,y))
        sprites[prefix+key] = dict(image=name,rect=[x-2,y-2,body.width+4,body.height+4])
    save(atlas,name)
    images[name] = dict(resource='flat2d/terrain-v1/'+name,dimensions=atlas.size,sha256=hashes[name+'.png'])

pack(scenes,'wayside-v1','wayside-',6)
pack(slate,'worksite-slate-v1','slate-',5)

text = manifest.read_text()
for section, entries in [('images', images), ('sprites', sprites)]:
    lines = text.splitlines(keepends=True)
    # Rebuild only entries belonging to these two atlases, including retired keys.
    if section == 'sprites':
        lines = [line for line in lines if not any(f'"image": "{name}"' in line for name in images)]
    else:
        lines = [line for line in lines if not any(line.startswith(f'    "{k}":') for k in entries)]
    text = ''.join(lines)
    header = f'  "{section}": {{\n'
    rows = ''.join(f'    "{k}": {json.dumps(v)},\n' for k, v in entries.items())
    text = text.replace(header, header + rows, 1)
json.loads(text)
manifest.write_bytes(text.replace('\n', '\r\n').encode())
(here / 'sha256.json').write_text(json.dumps(hashes, indent=2)+'\n')

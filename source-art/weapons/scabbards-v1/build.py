"""Rectify complete portraits, prepare native colour maps and export the stowed models."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import uuid

import numpy as np
from PIL import Image, ImageFilter

here = Path(__file__).resolve().parent
repo = here.parents[2]
cocos = repo / 'src/cocos'
props = cocos / 'assets/resources/actors/props-native'
manifest = props / 'manifest.json'
catalog = json.loads(manifest.read_text())
# id, centre, top of pommel, bottom of grip, guard centre, toe, model length
sheets = {
    'first.png': [
        ('W01', 162, 13, 225, 253, 1011, 1.06),
        ('W02', 417, 11, 217, 254, 1011, 1.08),
        ('W04', 659, 11, 221, 253, 1011, 1.12),
        ('W05', 896, 11, 217, 254, 1011, 1.12),
        ('W06', 1128, 11, 215, 250, 1011, 1.15),
        ('DR3-03', 1371, 13, 215, 247, 1011, .99),
    ],
    'second.png': [
        ('DR4-03', 172, 16, 196, 234, 987, 1.13),
        ('DE06', 481, 15, 203, 235, 987, 1.18),
        ('L01', 783, 7, 200, 236, 987, 1.25),
        ('DG_L01', 1084, 13, 211, 236, 987, 1.15),
        ('DG_A01', 1396, 9, 199, 240, 987, 1.24),
    ],
}


def aligned(image, left, right, cx, top, grip, guard, toe):
    # All landmarks are mapped through ONE continuous image. The guard is
    # never detached, so even the small engraved lines cross its seam.
    data = np.asarray(image.crop((left, 0, right, image.height)).convert('RGB'), dtype=np.int16)
    mask = data[:, :, 1] < np.maximum(data[:, :, 0], data[:, :, 2]) + 44
    y = np.arange(1024)
    sy = np.interp(y, [0, 10, 83, 210, 248, 311, 1013, 1023],
                   [top-10, top, 84, grip, guard, guard+63, toe, toe+10])
    first = mask.argmax(axis=1)
    last = mask.shape[1] - 1 - mask[:, ::-1].argmax(axis=1)
    center = (first + last) / 2
    # Estimate the spine only from the waist of the grip and the straight
    # sides of the case. Decorative points cannot steer the centre line.
    samples = [110, grip-18, guard+80, 450, 700, 900, toe-15]
    offsets = [np.median(center[t-6:t+7]) for t in samples]
    if max(abs(v-(cx-left)) for v in offsets) > 6:
        raise ValueError('Check source lane at ' + str(cx))
    axis = np.interp(sy, samples, offsets)
    # Clamp the measurement to leather. Sampling the wider tips during the
    # transition to the guard would pinch its silhouette.
    grip_width = np.interp(np.clip(sy, 90, grip-10), np.arange(image.height), last-first+1)
    weight = np.interp(y, [54, 83, 210, 232], [0, 1, 1, 0])
    ratio = 1 + weight * (grip_width/44 - 1)
    sx = axis[:, None] + (np.arange(320)-159.5)[None, :] * ratio[:, None]
    # Bilinear resampling, then remove chroma key and extend edge colours.
    sx = sx.clip(0, data.shape[1]-1.001)
    sy = sy.clip(0, data.shape[0]-1.001)[:, None]
    x0, y0 = sx.astype(int), sy.astype(int)
    fx, fy = (sx-x0)[:, :, None], (sy-y0)[:, :, None]
    result = ((1-fy)*((1-fx)*data[y0,x0]+fx*data[y0,x0+1]) +
              fy*((1-fx)*data[y0+1,x0]+fx*data[y0+1,x0+1]))
    green = result[:,:,1] - np.maximum(result[:,:,0], result[:,:,2])
    keep = (green < 39) & (sx > 0) & (sx < data.shape[1]-1.01)
    keep[:10] = False
    keep[1014:] = False
    result[:,:,1] -= np.maximum(0, green-8)
    rgba = np.dstack((result, keep*255)).astype('uint8')
    pic = Image.fromarray(rgba)
    padded = Image.new('RGB', pic.size, '#271e22')
    pixels = pic.convert('RGBa')
    for radius in (12, 4, 2):
        layer = pixels.filter(ImageFilter.BoxBlur(radius)).convert('RGBA')
        padded.paste(layer, mask=layer.getchannel('A').point(lambda a: 255 if a > 6 else 0))
    padded.paste(pic, mask=pic.getchannel('A'))
    return padded, keep


def guard_outline(mask):
    # Follow the outer boundary of the connected guard, including its tips.
    # Collapse pixel steps before passing a clean contour to Three.js.
    y0 = 191
    grid = mask[y0:307].copy()
    # Bridge pixels whose corners only touch diagonally at a feather tip.
    for _ in range(2):
        a,b = grid[:-1,:-1],grid[:-1,1:]
        c,d = grid[1:,:-1],grid[1:,1:]
        b[a & d & ~b & ~c] = True
        a[b & c & ~a & ~d] = True
    edges = {}
    for y,x in zip(*np.nonzero(grid)):
        if y==0 or not grid[y-1,x]: edges[(x,y)]=(x+1,y)
        if x==319 or not grid[y,x+1]: edges[(x+1,y)]=(x+1,y+1)
        if y==len(grid)-1 or not grid[y+1,x]: edges[(x+1,y+1)]=(x,y+1)
        if x==0 or not grid[y,x-1]: edges[(x,y+1)]=(x,y)
    point = (160,0)
    line = []
    while point in edges:
        line.append((int(point[0])-160, int(point[1])+y0))
        point = edges.pop(point)
    if point!=(160,0) or len(line)<360:
        raise ValueError('Incomplete guard contour')
    def simplify(p):
        if len(p)<3: return p
        a,b = p[0], p[-1]
        dx,dy = b[0]-a[0],b[1]-a[1]
        err,k = max((abs((x-a[0])*dy-(y-a[1])*dx),i) for i,(x,y) in enumerate(p))
        if err <= 1.7 * np.hypot(dx,dy): return [a,b]
        return simplify(p[:k+1])[:-1] + simplify(p[k:])
    return simplify(line)


def profile(mask):
    out = []
    for y in sorted({*range(11,83,4),83,92,124,155,190,210,220,230,240,250,
                     260,273,284,295,305, *range(310,921,10),*range(925,1013,5),1012}):
        if 83<=y<=210:
            radius=22
        elif 210<y<305:
            radius=round(float(np.interp(y,[210,232,246,270,286,305],[22,25,31,39,40,41])))
        else:
            # Use the run containing the centre, excluding neighbouring decoration.
            row=mask[y]
            lo=np.flatnonzero(~row[:160])
            hi=np.flatnonzero(~row[160:])
            radius=max(1, round((159-int(lo[-1])+int(hi[0]))/2)-1)
        out.append([y,radius])
    # Long straight runs need only their end rings.
    compact=[]
    for row in out:
        while len(compact)>1:
            a,b=compact[-2:]
            if b[0] in (83,210,305) or abs(b[1]-np.interp(b[0],[a[0],row[0]],[a[1],row[1]]))>.7:
                break
            compact.pop()
        compact.append(row)
    return compact


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


profiles = {}
for source, lanes in sheets.items():
    image = Image.open(here/source)
    for i,(item,cx,*landmarks,length) in enumerate(lanes):
        if sys.argv[1:] and item not in sys.argv[1:]:
            continue
        left = (cx+lanes[i-1][1])//2 if i else 0
        right = (cx+lanes[i+1][1])//2 if i+1<len(lanes) else image.width
        color,mask = aligned(image,left,right,cx,*landmarks)
        name = catalog['props'][catalog['equipmentResources'][item]]['stowedResource']
        out = props/'textures'/('scabbard-' + item.lower().replace('_','-') + '-albedo.png')
        color.resize((256,1024),Image.Resampling.LANCZOS).save(out,optimize=True)
        meta = out.with_suffix('.png.meta')
        if not meta.exists():
            preset = (out.parent/'heirloom-dg-l01-albedo.png.meta').read_text()
            key = str(uuid.uuid5(uuid.NAMESPACE_URL, 'sword-and-fire/scabbards/' + item))
            meta.write_text(preset.replace(json.loads(preset)['uuid'], key)
                            .replace('heirloom-dg-l01-albedo',out.stem))
        profiles[item] = dict(name=name, length=length, guard=guard_outline(mask), rings=profile(mask))
        catalog['props'][name] = {
            'id':name, 'resource':'actors/props-native/'+'/'.join([name]*3),
            'source':(here/source).relative_to(repo).as_posix(), 'sourceSHA256':sha(here/source),
            'license':'Project-authored geometry and original equipment art.',
            'materials':[{'runtimeName':'Scabbard_'+item.replace('-','_'),
                          'maps':{'albedo':'../props-native/textures/'+out.name},
                          'sourcePBR':{'effectiveFactors':{'roughness':.54,'metallic':.16}}}],
            'review':'source-art/weapons/scabbards-v1/README.md',
        }
if not profiles:
    raise ValueError('Unknown equipment selection')
exports = json.loads(subprocess.check_output(['node', cocos/'tools/build-scabbards.mjs'],
                                             input=json.dumps(profiles).encode()))
for item, count in exports.items():
    name = profiles[item]['name']
    file = props/name/(name+'.glb')
    catalog['props'][name].update(triangles=count,exportSHA256=sha(file))
    print(item, count, 'triangles')
manifest.write_bytes((json.dumps(catalog,ensure_ascii=False,indent=2)+'\n').encode())

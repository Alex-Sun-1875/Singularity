"""Derive low-resolution surface normals and soft shadow coverage from the installed motion sheets."""
from pathlib import Path
from math import ceil, sqrt
import json
import uuid

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

ASSETS = Path(__file__).resolve().parents[3] / 'src/cocos/assets/resources'
# Value controls the specular contribution to highlights already painted in the original.
FUR = {'hrag', 'ridgebreaker', 'thorn-hound', 'bramble-boar', 'marsh-spitter'}
PLATE = {'bridge-warden','sunken-harbor-knight','cargo-reclaimer','chainwell-warden',
         'furnace-colossus','deepgate-keeper','runic-custodian','r3-3','mine-crawler',
         'u1-1','u1-2','u1-4','u2-1','u2-2','u2-3','u2-4'}
DIVISOR = 5

def bake(image):
    size = tuple(ceil(k/DIVISOR) for k in image.size)
    rgb = np.asarray(image.convert('RGBA').resize(size, Image.Resampling.LANCZOS),dtype=np.float32)/255
    alpha = rgb[:,:,3]
    mask = alpha > .35
    distance = distance_transform_edt(mask).astype(np.float32)
    # The silhouette supplies broad curvature. Locally filtered values pick up
    # raised pauldrons, brows and folds without embossing individual fur pixels.
    luminance = rgb[:,:,:3] @ np.array([.26,.56,.18],dtype=np.float32)
    def smooth_luminance(radius):
        return gaussian_filter(luminance*alpha,radius) / np.maximum(.01,gaussian_filter(alpha,radius))
    detail = smooth_luminance(.65)-smooth_luminance(2.4)
    height = gaussian_filter(.43*distance + 2.2*np.sqrt(distance+.15),.69) + detail*2.6
    dy,dx = np.gradient(height)
    length = np.sqrt(1+dx*dx+dy*dy)
    # Red points screen-right and green screen-up. The third channel stores the
    # blurred silhouette projected onto the receiving plane in the shadow pass.
    channels = np.stack([.5-.5*dx/length,.5+.5*dy/length,gaussian_filter(alpha,.84)],axis=-1)
    return Image.fromarray(np.uint8(np.clip(channels,0,1)*255+.5))

def install(path):
    raw=path.read_bytes()
    source=raw.decode('utf8').replace('\r\n','\n')
    manifest=json.loads(source)
    death_image = manifest.get('actions', {}).get('death', {}).get('image')
    if 'bosses' not in path.parts and 'fallen' not in manifest and death_image != 'death-poses.png':
        return
    names=set()
    for name,action in manifest['actions'].items():
        if name!='death':
            names.update(action.get('frameImages',[action.get('image',manifest.get('image','atlas.png'))]))
    names.update(atlas['image'] for atlas in manifest.get('directionalAtlases',{}).values())
    names.update(ref['image'] for sheet in manifest.get('atlasFrameAliases',{}).values() for ref in sheet.values())
    tiles=[]
    for name in sorted(names):
        with Image.open(path.parent/name) as im:
            tiles.append((name,bake(im)))
    # Keep the normalized coordinates of each source sheet, including the sheet
    # selected by an atlas alias. One relief texture is loaded per enemy look.
    tiles.sort(key=lambda tile:(-tile[1].height,tile[0]))
    limit=max(max(im.width+4 for _,im in tiles),ceil(sqrt(sum((im.width+4)*(im.height+4) for _,im in tiles))))
    x=y=row_height=used=0
    rects={}
    for name,im in tiles:
        if x and x+im.width+4>limit:
            y += row_height
            x = 0
            row_height = 0
        rects[Path(name).with_suffix('').as_posix()]=[x+2,y+2,im.width,im.height]
        x += im.width + 4
        used = max(x, used)
        row_height = max(row_height, im.height + 4)
    atlas=Image.new('RGB',(used,y+row_height),(128,128,0))
    for name,im in tiles:
        box=rects[Path(name).with_suffix('').as_posix()]
        atlas.paste(im,box[:2])
    target=path.with_name('surface-relief.png')
    indexed = atlas.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    indexed.save(target, optimize=True)
    template=(ASSETS/'flat2d/characters/thorn-hound/death-poses.png.meta').read_text(encoding='utf8')
    guid=str(uuid.uuid5(uuid.NAMESPACE_URL,'sword-and-fire/'+target.relative_to(ASSETS).as_posix()))
    meta=template.replace(json.loads(template)['uuid'],guid).replace('death-poses','surface-relief').replace('"hasAlpha": true','"hasAlpha": false')
    target.with_suffix('.png.meta').write_text(meta,encoding='utf8')
    species=path.parent.parent.name if path.parent.name=='appearance' else path.parent.name
    entry={'image':target.name,'regions':rects,'sheen':.10 if species in FUR else .82 if species in PLATE else .4}
    lines = [line for line in source.splitlines(keepends=True) if not line.startswith('  "relief":')]
    lines.insert(1,'  "relief": '+json.dumps(entry,separators=(',',':'))+',\n')
    tmp=path.with_suffix('.json.baking')
    tmp.write_bytes(''.join(lines).replace('\n','\r\n' if b'\r\n' in raw else '\n').encode('utf8'))
    tmp.replace(path)
    return len(tiles),target.stat().st_size

if __name__=='__main__':
    paths=list((ASSETS/'flat2d/characters').glob('*/manifest.json'))+list((ASSETS/'chapters').glob('*/bosses/*/appearance/manifest.json'))
    results = []
    for manifest_path in paths:
        result = install(manifest_path)
        if result:
            results.append(result)
    print(f'{len(results)} looks, {sum(n for n,_ in results)} sheets, {sum(s for _,s in results)} PNG bytes')

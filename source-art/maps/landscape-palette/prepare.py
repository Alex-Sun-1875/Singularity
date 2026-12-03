"""Prepare the two original paint sheets and colour-proof the registered atlas plates."""
import hashlib
import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
RES = HERE.parents[2] / 'src/cocos/assets/resources'
TERRAIN = RES / 'flat2d/terrain-v1'
LANCZOS = Image.Resampling.LANCZOS


def texture_meta(file, template):
    meta = json.loads((TERRAIN / (template + '.meta')).read_text(encoding='utf-8-sig'))
    old = meta['uuid']
    uid = str(uuid5(NAMESPACE_URL, 'sword-and-fire/landscape-palette/' + file.name))
    meta = json.loads(json.dumps(meta).replace(old, uid))
    for sub in meta['subMetas'].values():
        sub['displayName'] = file.stem
        if file.stem=='valley-trees' and sub['importer']=='texture':
            sub['userData']['mipfilter']='linear'
    (file.parent / (file.name + '.meta')).write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')


def overlap(tile, axis):
    # Close the cropped edge with a short overlap, preserving the central brushwork.
    data = tile.swapaxes(0, axis)
    n = 24
    ramp = np.linspace(0, 1, n, dtype=np.float32)[:, None, None]
    ramp = ramp * ramp * (3 - 2 * ramp)
    joint = data[-n:] * (1-ramp) + data[:n] * ramp
    return np.concatenate([joint, data[n:-n]], axis=0).swapaxes(0, axis)


def materials():
    sheet = Image.open(HERE / 'terrain-source.png').convert('RGB')
    w, h = sheet.size
    names = ['oat-turf','birch-litter','tidal-silt','schist-scree','street-setts','furnace-flags']
    for i, name in enumerate(names):
        c, r = i % 3, i // 3
        tile = sheet.crop((c*w//3+2, r*h//2+2, (c+1)*w//3-2, (r+1)*h//2-2))
        pixels = overlap(overlap(np.asarray(tile, dtype=np.float32), 0), 1)
        file = TERRAIN / (name+'.jpg')
        Image.fromarray(pixels.round().astype('uint8')).resize((512,512), LANCZOS).save(file, quality=92, subsampling=0, optimize=True)
        texture_meta(file, 'forest-v3.jpg')


def trees():
    src = Image.open(HERE/'tree-source.png').convert('RGBA')
    sheet = Image.new('RGBA',(1024,512))
    manifest_file = TERRAIN/'manifest.json'
    m = json.loads(manifest_file.read_text(encoding='utf-8-sig'))
    x = 4
    for species, left, right in [('oak',0,730),('birch',730,1270),('pine',1270,src.width)]:
        cut = src.crop((left,0,right,src.height))
        cut = cut.crop(cut.getchannel('A').point(lambda a: 255 if a>18 else 0).getbbox())
        cut.thumbnail((405,470),LANCZOS)
        y = 490-cut.height
        sheet.paste(cut,(x,y))
        m['sprites'][species].update(image='valley-trees',rect=[x,y,cut.width,cut.height],
            cell=[x-2,y-2,cut.width+4,cut.height+4],source='Original ImageGen tree sheet, landscape-palette/tree-source.png')
        x += cut.width+8
    assert x<=sheet.width
    file = TERRAIN/'valley-trees.png'
    sheet.save(file,optimize=True)
    texture_meta(file,'terrain-props.png')
    m['images']['valley-trees'] = dict(resource='flat2d/terrain-v1/valley-trees',dimensions=list(sheet.size),sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    manifest_file.write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')


def atlas():
    # The plates used for shore/collision and road tracing stay in atlas-masters.
    # Preserve the registration, road ink, roof colours and warm lamp highlights.
    intensity = dict(stonebridge=.86,world=.76,riverbend=.68,highlands=.50,city=.45,undercity=.12,necropolis=.14)
    for file in (HERE/'atlas-masters').iterdir():
        im = Image.open(file).convert('RGB')
        a = np.asarray(im, dtype=np.float32)/255
        r,g,b = a[:,:,0],a[:,:,1],a[:,:,2]
        luma = (.2126*r+.7152*g+.0722*b)[:,:,None]
        foliage = np.clip((g-b-.018)/.125,0,1)*np.clip((g-r+.095)/.12,0,1)
        weight = foliage[:,:,None]*intensity[file.stem]
        # Greens move towards a silvery sage, retaining ochre-lit canopy edges.
        neutral = luma*np.array([1.07,1.025,.92],dtype=np.float32)
        a += (neutral-a)*weight*.70
        water = (np.clip((b-r-.035)/.17,0,1)*np.clip((g-r)/.12,0,1))[:,:,None]
        a += water*np.array([.002,.01,.035],dtype=np.float32)
        a += (.47-luma)*.016
        im = Image.fromarray(np.clip(np.rint(a*255),0,255).astype('uint8')).filter(ImageFilter.UnsharpMask(1.2,24,4))
        target=RES/'atlas'/file.name
        if file.suffix=='.jpg':
            im.save(target,quality=94,subsampling=0,optimize=True)
        else:
            im.save(target,optimize=True)


if __name__=='__main__':
    materials()
    trees()
    atlas()

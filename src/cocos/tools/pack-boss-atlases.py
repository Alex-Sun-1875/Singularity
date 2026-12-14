"""Pack authored boss frames while preserving their original layout and pixels."""
import argparse
from collections import defaultdict
import hashlib
import json
import runpy
from pathlib import Path
import uuid

from PIL import Image

PROJECT = Path(__file__).resolve().parents[1]
RESOURCES = PROJECT / 'assets/resources/chapters'
ORIGINALS = PROJECT.parents[1] / 'source-art/characters/boss-atlas-sources-v1'
BOSSES = (
    ('chapter-03/bosses/tide-gargoyle', True, True),
    ('chapter-03/bosses/sunken-harbor-knight', True, False),
    ('chapter-01/bosses/hrag', True, True),
    ('chapter-01/bosses/grey-captain', True, True),
)
PAD = 2
MAX_SIDE = 2048
ASTC4 = 'e71aef9d-4456-57b4-b1cf-949acfd2d60f'


def png_name(name):
    return Path(name.replace(chr(92), '/')).stem


def layout_rects(manifest, sizes):
    """Resolve the same action, direction and alias indices as FlatActors.frame."""
    for action in manifest['actions'].values():
        count = len(action['frameIndices']) if 'frameIndices' in action else action.get('frames', 1)
        for row, direction in enumerate(manifest['directions']):
            directional = action.get('directionalFrames', {}).get(direction)
            view = manifest.get('directionalAtlases', {}).get(direction) if directional is not None else None
            layout = view or action
            width = layout.get('frameWidth', manifest['frameWidth'])
            height = layout.get('frameHeight', manifest['frameHeight'])
            for ordinal in range(count):
                name = png_name(view['image'] if view else action['frameImages'][ordinal] if 'frameImages' in action
                                else action.get('image', manifest.get('image', 'atlas.png')))
                columns = layout.get('columns', manifest.get('columns', max(1, sizes[name][0] // width)))
                column = action.get('frameIndices', range(count))[ordinal]
                if directional is not None:
                    index = directional[ordinal]
                elif 'directionFrameIndices' in action:
                    index = action['directionFrameIndices'][row]
                elif action.get('absoluteFrameIndices'):
                    index = column
                else:
                    index = action.get('row', row) * columns + column
                rect = (index % columns * width, index // columns * height, width, height)
                if not view:
                    for rects in (action.get('frameRectsByImage', {}).get(name), action.get('perFrameRects'), manifest.get('perFrameRects')):
                        if rects and index < len(rects) and rects[index] is not None:
                            rect = tuple(rects[index])
                            break
                key = ','.join(map(str, rect))
                alias = manifest.get('atlasFrameAliases', {}).get(name, {}).get(key)
                yield (png_name(alias['image']), tuple(alias['rect'])) if alias else (name, rect)


def align(pixels):
    return (pixels + 3) // 4 * 4


def place(images, width, columns=False, bucket=1):
    """Shelf pack aligned rectangles, reusing shelf space before opening more."""
    pages, placement = [], {}
    sizes = {key: (align(i.height), align(i.width)) if columns else (align(i.width), align(i.height))
             for key,i in images.items()}
    for key,(w,h) in sorted(sizes.items(), key=lambda item: (-(item[1][1] // bucket), -item[1][0], item[0])):
        if w > width or h > MAX_SIDE:
            return None
        openings = [(shelf['height'] - h, width - shelf['used'] - w, i, shelf)
                    for i, page in enumerate(pages) for shelf in page
                    if shelf['height'] >= h and shelf['used'] + w <= width]
        if openings:
            _, _, page_index, shelf = min(openings, key=lambda option: option[:3])
        else:
            page_index = next((i for i, page in enumerate(pages)
                               if sum(shelf['height'] for shelf in page) + h <= MAX_SIDE), len(pages))
            if page_index == len(pages):
                pages.append([])
            page = pages[page_index]
            shelf = {'height': h, 'used': 0, 'y': sum(item['height'] for item in page)}
            page.append(shelf)
        placement[key] = (page_index, shelf['used'], shelf['y'])
        shelf['used'] += w
    bounds = [(max(s['used'] for s in page), sum(s['height'] for s in page)) for page in pages]
    if columns:
        return [(h,w) for w,h in bounds], {key:(page,y,x) for key,(page,x,y) in placement.items()}
    return bounds, placement


def signature(image):
    return hashlib.sha256(str(image.size).encode() + image.tobytes()).digest()


def pack(folder, use_astc, allow_mirror, write):
    manifest_file = folder / 'manifest.json'
    manifest = json.loads(manifest_file.read_text(encoding='utf8'))
    names = {png_name(name) for a in manifest['actions'].values()
             for name in a.get('frameImages', [a.get('image', manifest.get('image', 'atlas.png'))])}
    names.update(png_name(view['image']) for view in manifest.get('directionalAtlases', {}).values())
    names.update(png_name(alias['image']) for aliases in manifest.get('atlasFrameAliases', {}).values() for alias in aliases.values())
    sources = {}
    if manifest.get('revision') in ('mordran-field-v3', 'mordran-field-v4'):
        art = PROJECT.parents[1] / 'source-art/chapters/chapter-01/bosses/grey-captain/mordran-reforge-v2'
        art /= manifest['revision'].removeprefix('mordran-')
        sources, _ = runpy.run_path(str(art/'prepare.py'))['build']()
    for name in sorted(names):
        if name in sources:
            continue
        if name == 'beacon' and manifest.get('revision') == 'gareth-harbour-v1' and not (folder/'beacon.png').exists():
            art = PROJECT.parents[1] / 'source-art/chapters/chapter-03/bosses/sunken-harbor-knight/beacon-v1'
            sources[name] = runpy.run_path(str(art/'prepare.py'))['sheet']()[0]
            continue
        if name == 'nailos' and manifest.get('revision') == 'nailos-field-v1':
            # Regenerate the uncompressed logical page from the original poses.
            art = PROJECT.parents[1] / 'source-art/chapters/chapter-03/bosses/tide-gargoyle/field-remaster-v1'
            sources[name] = runpy.run_path(str(art/'prepare.py'))['sheet']()[0]
            continue
        source = ORIGINALS / folder.parent.name / (name + '.png')
        if not source.is_file():
            source = folder / (name + '.png')
        with Image.open(source) as image:
            sources[name] = image.convert('RGBA')
    sizes = {name: image.size for name, image in sources.items()}
    uses = list(layout_rects(manifest, sizes))
    samples, tiles = {}, {}
    reused = mirrors = 0
    for name, rect in sorted(set(uses)):
        x,y,w,h = rect
        source = sources[name]
        assert x >= 0 and y >= 0 and x+w <= source.width and y+h <= source.height, (folder, name, rect)
        bx0,by0,bx1,by1 = source.crop((x,y,x+w,y+h)).getchannel('A').getbbox()
        left, top, right, bottom = max(0,bx0-1), max(0,by0-1), min(w,bx1+1), min(h,by1+1)
        # Sample the original neighboring texels for the bilinear gutter.
        # At the old page edge duplicate its clamped texel.
        x0,y0,x1,y1 = x+left-PAD,y+top-PAD,x+right+PAD,y+bottom+PAD
        cut = source.crop((max(0,x0),max(0,y0),min(source.width,x1),min(source.height,y1)))
        tile = Image.new('RGBA',(x1-x0,y1-y0))
        px,py = max(0,-x0),max(0,-y0)
        tile.paste(cut,(px,py))
        for column in range(px):
            tile.paste(cut.crop((0,0,1,cut.height)),(column,py))
        for column in range(px+cut.width,tile.width):
            tile.paste(cut.crop((cut.width-1,0,cut.width,cut.height)),(column,py))
        for row in range(py):
            tile.paste(tile.crop((0,py,tile.width,py+1)),(0,row))
        for row in range(py+cut.height,tile.height):
            tile.paste(tile.crop((0,py+cut.height-1,tile.width,py+cut.height)),(0,row))
        key = signature(tile)
        flipped = signature(tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)) if allow_mirror else key
        reverse = key not in tiles and flipped in tiles
        if reverse:
            key = flipped
            mirrors += 1
        elif key in tiles:
            reused += 1
        else:
            tiles[key] = tile
        samples[name,rect] = (key, left, top, tile.width-2*PAD, tile.height-2*PAD, reverse)
    trials = [trial for width in range(960, MAX_SIDE+1, 32) for columns in (False,True) for bucket in (1,16,32)
              if (trial := place(tiles,width,columns,bucket))]
    pages, placement = min(trials,key=lambda result: (len(result[0]),sum(w*h for w,h in result[0])))
    atlases = [Image.new('RGBA',size) for size in pages]
    for key,(page,x,y) in placement.items():
        atlases[page].paste(tiles[key],(x,y))
    frames = defaultdict(dict)
    for (sheet,rect),(key,dx,dy,w,h,flip) in samples.items():
        page,x,y = placement[key]
        sample = {'image':f'packed-{page+1:02}', 'rect':[x+PAD,y+PAD,w,h], 'offset':[dx,dy]}
        if flip:
            sample['flipX'] = True
        frames[sheet][','.join(map(str,rect))] = sample
        check = atlases[page].crop((x,y,x+w+2*PAD,y+h+2*PAD))
        if flip:
            check = check.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        assert signature(check) == signature(tiles[key].transpose(Image.Transpose.FLIP_LEFT_RIGHT) if flip else tiles[key])
        ox,oy,fw,fh=rect
        original=sources[sheet].crop((ox,oy,ox+fw,oy+fh))
        retained=check.crop((PAD,PAD,PAD+w,PAD+h))
        assert retained.tobytes()==original.crop((dx,dy,dx+w,dy+h)).tobytes()
        l,t,r,b = retained.getchannel('A').getbbox()
        assert original.getchannel('A').getbbox() == (l+dx,t+dy,r+dx,b+dy)
    if write:
        for i,image in enumerate(atlases,1):
            path = folder / f'packed-{i:02}.png'
            image.save(path, optimize=True)
            identifier = str(uuid.uuid5(uuid.NAMESPACE_URL, 'singularity/'+path.relative_to(PROJECT).as_posix()))
            tex = identifier+'@6c48a'
            user = {'type':'texture','fixAlphaTransparencyArtifacts':False,'hasAlpha':True,'redirect':tex}
            if use_astc:
                user['compressSettings'] = {'useCompressTexture':True,'presetId':ASTC4}
            metadata = {'ver':'1.0.27','importer':'image','imported':True,'uuid':identifier,'files':['.json','.png'],
                        'subMetas':{'6c48a':{'importer':'texture','uuid':tex,'displayName':path.stem,'id':'6c48a','name':'texture',
                            'userData':{'wrapModeS':'clamp-to-edge','wrapModeT':'clamp-to-edge','minfilter':'linear','magfilter':'linear',
                                'mipfilter':'none','anisotropy':0,'isUuid':True,'imageUuidOrDatabaseUri':tex.removesuffix('@6c48a'),'visible':False},
                            'ver':'1.0.22','imported':True,'files':['.json'],'subMetas':{}}},
                        'userData':user}
            path.with_suffix('.png.meta').write_text(json.dumps(metadata,indent=2)+'\n',encoding='utf8')
        # Keep the original manifest data byte-for-byte outside the added
        # packed field. It owns timings, axes, sockets and other authored data.
        raw = manifest_file.read_bytes()
        original = raw.decode('utf8').replace('\r\n','\n')
        if 'packedAtlases' in manifest:
            original = original.split(',\n  "packedAtlases":',1)[0]+'\n}\n'
        original=original.rstrip()
        packed=json.dumps({'sheets':sizes,'frames':frames},indent=2)
        eol='\r\n' if b'\r\n' in raw else '\n'
        text=original[:-1].rstrip()+',\n  "packedAtlases": '+packed.replace('\n','\n  ')+'\n}\n'
        pending = manifest_file.with_suffix('.json.work')
        pending.write_bytes(text.replace('\n',eol).encode('utf8'))
        pending.replace(manifest_file)
    old = sum(align(w)*align(h) if use_astc else w*h*4 for w,h in sizes.values())
    new = sum(w*h*(1 if use_astc else 4) for w,h in pages)
    return {'boss':folder.parent.name,'sourcePages':len(sizes),'packedPages':pages,'samples':len(samples),
            'references':len(uses),'exactReuses':reused,'mirroredReuses':mirrors,'oldBaseBytes':old,'newBaseBytes':new}


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--write',action='store_true')
    parsed = cli.parse_args()
    for name,astc,mirror in BOSSES:
        print(json.dumps(pack(RESOURCES/name/'appearance',astc,mirror,parsed.write)), flush=True)

"""Rebuild identity reference sheets from the first in-game whole-body idle frame."""
from pathlib import Path
from PIL import Image
import json

HERE = Path(__file__).resolve().parent
RES = HERE.parents[2] / 'src/cocos/assets/resources'
GROUPS = [
    ['grey-captain', 'bridge-warden', 'hrag', 'tide-gargoyle', 'sunken-harbor-knight', 'black-crown-adrian'],
    ['pick-foreman', 'riftwind-hunter', 'roadblock-warlord', 'cargo-reclaimer', 'chainwell-warden', 'boss/ridgebreaker'],
    ['furnace-colossus', 'oath-sentinel', 'ash-tide-commander', 'salvage-king', 'deepgate-keeper', 'runic-custodian'],
    ['ironthorn-jailer', 'captain', 'raider', 'raider-archer', 'raider-shield', 'r1-4'],
    ['mine-worker', 'r2-2', 'mine-crawler', 'r2-4', 'r3-1', 'r3-2'],
    ['r3-3', 'r3-4', 'r4-1', 'r4-2', 'r4-3', 'r4-4'],
    ['u1-1', 'u1-2', 'u1-3', 'u1-4', 'u2-1', 'u2-2'],
    ['u2-3', 'u2-4', 'flat/ridgebreaker', 'boss-r3', 'boss-r4', 'elite-06'],
]

def directory(key):
    name = key.split('/')[-1]
    bosses = list(RES.glob(f'chapters/*/bosses/{name}/appearance'))
    return bosses[0] if bosses and not key.startswith('flat/') else RES / 'flat2d/characters' / name

def reference(key):
    folder = directory(key)
    m = json.loads((folder / 'manifest.json').read_text('utf8'))
    a = m['actions']['idle']
    direction = m['directions'][0]
    view = m.get('directionalAtlases', {}).get(direction, {}) if direction in a.get('directionalFrames', {}) else {}
    image = view.get('image') or a.get('frameImages',[None])[0] or a.get('image') or m.get('image','atlas.png')
    path = folder / image
    im = Image.open(path).convert('RGBA')
    fw, fh = (int(view.get(k, a.get(k, m[k]))) for k in ['frameWidth','frameHeight'])
    idx = a.get('directionalFrames',{}).get(direction, a.get('directionFrameIndices',a.get('frameIndices',[0])))[0]
    cols = view.get('columns',a.get('columns',m.get('columns',im.width//fw)))
    rects = a.get('frameRectsByImage',{}).get(Path(image).stem) or a.get('perFrameRects') or m.get('perFrameRects')
    x,y,w,h = rects[idx] if rects and not view else (idx%cols*fw,idx//cols*fh,fw,fh)
    im = im.crop((x,y,x+w,y+h))
    bounds = im.getchannel('A').point(lambda v: 255 if v>40 else 0).getbbox()
    cropped=im.crop(bounds)
    units=view.get('worldUnitsPerPixel',a.get('worldUnitsPerPixel',m.get('camera',{}).get('worldUnitsPerPixel',.008)))
    return cropped,units

if __name__ == '__main__':
    for n, keys in enumerate(GROUPS,1):
        sheet = Image.new('RGB',(720,840),(155,157,159))
        for i,key in enumerate(keys):
            im,units=reference(key)
            im.thumbnail((325,246),Image.Resampling.LANCZOS)
            sheet.paste(im,(i%2*360+(360-im.width)//2,i//2*280+(280-im.height)//2),im)
        sheet.save(HERE/f'reference-{n}.jpg',quality=90)

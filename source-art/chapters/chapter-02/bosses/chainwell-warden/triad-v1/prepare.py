"""Pack the source poses into the existing Cocos cutout format."""
from pathlib import Path
import json
import runpy
import uuid

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, find_objects, label, minimum_filter

HERE = Path(__file__).resolve().parent
ROOT = next(p for p in HERE.parents if (p/'src/cocos/assets').is_dir())
TARGET = ROOT/'src/cocos/assets/resources/chapters/chapter-02/bosses/chainwell-warden'
bake = runpy.run_path(str(ROOT/'source-art/encounters/enemy-relief/bake.py'))['bake']
FILTER = Image.Resampling.LANCZOS
ORDER = ['down', 'right', 'up', 'left']


def sprites(name, count):
    """Keep transparent edge pixels near the connected silhouette only."""
    data = np.asarray(Image.open(HERE/(name+'.png')).convert('RGBA'))
    if name=='archer-aim':
        # This sheet arrived with a near-white matte in the alpha channel.
        rgb=data[:,:,:3].astype(np.float32)
        low=rgb.min(axis=2)
        alpha=np.clip((239-low)/np.maximum(1,239-minimum_filter(low,5)),0,1)
        alpha[low<165]=1
        color=253+(rgb-253)/np.maximum(.01,alpha[:,:,None])
        data=np.dstack([np.clip(color,0,255),255*alpha]).astype(np.uint8)
    ids, _ = label(data[:, :, 3] > 55)
    poses = []
    for index, (y, x) in enumerate(find_objects(ids), 1):
        if (x.stop-x.start)*(y.stop-y.start) < 4200:
            continue
        box = (slice(y.start-3, y.stop+3), slice(x.start-3, x.stop+3))
        pixels = data[box].copy()
        pixels[~binary_dilation(ids[box] == index, iterations=2)] = 0
        poses.append((y.stop, x.start, Image.fromarray(pixels)))
    assert len(poses) == count
    poses.sort()
    cols = 4 if count >= 16 else 1
    return [img for i in range(0, count, cols)
            for _, _, img in sorted(poses[i:i+cols], key=lambda pose: pose[1])]


def clip(*frames):
    return dict(frames=6, frameIndices=[*frames[:4],frames[3],frames[4]], phaseStarts=[0,.19,.41,.63,.81,.94],
                bossPhaseAnchors=[.63, .81], bossHoldFacingOnRecovery=True)


def meta(dest, template):
    if dest.exists():
        return
    raw = template.read_text(encoding='utf8')
    key = 'sword-and-fire/'+dest.relative_to(TARGET.parent).as_posix()
    dest.write_text(raw.replace(json.loads(raw)['uuid'], str(uuid.uuid5(uuid.NAMESPACE_URL, key))), encoding='utf8')


# Inset from the left of a tightly cropped silhouette.
PIVOT = {
    'warrior': [[110,109,114,125],[108,118,125,114],[91,83,144,132],[77,81,154,101]],

    'mage': [[101,110,120,121],[64,117,117,124],[101,84,116,145],[85,104,154,116]],
}
HEIGHTS = {'warrior':[222,237,205,178],'mage':[218,233,191,191]}
POSES = {
    'warrior':dict(sword_cut=clip(0,1,1,2,0),shield_bash=clip(0,1,1,3,0),
                   shield_return=clip(2,2,3,3,0),shield_cut=clip(3,1,1,2,0)),
    'mage':dict(spell=clip(0,1,1,2,0),staff_slam=clip(0,1,2,3,0)),
    'archer':dict(attack_bow=clip(0,1,2,3,0))
}


def archer_rows():
    """Five views plus mirrored diagonals and profile, all anchored at the feet."""
    aim=sprites('archer-aim',16)
    walk=sprites('archer-aim-walk',20)
    side=sprites('archer',16)[4:8]
    shots=aim[:8]+[walk[9],walk[10],side[2],side[3]]+aim[8:]
    pivots=[
        [71,82,92,105, 64,68,73,71],
        [87,97,102,128, 88,84,87,87],
        [91,101,89,80, 101,91,101,90],
        [65,94,110,105, 93,92,88,77],
        [68,68,83,72, 68,65,65,66],
    ]
    heights=[219,216,209,216,235]
    for i,row in enumerate([0,1,2,3,4,3,2,1]):
        images=shots[4*row:4*row+4]+walk[4*row:4*row+4]
        poses=[]
        for col,(im,x) in enumerate(zip(images,pivots[row])):
            pivot=x+3
            if i>4:
                pivot=im.width-pivot
                im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            height=216 if row==2 and col in (2,3) else heights[row]
            poses.append((im,height,pivot))
        yield poses


def export(name, fallen):
    target = TARGET/('appearance' if name=='warrior' else name)
    target.mkdir(exist_ok=True)
    meta(target.with_suffix('.meta'),TARGET/'appearance.meta')
    for resource in ['manifest.json','fallen.png','whole-body.png','surface-relief.png']:
        meta(target/(resource+'.meta'),TARGET/'appearance'/(resource+'.meta'))
    actions = dict(idle=dict(frames=1,frameIndices=[0],loop=True),hit=dict(frames=1,frameIndices=[0]),
                   walk=dict(frames=4,frameIndices=[4,5,6,7],strideMetres=1.78,loop=True),**POSES[name])
    if name=='archer':
        directions=['down','downRight','right','upRight','up','upLeft','left','downLeft']
        rows=list(archer_rows())
        actions['attack_bow']['bossHoldFacingOnRecovery']=False
        atlas=Image.new('RGBA',(1664,2048))
    else:
        directions=ORDER
        attack=sprites(name,16)
        walk=sprites(name+'-walk',16)
        rows=[]
        for row in range(4):
            images=attack[row*4:row*4+4]+walk[row*4:row*4+4]
            rows.append([(im,HEIGHTS[name][col] if col<4 else HEIGHTS[name][0]+(2 if col%2 else 0),
                          PIVOT[name][row][col]+3 if col<4 else im.width/2) for col,im in enumerate(images)])
        atlas=Image.new('RGBA',(1536,1024))
    origins, rects = [], []
    for row,poses in enumerate(rows):
        x=4
        for im,height,pivot in poses:
            ratio = height/(im.height-6)
            im=im.resize((round(im.width*ratio),round(im.height*ratio)), FILTER)
            y=row*256+248-im.height
            assert x+im.width<atlas.width and y>row*256
            atlas.alpha_composite(im,(x,y))
            origins.append([round(pivot*ratio,2),im.height-3])
            rects.append([x,y,im.width,im.height])
            x+=im.width+8
    atlas.save(target/'whole-body.png',optimize=True)
    small=bake(atlas)
    relief=Image.new('RGB',(small.width+4,small.height+4),(128,128,0))
    relief.paste(small,(2,2))
    relief.quantize(256,dither=Image.Dither.NONE).save(target/'surface-relief.png',optimize=True)
    fallen.thumbnail((300,165),FILTER)
    fallen.save(target/'fallen.png',optimize=True)
    manifest=dict(revision='chainwell-'+name+('-v2' if name=='archer' else '-v1'),image='whole-body.png',
                  frameWidth=256,frameHeight=256,origin=[128,245],columns=8,directions=directions,
                  steadyFrames=True,alphaThreshold=.025,camera=dict(worldUnitsPerPixel=.00935),
                  relief=dict(image='surface-relief.png',regions={'whole-body':[2,2,*small.size]},sheen=.63),
                  fallen=dict(image='fallen.png',width=2.2,duration=.76,impact=.67,roll=1.12,tuck=.23),
                  perFrameRects=rects,perFrameOrigins=origins,actions=actions)
    lines=['  '+json.dumps(key)+': '+json.dumps(value,separators=(',',':')) for key,value in manifest.items()]
    (target/'manifest.json').write_text('{\n'+',\n'.join(lines)+'\n}\n',encoding='utf8')
    return sprites('archer',16)[0] if name=='archer' else attack[0]


def portrait(guards):
    # Retain the project's original circular filigree; replace its contents.
    dest=TARGET/'portrait.png'
    ring=Image.open(dest).convert('RGBA')
    content=Image.new('RGBA',(576,576),(40,30,24,255))
    for name,cx,top,height in [('mage',150,88,610),('archer',420,83,605),('warrior',280,175,733)]:
        sprite=guards[name]
        width=round(sprite.width*height/sprite.height)
        content.alpha_composite(sprite.resize((width,height),FILTER),(cx-width//2,top))
    mask=Image.new('L',ring.size)
    ImageDraw.Draw(mask).ellipse((10,10,133,133),fill=255)
    ring.paste(content.resize(ring.size,FILTER),(0,0),mask)
    ring.save(dest,optimize=True)


if __name__=='__main__':
    portrait({name:export(name,body) for name,body in zip(['warrior','archer','mage'],sprites('fallen',3))})

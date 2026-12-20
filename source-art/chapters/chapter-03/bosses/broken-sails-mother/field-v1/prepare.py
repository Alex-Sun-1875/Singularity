"""Rebuild the eight-direction actor using the common relief and mirrored atlas tools."""
import json
from pathlib import Path
import runpy
import tempfile
import uuid

import numpy as np
from PIL import Image
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[6] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
COCOS = ROOT / 'src/cocos'
NAME = 'chapters/chapter-03/bosses/broken-sails-mother'
OUT = COCOS / 'assets/resources' / NAME / 'appearance'
VIEWS = ['down','downleft','left','upleft','up','upright','right','downright']
# Torso positions as fractions of the cropped sprite. Don't centre a planted
# body on the end of a moving arm. Columns 0..3 whip, 4..7 tide, 8..11 drift.
CENTRES = [
 [.50,.50,.50,.50,.56,.52,.50,.50,.50,.50,.50,.50],
 [.52,.57,.52,.60,.56,.58,.57,.57,.54,.55,.54,.57],
 [.60,.62,.58,.65,.60,.62,.62,.63,.60,.62,.61,.62],
 [.57,.59,.57,.61,.59,.60,.60,.60,.58,.58,.59,.58],
 [.5]*12,
]
DEPTH = [.69,.72,.78,.78,.76]
DENSITY = .58

def poses(path):
    image = Image.open(path).convert('RGBA')
    assert image.size == (1122,1402)
    for top,bottom in zip([0,278,552,808,1072],[278,552,808,1072,1402]):
        strip = np.array(image.crop((0,top,image.width,bottom)))
        mask = strip[:,:,3]
        # The gutters in the hand-painted turns are not equally spaced.
        xs = [0]
        for expected in (280,557,827):
            lo,hi = expected-28,expected+26
            edges = (mask[:,lo:hi] > 80).sum(axis=0)
            xs.append(int(lo+np.argmin(edges + .05*np.abs(np.arange(lo,hi)-expected))))
        xs.append(image.width)
        row = []
        for left,right in zip(xs,xs[1:]):
            a = strip[:,left:right].copy()
            a[a[:,:,3]<44] = 0
            # Suppress traces of the source matte without losing the cup rims.
            rgba = Image.fromarray(a)
            im = rgba.crop(rgba.getchannel('A').point(lambda v:255 if v>108 else 0).getbbox())
            row.append(im.resize(tuple(round(k*DENSITY) for k in im.size),Image.Resampling.LANCZOS))
        yield row

def sheet():
    art = [list(poses(HERE/(name+'.png'))) for name in ('whip','tide','drift')]
    atlas = Image.new('RGBA',(12*200,8*180))
    rects,origins,bounds = [],[],[]
    for i,view in enumerate([0,1,2,3,4,3,2,1]):
        for j,img in enumerate(sum((src[view] for src in art),[])):
            w,h = img.size
            assert w<=188 and h<=168
            cx = round(w*CENTRES[view][j])
            if i>4:
                img,cx = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT),w-cx
            # The front arms rise above a stationary shell, not into the floor.
            cy = round(h*DEPTH[view])
            if j in (2,4,10):
                cy += round((h-art[0][view][0].height)*(1-DEPTH[view]))
            if j==3 and view==0: cy -= 6
            x,y = j*200,i*180
            atlas.paste(img,(x+6,y+6))
            rects.append([x,y,w+12,h+12])
            origins.append([cx+6,cy+6])
            bounds.append([6,6,6+w,6+h])
    return atlas,dict(perFrameRects=rects,perFrameOrigins=origins,alphaBounds=bounds)

def actions():
    # .50 is the live attack event and .78 is the handoff, before recovery.
    # Each linked clip starts on the preceding contact frame.
    def stroke(frames,times):
        assert len(frames)==len(times)
        return dict(frameIndices=frames,phaseStarts=times,bossPhaseAnchors=[.5,.78],
                    bossHoldFacingOnRecovery=True,loop=False)
    return dict(
        idle=dict(frameIndices=[0,0,8,0],fps=2),
        walk=dict(frameIndices=[1,0,8,9],loop=True,strideMetres=1.9,nominalSpeedMetresPerSecond=3.16),
        hit=dict(frameIndices=[10,9,0],fps=10),
        death=dict(frameIndices=[10,10,9,11,11],fps=6),
        attack_sword=stroke([0,9,2,3,9,0],[0,.095,.25,.5,.84,.94]),
        reef=stroke([0,8,4,5,9,0],[0,.1,.23,.5,.845,.955]),
        reef_return=stroke([3,4,5,9,0],[0,.115,.5,.845,.955]),
        drop_return=stroke([5,9,2,3,9,0],[0,.09,.24,.5,.84,.94]),
        spell=stroke([0,9,6,7,8,0],[0,.1,.235,.5,.84,.95]),
        tide=stroke([0,2,6,7,9,0],[0,.09,.27,.5,.84,.95]),
        tide_return=stroke([7,2,3,9,0],[0,.135,.5,.84,.94]),
        gather_return=stroke([7,9,6,7,8,0],[0,.08,.2,.5,.84,.95]),
    )

def install():
    OUT.mkdir(parents=True,exist_ok=True)
    atlas,layout = sheet()
    bake = runpy.run_path(str(ROOT/'source-art/encounters/enemy-relief/bake.py'))['bake']
    surface = bake(atlas)
    padded = Image.new('RGB',(surface.width+4,surface.height+4),(128,128,0))
    padded.paste(surface,(2,2))
    padded.quantize(256,dither=Image.Dither.NONE).save(OUT/'surface-relief.png',optimize=True)
    manifest = dict(revision='sails-field-v1',image='sails.png',frameWidth=200,frameHeight=180,
                    origin=layout['perFrameOrigins'][0],columns=12,directions=VIEWS,
                    steadyFrames=True,alphaThreshold=.04,
                    camera=dict(worldUnitsPerPixel=.024,projectedFootprint=True),
                    relief=dict(image='surface-relief.png',regions=dict(sails=[2,2,*surface.size]),sheen=.64),
                    **layout,actions=actions())
    # Use an intermediate logical sheet. Only deduplicated sprites ship.
    pack = runpy.run_path(str(COCOS/'tools/pack-boss-atlases.py'))['pack']
    with tempfile.TemporaryDirectory(dir=ART_OUT) as scratch:
        folder=Path(scratch)
        atlas.save(folder/'sails.png')
        lines=['  '+json.dumps(k)+': '+json.dumps(v,separators=(',',':')) for k,v in manifest.items()]
        (folder/'manifest.json').write_text('{\n'+',\n'.join(lines)+'\n}\n')
        result=pack(folder,True,True,True)
        print(result)
        assert len(result['packedPages'])==1 and result['mirroredReuses']>=36
        for name in ['manifest.json','packed-01.png']:
            (OUT/name).write_bytes((folder/name).read_bytes())
    # Preserve Cocos import settings and use stable per-path UUIDs.
    for base in ('resources','scripts'):
        dest = COCOS/'assets'/base/NAME
        template = dest.parent/'tide-gargoyle'
        names = ('','/appearance','/appearance/manifest.json','/appearance/packed-01.png','/appearance/surface-relief.png') if base=='resources' else ('','/data','/data/BrokenSailsMother.ts')
        for name in names:
            target=Path(str(dest)+name+'.meta')
            if target.exists(): continue
            pattern=Path(str(template)+name.replace('BrokenSailsMother','Nailos')+'.meta').read_text()
            stable=str(uuid.uuid5(uuid.NAMESPACE_URL,'singularity/'+target.relative_to(COCOS).as_posix()))
            target.write_text(pattern.replace(json.loads(pattern)['uuid'],stable))

if __name__=='__main__':
    install()

"""Register the six four-view sheets to the existing commander's planted feet."""
import json
import sys
from pathlib import Path
import uuid

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
DST = ROOT/'src/cocos/assets/resources/chapters/chapter-03/bosses/ash-tide-commander/appearance'
sys.path[:0] = [str(ROOT/'tools/design'), str(ROOT/'source-art/encounters/enemy-relief')]
from boss_palette import match_palette
from bake import install

sheet = {f.stem: Image.open(f).convert('RGBA') for f in HERE.glob('*.png')}
base = Image.open(DST/'whole-body.png').convert('RGBA')
path = DST/'manifest.json'
data = json.loads(path.read_text())
# Reuse the seven original views for travel. The missing front left view
# previously used the front pose at the sector boundary.
views = [('cardinal',0),('cardinal',1),('diagonal',1),('cardinal',2),
         ('diagonal',2),('cardinal',3),('diagonal',3),('diagonal',0)]
stride = data['columns']
old = [slice(d*stride,d*stride+4) for d in [0,1,2,3,4,5,6,0]]
rects, origins = data['perFrameRects'], data['perFrameOrigins']
data.update(columns=16,revision='ash-wuxia-v2',directions=data['directions'][:7]+['downleft'],
            perFrameRects=[],perFrameOrigins=[],frameSockets={'cutTip':[], 'palm':[]})
# Source-pixel anchors, before crop. Release poses for the first blade, rising
# cut, then open palm. Never locate a contact from the transparent cell edge.
tips = [(688,133),(634,461),(625,444),(911,711),(914,711),(929,1050),(920,1050),(105,149)]
low = [(509,266),(321,579),(299,531),(611,868),(631,833),(619,1188),(620,1165),(305,250)]
high = [(657,25),(656,343),(914,335),(904,643),(924,646),(912,962),(916,955),(657,30)]
palms = [(1197,132),None,(962,421),None,(1210,732),(1225,1053),(1197,1101),None]
# A handful of palm strikes looked the wrong way. Use the actor's own
# outward-palm pose at that angle. The rear and left gathers face NW.
fallback = {(1,15),(3,15),(7,15)}
scales=[]
to_pack=[]
for direction,(name,index) in enumerate(views):
    records = old[direction]
    bx,by,bw,bh = rects[records.start]
    rest = base.crop((bx,by,bx+bw,by+bh))
    for i in range(16):
        tip = palm = None
        frame_index = len(scales)
        if i<4 or (direction,i) in fallback:
            original=records.start + min(i,3)
            rect=rects[original]
            data['perFrameRects'].append(rect)
            data['perFrameOrigins'].append(origins[original])
            if i==15:
                palm = [6 if direction==1 else rect[2]-7,28]
                x,y,w,h=rect
                to_pack.append((frame_index,base.crop((x,y,x+w,y+h))))
            scales.append(1)
        else:
            prefix = ('','return-','palm-')[i//4-1]
            row=index
            source=prefix+name
            if i==14 and direction in (1,3):
                source='palm-diagonal'
                row=1
            src=sheet[source]
            # Cut at the measured gutters. Extended hands and boots
            # cross the nominal grid, notably on the left-facing sidestep.
            col=i%4
            left=[0,313,625,940,1254]
            top=[0,313,626,940,1254]
            if prefix=='return-':
                left[1]=293 if source=='return-diagonal' and row==0 else (289 if source=='return-diagonal' and row==1 else 312)
                left[2]=640
                top[1]=325 if col==0 else 315
            if prefix=='palm-':
                left[1]=328
                if col==2:
                    top=[0,308,621,935,1254]
            if source=='diagonal' and row==1:left[2]=614
            x0,y0=left[col],top[row]
            im=src.crop((x0,y0,left[col+1],top[row+1]))
            alpha=np.array(im.getchannel('A'))
            alpha[alpha<34]=0
            alpha[alpha>240]=255
            im.putalpha(Image.fromarray(alpha))
            # Ignore detached antialias specks in the gutter.
            mask=alpha>110
            xx=np.flatnonzero(mask.sum(axis=0)>2)
            yy=np.flatnonzero(mask.sum(axis=1)>2)
            crop=(max(0,xx[0]-1),max(0,yy[0]-1),min(im.width,xx[-1]+2),min(im.height,yy[-1]+2))
            im=im.crop(tuple(map(int,crop)))
            x0+=crop[0]
            y0+=crop[1]
            yy,xx=np.where(np.asarray(im)[:,:,3]>120)
            soles=xx[yy>yy.max()-28]
            foot=(soles.min()+soles.max()+1)/2
            # Keep the feet at their shared stance as an arm crosses the body.
            if row==0 and i in (8,9,12):
                foot=(460 if col==1 else 157)-x0
            scale=.42
            resized=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
            frame=match_palette(resized,(rest,),strength=.84)
            w,h=frame.size
            data['perFrameOrigins'].append([round(float(foot)*w/im.width,2),round(float(yy.max()-2)*h/im.height,2)])
            data['perFrameRects'].append(None)
            scales.append(round((.54 if i<12 else .55)/scale,5))
            def point(p):
                return [round(float(np.clip((p[0]-x0)*w/im.width,0,w)),2),
                        round(float(np.clip((p[1]-y0)*h/im.height,0,h)),2)]
            if i in (6,9,10):
                tip=point({6:tips,9:low,10:high}[i][direction])
            if i==15:
                palm=point(palms[direction])
            to_pack.append((frame_index,frame))
        data['frameSockets']['cutTip'].append(tip)
        data['frameSockets']['palm'].append(palm)

# Pack tall poses together, retaining two-pixel gutters.
atlas=Image.new('RGBA',(1120,1536))
x=y=row=used=0
for index,frame in sorted(to_pack,key=lambda e:-e[1].height):
    w,h=frame.size
    if x+w+4>atlas.width:
        y+=row
        x=row=0
    data['perFrameRects'][index]=[x+2,y+2,w,h]
    atlas.paste(frame,(x+2,y+2))
    x+=w+4
    row=max(row,h+4)
    used=max(used,x)
assert y+row<=atlas.height
atlas.crop((0,0,used,y+row)).save(DST/'cleaver.png',optimize=True)
template = (DST/'whole-body.png.meta').read_text()
guid = str(uuid.uuid5(uuid.NAMESPACE_URL,'sword-and-fire/ash-tide-commander/cleaver'))
(DST/'cleaver.png.meta').write_text(template.replace(json.loads(template)['uuid'],guid).replace('whole-body','cleaver'))

def stroke(indices,times):
    return dict(frames=len(indices),frameImages=['cleaver.png' if i>=4 else 'whole-body.png' for i in indices],
                frameIndices=indices,phaseStarts=times,bossPhaseAnchors=[.5,.78],bossHoldFacingOnRecovery=True)

# A release is always at .50. Hold the finishing pose at .78 for the handoff.
actions=data['actions']
actions['attack_sword']=stroke([11,4,5,6,7,8,11,0],[0,.14,.36,.50,.61,.825,.89,.96])
actions['ash_return']=stroke([7,8,9,6,10,11,0],[0,.115,.50,.57,.65,.85,.965])
actions['ash_strip']=stroke([7,12,13,14,15,13,0],[0,.06,.23,.39,.50,.83,.96])
actions['spell']=stroke([13,14,15,13,0],[0,.25,.5,.84,.96])
actions['ash_mark']=stroke([15,12,13,14,15,13,0],[0,.055,.205,.365,.50,.83,.96])
actions['ash_chain']=stroke([15,13,14,15,13,0],[0,.08,.28,.50,.84,.96])
data['frameScaleFactors']={'cleaver':scales}
data.pop('relief',None)
output = json.dumps(data,indent=2)
for key in ('perFrameRects','perFrameOrigins'):
    block = json.dumps(data[key],indent=2).replace('\n','\n  ')
    output = output.replace(block,'[\n    '+',\n    '.join(map(json.dumps,data[key]))+'\n  ]')
delim = '\r\n' if b'\r\n' in path.read_bytes() else '\n'
# The shared baker inserts the relief descriptor at the start of the file.
path.write_bytes((output+'\n').replace('\n',delim).encode())
meta = DST/'surface-relief.png.meta'
previous = meta.read_bytes()
try:
    install(path)
finally:
    meta.write_bytes(previous)
print('Registered poses',len(to_pack),'in',used,y+row)

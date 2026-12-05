"""Unwrap the approved painting's silver blade into a small scalar material map.
Read only the authored blade, estimating the local stone brightness outside its borders.
Bake the two hand checked edge traces at the same side coordinates used by the mesh.
"""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates, median_filter
import json
here=Path(__file__).resolve().parent; root=here.parents[2]
source=root/'source-art/skills/warrior-ultimate-halfmoon-concept-20261205/halfmoon.png'
image=np.array(Image.open(source).convert('L'),float)
# Average of the left and right half-traces. The coordinate origin is the image's upper left.
# The front boundary includes the pale rim, the back boundary stops at the end of the silver body.
s=np.array([0,.125,.25,.375,.50,.625,.75,.8125,.875,.9375,.96875,.984375,1])
front=np.array([243,245,252,261,277,297,328,349,372,409,432,444,463])
back=np.array([309,311,315,323,335,350,370,381,397,422,442,450,463])
fo,ba=PchipInterpolator(s,front),PchipInterpolator(s,back)
u=np.linspace(0,1,512);t=np.abs(2*u-1); x=402+848*u
# Account for the small hand-painted left-right asymmetry when sampling pigment.
raw_top=fo(t); candidates=np.arange(-5,8)[:,None]+raw_top
illum=map_coordinates(image,[candidates,np.broadcast_to(x,candidates.shape)],order=1)
peak=candidates[np.argmax(illum,axis=0),np.arange(len(x))]
shift=gaussian_filter(peak-raw_top-2.,2)
y0=raw_top+shift
y1=ba(t)+shift
v=np.linspace(0,1,128)[:,None]
y=y0+(y1-y0)*v
base=np.median([map_coordinates(image,[y1+offset,x],order=1) for offset in range(5,12)],axis=0)
base=median_filter(base,17)
luma=map_coordinates(image,[y,np.broadcast_to(x,y.shape)],order=1)
density=np.clip((luma-base)/(250-base),0,1)
# Keep slow variation and long fine fibres; no stones, cast shadow, or colour from the floor.
density=.65*gaussian_filter(density,(.8,2))+.35*gaussian_filter(density,(1.2,7))
pix=np.uint8(np.round(np.clip(density,0,1)*255))
tex=root/'src/cocos/assets/resources/vfx/production/warrior-ultimate-flow-v38.png'
Image.fromarray(pix).convert('RGB').save(tex,optimize=True)
grid=np.linspace(0,1,33)
sample=lambda a:list(np.round(a,1))
trace={'source':str(source.relative_to(root)),'widthPixels':848,'heroHeightPixels':369,'tipY':463,'sideFraction':s.tolist(),'frontY':front.tolist(),'backY':back.tolist(),'rise':sample(463-fo(grid)),'depth':sample(ba(grid)-fo(grid))}
(here/'reference-trace.json').write_text(json.dumps(trace,indent=2)+'\n',encoding='utf8')

from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import numpy as np, json
from scipy.ndimage import label
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

here=Path(__file__).resolve().parent;root=here.parents[2]
ref=Image.open(root/'source-art/skills/warrior-ultimate-halfmoon-concept-20261205/halfmoon.png').convert('RGB')
def measure(raw):
    base=Image.open(raw/'010.png').convert('L')
    active=Image.open(raw/'072.png').convert('RGB')
    box=(528,310,940,446);x0,y0,x1,y1=box
    diff=np.asarray(active.convert('L').crop(box),int)-np.asarray(base.crop(box),int)
    # Positive luma change from the stationary training floor; exclude disconnected effects.
    lab,_=label(diff>18,structure=np.ones((3,3)));counts=np.bincount(lab.ravel());counts[0]=0
    yy,xx=np.where(lab==counts.argmax());xx,yy=xx+x0,yy+y0;lo,hi=int(xx.min()),int(xx.max())
    xm=(lo+hi)/2;y_left=np.median(yy[xx==lo]);y_right=np.median(yy[xx==hi])
    # Measure the body in individual columns; a moving texture can shift the last visible pixel.
    top=np.median([yy[xx==x].min() for x in range(round(xm)-4,round(xm)+5)])
    thick=np.median([np.ptp(yy[xx==x])+1 for x in range(round(xm)-4,round(xm)+5)])
    chord=(y_left+y_right)/2;span=hi-lo;depth=chord-top
    return active, (xm,float(top)),dict(tipSpanPx=span,depthPx=float(depth),bodyPx=float(thick),heroPx=122,spanInHeroHeights=round(span/122,2),depthFraction=round(float(depth/span),3),bodyFraction=round(float(thick/span),3))
old,oc,om=measure(art_work.path('halfmoon-training-20261205-front'));new,nc,nm=measure(art_work.path('halfmoon-refit-range-front'))
rm=dict(tipSpanPx=848,depthPx=220,bodyPx=66,heroPx=369,spanInHeroHeights=round(848/369,2),depthFraction=round(220/848,3),bodyFraction=round(66/848,3))
data={'method':'Reference traced at painted outer and inner edges. Web frame 72 of each identical camera, luma increase >18/255 from frame 10. One connected crescent. Head to rear boot in pose reference or standing Web frame 94; character size is approximate.','reference':rm,'previous':om,'updated':nm}
(here/'screen-measurements.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
W,H=1112,245;board=Image.new('RGB',(W,H),'#202624');d=ImageDraw.Draw(board)
font=lambda n:ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',n)
bold=lambda n:ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',n)
d.text((20,10),'破晓裁决  /  半月轮廓对照',font=bold(23),fill='#f4f3ee')
d.text((W-22,21),'各图按相同人物高度缩放',anchor='ra',font=font(14),fill='#b3c3b9')
for i,(title,im,(cx,cy),m) in enumerate([('确认稿',ref,(826,243),rm),('调整前 · 靶场',old,oc,om),('调整后 · 靶场',new,nc,nm)]):
    x=18+i*365; y=75;w,h=347,108;sc=105/m['heroPx']
    d.text((x,47),title,font=bold(17),fill='#d9d7ce' if i<2 else '#e9cca0')
    patch=im.transform((w,h),Image.Transform.AFFINE,(1/sc,0,cx-w/2/sc,0,1/sc,cy-20/sc),resample=Image.Resampling.BICUBIC)
    board.paste(patch,(x,y));d.rectangle((x-1,y-1,x+w,y+h),outline='#56635e')
    d.text((x,192),f"跨度 ≈ {m['spanInHeroHeights']:.1f} 个身高",font=font(16),fill='#f3f3e9')
    d.text((x,218),f"弧深 / 跨度 ≈ {m['depthFraction']:.0%}     刀身厚 / 跨度 ≈ {m['bodyFraction']:.0%}",font=font(14),fill='#c1cfc5')
board.save(ART_OUT/'comparison.png')
print(json.dumps(data,ensure_ascii=False))

"""Prepare display-only bounds for the worn hand slots from the approved game artwork."""
from pathlib import Path
import json, math
from PIL import Image
import numpy as np
ROOT=Path(__file__).resolve().parents[3]
RES=ROOT/'src/cocos/assets/resources'
# The reference shield has an opaque, off-centre crop in v5. Recover the complete
# shape from its original plate, subtract the local brown ground and centre it.
plate=Image.open(ROOT/'source-art/ui/equipment-profession-points-v1/01-equipment-current.png').convert('RGB')
src=np.asarray(plate.crop((422,597,482,665)),dtype=float)
base=np.median(src[:,[0,-1],0],axis=1)[:,None]
alpha=np.uint8(np.clip((src[:,:,0]-base-4)/51,0,1)*255)
mask=Image.fromarray(alpha);bounds=mask.point(lambda a:255 if a>20 else 0).getbbox()
mask=mask.crop(bounds);side=max(mask.size)+4;shield=Image.new('RGBA',(side,side))
ink=Image.new('RGBA',mask.size,(93,68,45,0));ink.putalpha(mask)
shield.paste(ink,((side-mask.width)//2,(side-mask.height)//2))
shield.save(RES/'ui/quiet-bronze/prep-empty-offhand-v6.png')

index=RES/'equipment/campaign-v1/index.json';data=json.loads(index.read_bytes())
weapons='W03 W06 W09 W10 W12 W13 W14 DR2-03 DR3-03 DR4-03 DU1-04 DU2-04 DE02 DE05 DE06'.split()
offhands='DE07 DE08 W16'.split()
for id in weapons+offhands:
 entry=data['icons'][id];im=Image.open(RES/(entry['resource']+'.png')).convert('RGBA')
 x,y,w,h=entry['rect'];a=np.array(im.getchannel('A').crop((x,y,x+w,y+h)))
 yy,xx=np.nonzero(a>20);x0=max(0,int(xx.min())-2);y0=max(0,int(yy.min())-2);x1=min(w,int(xx.max())+3);y1=min(h,int(yy.max())+3)
 _,vectors=np.linalg.eigh(np.cov([xx,-yy],aweights=a[yy,xx].astype(float)))
 dx,dy=vectors[:,-1];axis=(math.degrees(math.atan2(dy,dx))+90)%180-90
 tilt=round((45-axis+90)%180-90) if id in weapons and not 28<=abs(axis)<=62 else 0
 entry['slotIcon']={'rect':[x+x0,y+y0,x1-x0,y1-y0],'tilt':tilt}
index.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')

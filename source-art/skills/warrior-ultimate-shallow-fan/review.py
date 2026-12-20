"""Compare the real first unobstructed wave against the archived middle-panel game frame."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
from scipy.ndimage import label
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

out=Path(__file__).resolve().parent;root=out.parents[2];tmp=art_work.path()
old=tmp/'halfmoon-training-20261205-front';new=tmp/'halfmoon-shallow-fan-range-front'
read=lambda p:Image.open(p).convert('RGB')
box=(530,323,940,445)
def wave(a,base):
 signal=np.array(a.convert('L'),int)-np.array(base.convert('L'),int)
 ids,_=label(signal>18,structure=np.ones((3,3)));counts=np.bincount(ids.ravel());counts[0]=0
 y,x=np.where(ids==counts.argmax());lo,hi=x.min(),x.max();mid=round((lo+hi)/2); span=int(hi-lo)
 top=np.median([y[x==i].min() for i in range(mid-4,mid+5)])
 depth=(np.median(y[x==lo])+np.median(y[x==hi]))/2-top
 thick=np.median([np.ptp(y[x==i])+1 for i in range(mid-4,mid+5)])
 return a,dict(tipSpan=span,depthOverSpan=round(float(depth/span),3),bodyOverSpan=round(float(thick/span),3))
def originals():
 for i in ('010','072'):
  crop=out/('baseline-'+i+'.png')
  if not crop.exists(): read(old/(i+'.png')).crop(box).save(crop)
 return [read(out/('baseline-'+i+'.png')) for i in ('072','010')]
a,m=wave(*originals());b,n=wave(*[read(new/(i+'.png')).crop(box) for i in ('072','010')]);print('middle panel',m,'restored',n)
assert abs(n['tipSpan']/m['tipSpan']-1)<.045 and abs(n['depthOverSpan']-m['depthOverSpan'])<.022 and abs(n['bodyOverSpan']-m['bodyOverSpan'])<.013
coords=json.loads((new/'frames.json').read_text('utf8'))[72]['section']
luma=lambda i:np.array(read(new/(i+'.png')).convert('L'),int)
signal=luma('072')-luma('010')
falloff=[round(float(np.median([signal[y,x] for x,y in pts])),1) for pts in coords]
print('front, middle, rear luma above floor',falloff)
assert falloff[0]>falloff[1]>falloff[2],falloff
(out/'silhouette.json').write_text(json.dumps({'frame':72,'comparison':'identical fixed training camera, original raster pixels, floor luma delta >18','middlePanel':m,'restored':n,'depthAcrossBlade':[.20,.45,.82],'lumaAboveFloor':falloff},indent=2)+'\n','utf8')
im=Image.new('RGB',(860,183),'#232a27');d=ImageDraw.Draw(im);font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',18)
for i,(img,title) in enumerate([(a,'对照图中栏 · 原靶场画面'),(b,'本次实录 · 恢复后')]):
 x=12+428*i;d.text((x,13),title,font=font,fill='#e3e1d6');im.paste(img,(x,48));d.rectangle((x-1,47,x+410,170),outline='#53605a')
im.save(out/'middle-vs-restored.png')
read(new/'094.png').resize((844,390),Image.Resampling.LANCZOS).save(out/'three-waves.png')

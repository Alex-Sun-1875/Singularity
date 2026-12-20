from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,numpy as np
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

here=Path(__file__).resolve().parent;root=here.parents[2]
raw=art_work.path('halfmoon-fan-range-front');before=art_work.path('halfmoon-refit-range-front')
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
metrics=read(raw/'frames.json'); report=read(here/'training.json')
im=lambda f:Image.open(f).convert('RGB')
light=lambda f:np.array(im(f).convert('L'),int)
diff=light(raw/'072.png')-light(raw/'010.png')
groups=metrics[72]['section']
signal=[round(float(np.median([diff[y,x] for x,y in pts])),1) for pts in groups]
print('front/middle/rear luma increase',signal)
assert signal[0]>signal[1]>signal[2] and signal[0]-signal[2]>30,signal
trio=[w['metres'] for w in report['trioAtFrame94']];print('real far/mid/near width',trio)
p=im(raw/'094.png').resize((844,390),Image.Resampling.LANCZOS);p.save(ART_OUT/'three-waves.png')
canvas=Image.new('RGB',(1000,319),'#242a28');d=ImageDraw.Draw(canvas)
font=lambda n:ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',n)
bold=lambda n:ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',n)
d.text((16,8),'满级破晓裁决  /  三波同屏',font=bold(21),fill='#f3efe6')
for i,(frame,title) in enumerate([(before/'094.png','调整前 · 三波等宽'),(raw/'094.png','调整后 · 远处逐渐展开')]):
    x=16+494*i; d.text((x,47),title,font=bold(16),fill='#c8d5cc' if i==0 else '#f0d5a4')
    panel=im(frame).crop((380,98,1110,627)).resize((378,274),Image.Resampling.LANCZOS)
    # Fit identical battlefield crops into both frames, preserving aspect.
    panel.thumbnail((470,216),Image.Resampling.LANCZOS);px=x+(470-panel.width)//2
    d.rectangle((x,73,x+469,290),fill='#28302e');canvas.paste(panel,(px,74))
    d.rectangle((x,73,x+469,290),outline='#46564f')
d.text((18,294),'同一靶场、同一机位、同一释放帧',font=font(13),fill='#b4bfb8')
d.text((512,294),f'同帧跨度    近 {trio[2]:.1f} 米    中 {trio[1]:.1f} 米    远 {trio[0]:.1f} 米',font=font(13),fill='#e9e2d3')
canvas.save(ART_OUT/'comparison.png')
(here/'visual-check.json').write_text(json.dumps({'sampleFrame':72,'baselineFrame':10,'unit':'median 8-bit luma difference from stationary floor at 9 symmetric points per sample','depthAcrossBlade':[.08,.45,.82],'lumaIncrease':signal,'threeWavesAtFrame94':report['trioAtFrame94']},indent=2)+'\n','utf8')

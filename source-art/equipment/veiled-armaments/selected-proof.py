"""Lay out captures of the in-game player. Only crop and resize the camera frames."""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

root=Path(__file__).resolve().parents[3]
tmp=art_work.directory('court-four-live')
dest=art_work.directory('source-art/equipment/selected-in-game')
dest.mkdir(parents=True,exist_ok=True)
report=json.loads((tmp/'runtime.json').read_text())
atlas=Image.open(root/'src/cocos/assets/resources/equipment/v3/field-kit-icons.png').convert('RGBA')
sheet=Image.new('RGB',(1920,1294),'#16191c')
d=ImageDraw.Draw(sheet)
def font(sz,bold=False):
 return ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if bold else 'msyh.ttc'),sz)
d.text((50,27),'四件武器实装预览',font=font(45,True),fill='#f5eee1')
d.text((52,95),'剑与火   /   Cocos 游戏实拍',font=font(22),fill='#b7b6ac')
labels=[('L01','风暴王的遗嘱','传奇剑'),('DG_A03','王庭的逐星','弓'),('DG_A04','王庭的余烬','火杖'),('DG_A05','王庭的惊雷','雷杖')]
for i,(id,name,kind) in enumerate(labels):
 x=42+(i%2)*928;y=150+(i//2)*558; bg='#202126'
 d.rounded_rectangle((x,y,x+908,y+537),8,fill=bg,outline='#404243',width=2)
 d.text((x+27,y+19),name,font=font(33,True),fill='#eee6d6')
 d.text((x+879,y+29),kind,font=font(21),anchor='rt',fill='#bba684')
 d.line((x+26,y+80,x+880,y+80),fill='#464646')
 for cx,t in [(114,'装备图标'),(435,'手持'),(747,'背负')]:
  d.text((x+cx,y+97),t,font=font(20),anchor='mt',fill='#d0cfc9')
 r=report['items'][id]['card'];u,v,w,h=r;icon=atlas.crop((u,v,u+w,v+h)).resize((176,176),Image.Resampling.LANCZOS)
 d.rounded_rectangle((x+25,y+215,x+205,y+395),15,fill='#191c20',outline='#54514c',width=1)
 sheet.paste(icon,(x+27,y+217),icon)
 for side,cx in [('hand',435),('back',747)]:
  im=Image.open(tmp/f'{id}-{side}.jpg').convert('RGB');a=np.asarray(im,dtype='int16')
  ys,xs=np.where((abs(a-a[0,0]).max(2)>15));assert ys.min()>4 and ys.max()<im.height-3,(id,side,'clipped')
  # Same scale for all eight poses, bottom-align the photographs at floor level.
  region=im.crop((int(xs.min())-20,10,int(xs.max())+21,760))
  region=region.resize((round(region.width*.52),390),Image.Resampling.LANCZOS)
  sheet.paste(region,(x+cx-region.width//2,y+136))
sheet.save(dest/'weapons-in-game.jpg',quality=94,subsampling=0,optimize=True)

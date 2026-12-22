"""Compose an art review from the original reference, production master and runtime icon textures."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

root=Path(__file__).resolve().parent; game=root.parents[2]/'src/cocos';res=game/'assets/resources/equipment'
ref=Image.open(root.parent/'field-kit-icons/artifact-refinement.png').convert('RGBA')
art=Image.open(root/'fitted-weapons.png').convert('RGBA')
icons=Image.open(res/'v3/field-kit-icons.png').convert('RGBA')
lookup=json.loads((game/'assets/scripts/data/equipment/EquipmentDisplayIcons.ts').read_text(encoding='utf8').split('>>=')[1].strip().rstrip(';'))
w,h=1168,610
sheet=Image.new('RGB',(w,h),'#191a1c');d=ImageDraw.Draw(sheet)
def text(x,y,s,size=17,color='#e7dfcd',bold=False):
    font=ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if bold else 'msyh.ttc'),size)
    d.text((x,y),s,font=font,fill=color)
def place(im,xy):
    sheet.paste(im,xy,im.getchannel('A') if 'A' in im.getbands() else None)
text(30,18,'菱形宝石与镶口',30,bold=True)
text(32,78,'武器原画局部',18,'#d0b88b')
centers=[(215,427),(240,397),(922,230),(556,681),(1170,680)]
labels=['参考剑的护手','风暴王的遗嘱','王庭的逐星','王庭的余烬','王庭的惊雷']
for i,((x,y),label) in enumerate(zip(centers,labels)):
    l=32+i*224;src=ref if i==0 else art
    c=src.crop((x-62,y-52,x+62,y+52)).resize((208,175),Image.Resampling.LANCZOS)
    d.rectangle((l,113,l+207,287),fill='#101011');place(c,(l,113));text(l,298,label,17)
d.line((32,340,w-34,340),fill='#494440')
text(32,355,'养成宝石',18,'#d0b88b')
for i in range(5):
    col=32+i*224;im=Image.open(root.parent/f'field-kit-icons/gem-jewels-v1/tier-{i+1}.png').convert('RGBA').resize((101,101),Image.Resampling.LANCZOS)
    place(im,(col+17,394));text(col+122,429,['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][i],23,'#b7aa95')
d.line((32,509,w-34,509),fill='#494440')
text(32,542,'48 px 装备格',17,'#d0b88b')
for i,key in enumerate(['传奇/weapon/L01','神器/weapon/DG_A03','神器/weapon/DG_A04','神器/weapon/DG_A05']):
    n=lookup[key];x=(n%4)*256;y=(n//4)*256;l=233+i*224
    icon=icons.crop((x,y,x+256,y+256)).resize((48,48),Image.Resampling.LANCZOS)
    d.rounded_rectangle((l,529,l+51,580),radius=4,fill='#151417',outline='#615b53');place(icon,(l+2,531))
sheet.save(ART_OUT/'square-jewel-review.jpg',quality=94,subsampling=0,optimize=True)

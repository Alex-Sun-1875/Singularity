from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

D=Path(__file__).resolve().parent
root=D.parents[2]/'src/cocos/assets/resources/equipment/gem-jewels-v1'
def font(n,b=False):return ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if b else 'msyh.ttc'),n)
im=Image.new('RGB',(1100,572),'#17191e');draw=ImageDraw.Draw(im)
draw.text((40,28),'宝石与镶口',font=font(33,True),fill='#ede5d8');draw.text((1058,48),'剑与火   /   装备美术',font=font(17),anchor='rm',fill='#bcb19d')
draw.line((40,90,1060,90),fill='#4a443b')
for i,n in enumerate('I II III IV V'.split()):
 g=Image.open(root/f'tier-{i+1}.png').convert('RGBA');g.thumbnail((178,178),Image.Resampling.LANCZOS);x=142+i*204;im.paste(g,(x-g.width//2,100),g);draw.text((x,290),n,font=ImageFont.truetype('C:/Windows/Fonts/georgia.ttf',20),anchor='mm',fill='#d3c2a5')
draw.line((40,320,1060,320),fill='#46433e');draw.text((44,337),'武器主石',font=font(18,True),fill='#e6dbca')
s=Image.open(D/'fitted-weapons.png').convert('RGB');w,h=s.size
for j,(x,y,box,name) in enumerate([(239,396,198,'风暴王的遗嘱'),(925,234,164,'王庭的逐星'),(554,693,145,'王庭的余烬'),(1180,695,150,'王庭的惊雷')]):
 # Coordinates refer to the 1254-square generated master; crop nothing from other cells.
 scale=w/1254;x=round(x*scale);y=round(y*scale);box=round(box*scale)
 art=s.crop((x-box//2,y-box//2,x+(box+1)//2,y+(box+1)//2)).resize((160,160),Image.Resampling.LANCZOS)
 x0=60+j*253;im.paste(art,(x0,375));draw.text((x0+80,553),name,font=font(15),anchor='mm',fill='#d7cbb6')
im.save(ART_OUT/'gem-and-inlay-review.jpg',quality=94,subsampling=0)
# Same camera scale for the four settings; full-length profiles show the grip and heel.
from PIL import ImageOps
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('cuts',D.parent/'named-weapon-studies/prepare.py');cut=module_from_spec(spec);spec.loader.exec_module(cut)
before=Image.open(D/'inlaid-weapons.png').convert('RGB');after=Image.open(D/'fitted-weapons.png').convert('RGB')
board=Image.new('RGB',(1056,650),'#191a1e');b=ImageDraw.Draw(board)
b.text((37,22),'杖首镶口与握柄',font=font(30,True),fill='#f2e8d4');b.text((1020,43),'同尺度局部对照',font=font(15),anchor='rm',fill='#c2b8a7')
labels=[('剑柄参照',after,239,397),('上版火杖',before,561,685),('本版火杖',after,554,687),('本版雷杖',after,1170,687)]
for j,(name,src,x,y) in enumerate(labels):
 x0=34+j*252;b.text((x0+112,92),name,font=font(18),anchor='mm',fill='#dcccb5')
 tile=src.crop((x-77,y-59,x+77,y+73)).resize((224,192),Image.Resampling.LANCZOS);board.paste(tile,(x0,113))
b.line((34,331,1022,331),fill='#494643')
for j,(name,src,c) in enumerate([('上版火杖',before,0),('王庭的余烬',after,0),('王庭的惊雷',after,1)]):
 art=cut.cut(src.crop((c*627,627,(c+1)*627,1254)));art=art.rotate(-45,Image.Resampling.BICUBIC,expand=True);art=art.crop(art.getbbox());art=art.resize((704,round(704*art.height/art.width)),Image.Resampling.LANCZOS)
 cy=388+j*99;b.text((37,cy),name,font=font(19),anchor='lm',fill='#d9cdb8');board.paste(art,(206,cy-art.height//2),art)
board.save(ART_OUT/'staff-setting-comparison.jpg',quality=95,subsampling=0)

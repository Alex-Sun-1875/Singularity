"""Extract only the five metal-mounted inventory stones from the generated paint master."""
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from PIL import Image
p=Path(__file__).resolve().parent
im=Image.open(p/'square-jewel-source.png').convert('RGBA')
w,h=im.size
sheet=Image.new('RGBA',(1536,1024))
for i in range(5):
    x,y=i%3,i//3
    tile=im.crop((x*w//3,y*h//2,(x+1)*w//3,(y+1)*h//2))
    a=np.array(tile.getchannel('A'),dtype=float)
    labels,n=nd.label(a>125)
    core=nd.binary_fill_holes(labels==(np.bincount(labels.ravel())[1:].argmax()+1))
    alpha=np.where(nd.binary_erosion(core),255,
                   np.where(nd.binary_dilation(core),np.clip((a-52)*255/(245-52),0,255),0))
    tile.putalpha(Image.fromarray(np.rint(alpha).astype('uint8')))
    tile=tile.crop(tile.getbbox())
    assert .92 < tile.width/tile.height < 1.06, (i,tile.size)
    sheet.alpha_composite(tile,(x*512+(512-tile.width)//2,y*512+(512-tile.height)//2))
sheet.save(p/'gem-masters.png',optimize=True)

"""Keep the existing bow pixel-identical and register the staff stones against the sword's guard."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
from compact_settings import transplant_fittings
p=Path(__file__).resolve().parent
original=Image.open(p/'inlaid-weapons.png').convert('RGB')
fitted=Image.open(p/'staff-settings.png').convert('RGB')
assert original.size==fitted.size==(1254,1254)
# The new sculpted bezels stay intact. Resize the cut stone and innermost lip together.
for x,y,k in [(555,681,1.46),(1170,679,1.36)]:
 box=(x-55,y-55,x+56,y+56);rgb=np.asarray(fitted.crop(box));yy,xx=np.mgrid[-55:56,-55:56]
 r=np.hypot((xx-yy)/2**.5/47,(xx+yy)/2**.5/22);t=np.clip((r-.46)/.54,0,1);t=t*t*(3-2*t)
 scale=1/k+(1-1/k)*t;coords=[55+yy*scale,55+xx*scale]
 patch=np.stack([map_coordinates(rgb[:,:,i].astype(float),coords,order=3,mode='nearest') for i in range(3)],axis=-1)
 fitted.paste(Image.fromarray(np.uint8(np.clip(np.rint(patch),0,255))),box[:2])
w,h=original.size;fitted.paste(original.crop((w//2,0,w,h//2)),(w//2,0))
transplant_fittings(fitted).save(p/'fitted-weapons.png',optimize=True)

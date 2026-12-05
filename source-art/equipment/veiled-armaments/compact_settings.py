"""Fit the actual sapphire and its mitred seat from the approved sword into the existing metalwork."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
# Corners of the metal lip around the sapphire on the original 1254 px painting.
SOURCE_CROP = (182, 394, 250, 462)
LIP = [(194,410),(240,399),(237,446),(188,454)]
# Centre, local scale, rotation in screen coordinates, stone colour, mount metal.
FITTINGS = [
    ((240,397), .90, 0, 'blue', 'silver'),  # guard
    ((76,570), .62, 0, 'blue', 'silver'),  # pommel
    ((922,230), .66, -20, 'blue', 'gold'),
    ((556,681), .89, 0, 'red', 'pale gold'),
    ((1170,680), .87, 0, 'blue', 'silver'),
]

def transplant_fittings(sheet):
    ref=Image.open(HERE.parent/'field-kit-icons/artifact-refinement.png').convert('RGB')
    source=ref.crop(SOURCE_CROP)
    ox,oy=SOURCE_CROP[:2]
    mask=Image.new('L',tuple(v*4 for v in source.size))
    ImageDraw.Draw(mask).polygon([((x-ox)*4,(y-oy)*4) for x,y in LIP],fill=255)
    mask=mask.resize(source.size,Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.65))
    for (cx,cy),scale,angle,stone,metal in FITTINGS:
        rgb=np.array(source,dtype=float)
        r,g,b=rgb.transpose(2,0,1)
        blue=np.clip((b-np.maximum(r,g)-3)/19,0,1)[:,:,None]
        if stone=='red':
            ruby=np.stack([b*.83, g*.35+r*.12, r*.50+b*.25],axis=-1)
            rgb=rgb+(ruby-rgb)*blue
        if metal!='silver':
            tone=np.array([1.10,.99,.77] if metal=='gold' else [1.05,1,.90])
            rgb=rgb*(1+(tone-1)*(1-blue))
        ink=Image.fromarray(np.uint8(np.clip(rgb,0,255))).convert('RGBA')
        ink.putalpha(mask)
        # Sample source coordinates in one pass. Keep the old engraved shoulders around the lip.
        theta=np.radians(angle);co,si=np.cos(theta)/scale,np.sin(theta)/scale
        x0,y0=215.0-ox,427.0-oy
        radius=42; rect=(cx-radius,cy-radius,cx+radius+1,cy+radius+1)
        under=sheet.crop(rect); center=radius
        affine=(co,si,x0-center*(co+si),-si,co,y0-center*(co-si))
        patch=ink.transform(under.size,Image.Transform.AFFINE,affine,Image.Resampling.BICUBIC)
        # Preserve the outside contour, including subpixel edge coverage. Inlay is internal.
        solid=np.asarray(under).max(2)>39
        safe=np.clip((nd.distance_transform_edt(nd.binary_fill_holes(solid))-1.5)/2,0,1)
        patch.putalpha(Image.fromarray(np.rint(np.asarray(patch.getchannel('A'))*safe).astype('uint8')))
        sheet.paste(patch,rect[:2],patch)
    return sheet

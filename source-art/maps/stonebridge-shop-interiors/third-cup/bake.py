"""Pack the inn's floor, joinery and independent cutouts. UVs in ThirdCupInn.ts."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

here = Path(__file__).resolve().parent
runtime = here.parents[3] / 'src/cocos/assets/resources/flat2d/terrain-v1'
atlas = Image.new("RGBA", (2048, 2048))
props = Image.open(here / 'props.png')
walls = Image.open(here / 'walls.png')
painting = Image.open(here / 'lamplight.png')
floor = Image.open(here / 'floor.png').convert('RGB')

# The continuous oak receives pools just under the lamps, and contact shade
# at the actual feet of counters and seats. No furniture is in the floor.
h, w = floor.height, floor.width
z, x = np.mgrid[-7:7:complex(h), -8.5:8.5:complex(w)]
surface = np.asarray(floor, dtype=float)*[1.13,1.18,1.22]
def patch(px, pz, rx, rz, shade, light=(0,0,0), power=2):
    weight = np.exp(-abs((x-px)/rx)**power-abs((z-pz)/rz)**power)[:,:,None]
    surface[:] = surface*(1-shade*weight)+weight*light

for side in [-1,1]:
    patch(8*side,0,.58,11,.45)
    patch(0,6.4*side,13,.6,.55)
    patch(side*2.05,-5.65,.62,1.4,0,(50,24,6))
    patch(side*1.87,6,.7,1.05,0,(42,18,3))
# Light caught in the blue weave, and a softer falloff on the open oak.
rug = np.exp(-((x+4.61)/2.97)**10-((z-4.08)/1.92)**10)
surface *= 1+rug[:,:,None]*[.19,.46,.56]
patch(0,-3.2,2.35,1.52,0,(14,11,10))
for px,pz,rx,rz in [(-4.64,-2.89,2.48,.78),(4.84,-3.4,2.8,.82),
                    (-5.68,4.36,1.62,1.04),(-2.89,2.59,1.3,.88),
                    (4.85,4.84,2.37,1.28),(-6.85,1.88,1.4,.7),(6.8,3.11,.62,.46)]:
    patch(px,pz,rx,rz,.69,power=4)
    patch(px+.22,pz+.28,rx*1.27,rz*1.5,.32)
for px in [3.12,4.12,6.32]:
    patch(px,-1.94,.46,.42,.69)
patch(-6.40,2.21,1.4,1.15,0,(143,66,14))
patch(-4.23,3.03,.54,1.02,0,(17,30,10))
patch(-5.62,3.9,1.09,.75,0,(60,31,9))
patch(2.93,-2.38,.66,1.28,0,(48,23,5))
patch(3.21,4.11,.94,1.26,0,(12,19,12))
patch(4.76,4.4,1.15,1.38,0,(46,25,9))
patch(-5.97,-2.14,.67,1.19,0,(53,24,6))

def put(image, x, y, w, h, pad=False):
    tile = image.convert('RGBA').resize((w,h),Image.Resampling.LANCZOS)
    if pad:
        # Opaque guard pixels keep seams clear at reduced mip levels.
        tile = Image.fromarray(np.pad(np.asarray(tile), ((5,5),(5,5),(0,0)), mode='edge'))
        x -= 5
        y -= 5
    atlas.paste(tile,(x,y))

put(Image.fromarray(np.clip(surface,0,255).astype('uint8')),8,8,1232,1016,True)
for index,rect in enumerate([(1,1,767,342),(770,1,1535,342),(1,344,767,685)]):
    put(walls.crop(rect),1256,8+index*340,784,324,True)
put(Image.new("RGB",(32,32),(10,9,14)),1800,1800,32,32,True)
put(walls.crop((771,345,1535,684)),1280,1032,760,336,True)
put(walls.crop((1,697,767,1022)),1000,1384,740,328,True)
# Keep the silhouettes separate even where the antlers approach the travellers.
for rect,target in [
        ((103,1,683,304),(8,1040,580,303)),
        ((816,0,1473,318),(608,1040,657,318)),
        ((120,305,626,621),(8,1368,506,316)),
        ((881,335,1332,637),(528,1368,451,302)),
        ((183,619,560,1022),(8,1696,316,338)),
        ((830,640,1406,994),(350,1696,548,336))]:
    tile = props.crop(rect)
    alpha = tile.getchannel('A').point(lambda a: 0 if a<45 else 255 if a>198 else a)
    tile.putalpha(alpha)
    put(tile,*target)
# Two small moveable details are traced directly from the approved painting.
def trace(rect, outline, x, y, holes=()):
    tile = painting.crop(rect)
    a = Image.new('L',tile.size)
    draw = ImageDraw.Draw(a)
    draw.polygon(outline,255)
    for hole in holes:
        draw.polygon(hole,0)
    tile.putalpha(a)
    put(tile,x,y,*tile.size)
trace((1380,690,1590,850),[(27,74),(39,54),(48,50),(118,64),(124,78),
    (124,112),(101,140),(29,124)],1016,1736)
trace((1470,411,1598,560),[(25,51),(32,40),(55,35),(75,37),(91,45),(93,56),(86,67),
    (101,134),(91,136),(82,108),(59,121),(55,145),(45,143),(45,123),(30,113),
    (25,127),(17,126),(26,79),(29,65)],1260,1740,
    [[(36,71),(48,76),(46,103),(31,98)],[(59,77),(76,71),(81,98),(58,106)]])
# Clear transparent payload while retaining a few pixels of colour bleed.
from scipy.ndimage import distance_transform_edt
pixels = np.array(atlas)
alpha = pixels[:,:,3]
distance, nearest = distance_transform_edt(alpha==0,return_indices=True)
border = (alpha==0)&(distance<=5)
pixels[border,:3] = pixels[nearest[0][border],nearest[1][border],:3]
pixels[distance>5,:3] = 0
Image.fromarray(pixels).save(runtime/'third-cup.png',optimize=True)

"""Add woven cloth and gilt in unused UV space of the body material."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
import struct, json

HERE = Path(__file__).resolve().parent
DST = HERE.parents[2] / 'src/cocos/assets/resources/actors/appearance-v3/textures'
raw = (HERE / 'original.glb').read_bytes()
size = struct.unpack_from('<I', raw, 12)[0]
glb = json.loads(raw[20:20+size])

def read(i, dtype):
    a = glb['accessors'][i]
    return np.frombuffer(raw, dtype, count=a['count'] * (2 if a['type']=='VEC2' else 1),
                         offset=28+size+glb['bufferViews'][a['bufferView']]['byteOffset'])

used = Image.new('L', (1024,1024))
for mesh in glb['meshes']:
    for part in mesh['primitives']:
        if part['material'] not in (3,4,5):
            continue
        uv = read(part['attributes']['TEXCOORD_0'], '<f4').reshape(-1,2)
        for tri in read(part['indices'], '<u2').reshape(-1,3):
            ImageDraw.Draw(used).polygon(list(map(tuple,(1024*uv[tri]).astype(int).tolist())),fill=255)
assert not used.crop((29,637,227,899)).getbbox()
# Colour, roughness and metal. Matching padding for the smaller linear maps.
inks = [
    ('501623',192,0), ('771e29',186,0), ('341220',210,0),
    ('e6b365',108,163), ('875129',138,115), ('ffda8d',95,148),
    ('202032',209,0), ('39374a',170,16), ('38202a',186,0),
    ('236075',75,58), ('64d4cf',82,80), ('b0683d',152,34)]
for file in (HERE/'original').glob('*.png'):
    im = Image.open(file)
    n = im.width//16
    y,x = np.indices((n,n))
    for i,(hexcode,rough,metal) in enumerate(inks):
        if file.stem=='cloth-burgundy':
            base = np.array(list(bytes.fromhex(hexcode)))
            tone = (1 + .12*np.sin(np.pi*(x/n)) - .14*y/n
                    + .045*np.sin(2.9*x+1.8*y) + .045*np.cos(2.7*y-1.3*x))
            patch = Image.fromarray(np.clip(tone[:,:,None] * base,0,255).astype('uint8'))
        else:
            color = (128,128,255) if file.stem=='brocade-normal' else (255,rough,metal)
            patch = Image.new('RGB',(n,n),color)
        im.paste(patch,(n//2+i%3*n,(10+i//3)*n))
    im.save(DST/file.name, optimize=True)

"""Deterministic export of approved chrome; button labels remain live Cocos UI."""
from pathlib import Path
import json
import uuid
import hashlib
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'src/cocos/assets/resources/ui/quiet-bronze'
image = Image.open(HERE / 'centered-menu-proposal-v8.png').convert('RGB')

def save(name, asset):
    path = HERE / (name+'.png')
    asset.save(path)
    data = path.read_bytes()
    (OUT / path.name).write_bytes(data)
    meta = OUT / (path.name+'.meta')
    if not meta.exists():
        template = (OUT / 'unified-gold-panel-v13.png.meta').read_text(encoding='utf-8')
        old_id = json.loads(template)['uuid']
        meta.write_text(template.replace(old_id, str(uuid.uuid4())).replace('unified-gold-panel-v13', name), encoding='utf-8')
    return {'id': name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}

exports = []
for name, box in [('start-menu-title-v8', (786, 77, 1058, 174)), ('start-menu-subtitle-v8', (823, 178, 1023, 232)), ('start-menu-rule-v8', (784, 249, 1060, 272))]:
    rgb = np.array(image.crop(box)).astype(float)
    light = rgb @ np.array([.299, .587, .114])
    warmth = (rgb[:,:,0]-rgb[:,:,2])/np.maximum(rgb[:,:,0], 1)
    alpha = np.clip((light-82)/96, 0, 1)*np.clip((warmth-.15)/.13, 0, 1)
    asset = Image.fromarray(np.dstack([rgb, np.round(alpha*255)]).astype('uint8'))
    exports.append(save(name, asset))

def cut_button(button, top, left_cap, right_cap):
    """Follow the painted metal, excluding the concept's baked backdrop and shadow."""
    h, w = button.shape[:2]
    bottom = 76
    # Cubic curves from the horizontal rim to the two tips, mirrored vertically.
    # Integrate fractional pixel coverage across each row without a blur halo.
    samples = 16
    t = np.linspace(0, 1, 256)
    basis = np.column_stack(((1-t)**3, 3*t*(1-t)**2, 3*t*t*(1-t), t**3))
    depth = basis @ [0, 0, .5, 1]
    y = (np.arange(h*samples)+.5)/samples
    v = 1 - np.abs(2*y-top-bottom)/(bottom-top)
    left = np.interp(v, depth, basis @ left_cap)
    right = w - np.interp(v, depth, basis @ right_cap)
    x = np.arange(w)
    coverage = np.minimum(x+1, right[:, None]) - np.maximum(x, left[:, None])
    coverage[v < 0] = 0
    alpha = coverage.clip(0, 1).reshape(h, samples, w).mean(axis=1)

    # Bleed clean gold into the transparent gutter for linear texture filtering.
    # Source pixels on the transition already contain dark background colour.
    rows = np.arange(h).clip(top, bottom-1)
    solid = alpha[rows] == 1
    first = solid.argmax(axis=1) + 1
    last = w - 2 - solid[:, ::-1].argmax(axis=1)
    rgb = button[rows[:, None], x.clip(first[:, None], last[:, None])]
    return Image.fromarray(np.dstack([rgb, np.round(alpha*255)]).astype('uint8'))

# The two strips in the original painting differ by one row at the top.
for name, box, top, left_cap, right_cap in [
    ('start-menu-primary-v8', (706, 294, 1140, 376), 5, (32, 23.25, 12.5, 5.25), (33.75, 23.75, 14, 6.75)),
    ('start-menu-secondary-v8', (706, 402, 1140, 484), 6, (31.5, 23.25, 13.25, 5.5), (33, 24.75, 14.25, 7)),
]:
    button = np.array(image.crop(box)).astype(float)
    h,w = button.shape[:2]
    # Unlettered strips on both sides preserve the native vertical material
    # profile. Interpolate only the caption area, retaining all original rims.
    left = np.median(button[:, 70:90], axis=1)
    right = np.median(button[:, w-90:w-70], axis=1)
    for x in range(96, w-96):
        t = (x-96)/(w-193)
        blend_x = min(1, (x-96)/32, (w-97-x)/32)
        blend_y = np.minimum(1, np.minimum(np.arange(58)/4, np.arange(57,-1,-1)/4))[:,None]
        blend = blend_x*blend_y
        material = left[12:70]*(1-t)+right[12:70]*t
        button[12:70, x] = button[12:70, x]*(1-blend)+material*blend
    exports.append(save(name, cut_button(button, top, left_cap, right_cap)))

(HERE / 'exports.json').write_text(json.dumps({'source':'centered-menu-proposal-v8.png','method':'Local Pillow/NumPy crop, curved button alpha with gold edge bleed and caption-area interpolation.','buttonSourceSize':[434,82],'nineSliceInsets':[54,54,12,12],'exports':exports,'exportBytes':sum(x['bytes'] for x in exports)},indent=2)+'\n',encoding='utf-8')

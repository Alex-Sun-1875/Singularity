"""Bake the painted HUD liner and two gold lips into shadow-free 4x nine-slices."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'antique-gold'))
from antique_gold import GROOVE, SHADE, INNER, BODY, METAL, CREST

ART = Path(__file__).resolve().parents[3] / 'src/cocos/assets/resources/ui/quiet-bronze'
SAMPLES = 4


def build(name, width, height, radius, layers):
    # Only the centre is needed. The old baked black rails are outside this crop.
    source = Image.open(ART / 'double-gold-inset-v6.png').convert('RGB')
    liner = source.crop((48, 48, 464, 464)).resize((width, height), Image.Resampling.LANCZOS)
    y, x = (np.indices((height * SAMPLES, width * SAMPLES)) + .5) / SAMPLES
    qx, qy = abs(x-width/2)-(width/2-radius), abs(y-height/2)-(height/2-radius)
    depth = radius-np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))-np.minimum(np.maximum(qx,qy), 0)
    rgb = np.asarray(liner.resize((width*SAMPLES, height*SAMPLES)), dtype=float).copy()
    for limit, color in layers:
        rgb[depth < limit] = color
    # Light the top/left bevel; the dark liner keeps its original painted colour.
    vx, vy = np.maximum(qx, 0), np.maximum(qy, 0)
    norm = np.maximum(np.hypot(vx, vy), 1e-9)
    nx = np.sign(x-width/2)*np.where((vx+vy)>0, vx/norm, qx>=qy)
    ny = np.sign(y-height/2)*np.where((vx+vy)>0, vy/norm, qy>qx)
    rim = depth < layers[0][0]
    rgb[rim] *= (.95-.03*nx-.04*ny)[rim, None]
    rgba = np.dstack((rgb, np.where(depth >= 0, 255, 0))).astype('uint8')
    image = Image.fromarray(rgba).resize((width, height), Image.Resampling.BOX)
    # Preserve the rim colour in transparent texels for bilinear filtering.
    pixels = np.array(image)
    pixels[pixels[:,:,3] == 0, :3] = layers[-1][1]
    Image.fromarray(pixels).save(ART / (name + '.png'), optimize=True)


if __name__ == '__main__':
    build('double-gold-quest-card-v1', 192, 128, 32, [
        (9, INNER), (7.5, METAL), (6.5, GROOVE), (4.2, BODY), (2.3, METAL), (1.2, CREST),
    ])
    # Outer lip 1.5 logical px, bronze gap 1.25px, inner lip 1.25px.
    # Measuring inwards from a single silhouette keeps both rails concentric around each end.
    build('double-gold-quest-row-v2', 192, 144, 48, [
        (16, INNER), (14.5, METAL), (12, BODY), (11, GROOVE),
        (6, SHADE), (5, BODY), (3, METAL), (1.25, CREST),
    ])

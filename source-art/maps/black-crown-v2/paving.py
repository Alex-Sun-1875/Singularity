"""Join the painted setts on the grout, using the field's periodic sampler."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'oathfall-atlas-v3'))
from seamless_tiles import join_edges, periodic_resize

tile = np.array(Image.open(here/'setts.png').convert('RGB'), dtype='f')
for period in (1024, 1120):
    tile = join_edges(tile, period).transpose(1, 0, 2)
output = here.parents[2]/'src/cocos/assets/resources/flat2d/terrain-v1/crown-setts.jpg'
periodic_resize(Image.fromarray(np.uint8(tile + .5)), 512).save(output, quality=96, subsampling=0)

"""Export the approved indoor paintings using the existing Cocos texture preset."""
import json
from pathlib import Path
import uuid
from PIL import Image

here = Path(__file__).resolve().parent
dest = here.parents[2] / 'src/cocos/assets/resources/expedition/interiors'
template = (dest / 'house.jpg.meta').read_text()
for key in ('derelict', 'gears', 'gilded', 'herbs'):
    with Image.open(here / (key + '.png')) as image:
        image.convert('RGB').resize((1536, 1024), Image.Resampling.LANCZOS).save(
            dest / (key + '.jpg'), quality=95, subsampling=0, optimize=True)
    meta = dest / (key + '.jpg.meta')
    if not meta.exists():
        meta.write_text(template.replace(json.loads(template)['uuid'], str(uuid.uuid4())).replace('"house"', json.dumps(key)))

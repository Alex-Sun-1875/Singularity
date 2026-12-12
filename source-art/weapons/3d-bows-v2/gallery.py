"""Crop upright model renders for the two updated entries in the art gallery."""
from pathlib import Path
from hashlib import sha256
import json
from PIL import Image

here = Path(__file__).resolve().parent
assets = here.parents[2] / 'src/cocos/assets/resources'
path = assets / 'equipment/v3/manifest.json'
manifest = json.loads(path.read_bytes())
manifest['generator'] = 'built-in image_gen; named bow entries rendered from native 3D models'
manifest['pixelPolicy'] = 'Original paintings retained. ART_BOW_3 and 5 use cropped transparent model renders.'
for grade, materials, features in [
    (3, ['银木', '雕银', '绿晶'], ['鹿角形弓梢', '叶纹与绿晶']),
    (5, ['墨蓝珐琅', '金丝', '皮革'], ['双星刻纹', '细金边']),
]:
    key = f'ART_BOW_{grade}'
    art, item = manifest['images'][key], manifest['items'][key]
    target = assets / (art['resource'] + '.png')
    image = Image.open(here / (item['existingIds'][0] + '.png'))
    x, y, x2, y2 = image.getbbox()
    tile = image.crop((x-2, y-2, x2+2, y2+2))
    tile.save(target, optimize=True)
    art.update(width=tile.width, height=tile.height, sha256=sha256(target.read_bytes()).hexdigest())
    w, h = x2-x, y2-y
    # The cord lies left of the handle in the neutral front view.
    middle = x + w//2
    a, b = image.getchannel('A').crop((middle, image.height//2, x2, image.height//2+1)).getbbox()[::2]
    grip = middle - x + round((a+b)/2)
    item.update(rect=[2, 2, w, h], grip=[grip, h//2], normalizedGrip=[round(grip/w, 5), .5],
                materials=materials, features=features)
text = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
if b'\r\n' in path.read_bytes():
    text = text.replace('\n', '\r\n')
path.write_bytes(text.encode())

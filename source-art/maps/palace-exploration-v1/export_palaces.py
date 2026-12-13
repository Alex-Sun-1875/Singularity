"""Export hand-surveyed palace frontage patches and four playable floors.

Patch coordinates are relative to the 520 x 420 reference crops. Atlas
originals remain intact. Both navigation views read the exported field art.
"""
import json
import uuid
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

source = Path(__file__).resolve().parent
assets = source.parents[2] / 'src/cocos/assets/resources'
target = assets / 'expedition/interiors'


def export(image, name):
    assert image.size == (1536, 1024)
    image.convert('RGB').save(target / (name + '.jpg'), quality=95, subsampling=0)
    meta = target / (name + '.jpg.meta')
    if not meta.exists():
        sample = (target / 'crypt.jpg.meta').read_text(encoding='utf8')
        uid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'singularity/expedition/interiors/' + name))
        meta.write_text(sample.replace(json.loads(sample)['uuid'], uid)
                        .replace('"crypt"', '"' + name + '"'), encoding='utf8')


def facade(name, atlas, origin, outline):
    field = Image.open(assets / ('atlas/' + atlas + '.png')).convert('RGB')
    front = Image.open(source / (name + '.png')).resize((520, 420), Image.Resampling.LANCZOS)
    mask = Image.new('L', front.size)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    field.paste(front.convert('RGB'), origin, mask.filter(ImageFilter.GaussianBlur(3)))
    export(field, name)


if __name__ == '__main__':
    for floor in ['bell-hall', 'bell-crypt', 'crown-hall', 'crown-vault']:
        export(Image.open(source / (floor + '.png')), floor)
    facade('river-front', 'riverbend', (480, 92), [
        (119, 145), (165, 133), (191, 66), (220, 120), (265, 123), (302, 54),
        (333, 124), (365, 149), (359, 236), (338, 270), (278, 294), (166, 298), (126, 230)])
    facade('crown-front', 'city', (610, 0), [
        (22, 95), (60, 28), (133, 18), (183, -8), (325, -8), (375, 21), (478, 34),
        (503, 130), (454, 175), (325, 174), (179, 178), (40, 159)])

"""Prepare the full-width equipment room and independent, proportional Raphael figure."""
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'character-panels-bg3-v2/sources'
OUTPUT = HERE.parents[2] / 'src/cocos/assets/resources/ui/quiet-bronze'


def export(image, name):
    path = OUTPUT / (name + '.png')
    image.save(path, optimize=True)
    meta = Path(str(path) + '.meta')
    if not meta.exists():
        import json
        template = (OUTPUT / 'prep-hero-v2.png.meta').read_text(encoding='utf-8')
        data = json.loads(template)
        data = json.loads(template.replace(data['uuid'], str(uuid4())).replace('prep-hero-v2', name))
        data['userData']['hasAlpha'] = 'A' in image.getbands()
        meta.write_text(json.dumps(data, indent=2) + '\n', encoding='utf-8')


# Exclude the decorative border on the source image; the Cocos panel owns the frame.
room = Image.open(SOURCE / 'room-empty-generated.png').convert('RGB')
room = room.crop((12, 13, 1712, 905)).resize((1200, 630), Image.Resampling.LANCZOS)
shadow = Image.new('L', room.size)
ImageDraw.Draw(shadow).ellipse((511, 536, 692, 554), fill=115)
room.paste((22, 14, 10), mask=shadow.filter(ImageFilter.GaussianBlur(5)))
export(room, 'prep-dressing-room-v2')
hero = Image.open(SOURCE / 'hero-cutout-generated.png').convert('RGBA')
hero.putalpha(hero.getchannel('A').filter(ImageFilter.MinFilter(3)))
hero = hero.crop(hero.getchannel('A').getbbox())
hero.thumbnail((512, 1024), Image.Resampling.LANCZOS)
export(hero, 'prep-dressing-hero-v2')

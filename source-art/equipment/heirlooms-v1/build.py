"""Pack only the seven dedicated equipment portraits. Mirrors the field-kit 256 px grid."""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
target = here.parents[2] / 'src/cocos/assets/resources/equipment/v3/heirlooms-v1.png'
# Same row order as HEIRLOOM_CELLS in EquipmentArt.ts. Never rewrite the court atlas.
items = ['DG_L01', 'DG_L02', 'DG_L03', 'DG_L04', 'DG_L05', 'DG_L06', 'DG_A02']
atlas = Image.new('RGBA', (1024, 512))
for n, item in enumerate(items):
    art = Image.open(here / (item + '.png')).convert('RGBA')
    art.thumbnail((237, 237), Image.Resampling.LANCZOS)
    x = 256 * (n % 4) + (256 - art.width) // 2
    y = 256 * (n // 4) + (256 - art.height) // 2
    atlas.alpha_composite(art, (x, y))
atlas.save(target, optimize=True)

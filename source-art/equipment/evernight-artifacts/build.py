"""Pack the four approved portraits for the existing 256 px equipment grid."""
from pathlib import Path

from PIL import Image

here = Path(__file__).resolve().parent
target = here.parents[2] / 'src/cocos/assets/resources/equipment/v3/evernight-artifacts.png'
# Same order as EVERNIGHT_CELLS in EquipmentArt.ts.
portraits = ('daybreak', 'antler-bow', 'starfall', 'thunderclap')
atlas = Image.new('RGBA', (256 * len(portraits), 256))
for index, name in enumerate(portraits):
    art = Image.open(here / f'{name}.png').convert('RGBA')
    # Ignore stray near-transparent pixels when centering the selected silhouette.
    art = art.rotate(-41, Image.Resampling.BICUBIC, expand=True)
    bounds = art.getchannel('A').point(lambda a: 255 if a > 14 else 0).getbbox()
    art = art.crop(bounds)
    art.thumbnail((237, 237), Image.Resampling.LANCZOS)
    atlas.alpha_composite(art, (index * 256 + (256 - art.width) // 2, (256 - art.height) // 2))
atlas.save(target, optimize=True)

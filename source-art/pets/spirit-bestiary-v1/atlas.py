"""Build the 4 × 5 Cocos atlas from the habitat sheet and eight spirit portraits."""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
target = here.parents[2] / "src/cocos/assets/resources/portraits/spirit-bestiary-v1.jpg"
source = Image.open(here / "habitats-reference.png").convert("RGB")
assert source.size == (1122, 1402)
spirits = Image.open(here / "spirits.png").convert("RGB")
assert spirits.size == (1774, 887)

# The two rows of spirits.png follow SpiritBestiary.ts tile IDs, not UI columns.
replacements = {
    1: (0, 0), 2: (1, 0), 3: (2, 0), 7: (3, 0),     # calico, hare, lion, leopard
    8: (0, 1), 16: (1, 1), 17: (2, 1), 19: (3, 1),  # monkey, tiger, turtle, panda
}

# Measure the edges on the actual sheet. Resize each tile independently to avoid
# pulling adjacent artwork into the edges with the Lanczos filter.
xs = [0, 281, 561, 841, 1122]
ys = [0, 280, 561, 841, 1121, 1402]
atlas = Image.new("RGB", (1024, 1280))
for row in range(5):
    for col in range(4):
        index = row * 4 + col
        if index in replacements:
            x, y = replacements[index]
            # The new sheet has half-pixel seams. Trim two pixels on each edge.
            side = spirits.width / 4
            tile = spirits.crop((round(x * side) + 2, round(y * side) + 2,
                                 round((x + 1) * side) - 2, round((y + 1) * side) - 2))
        else:
            tile = source.crop((xs[col], ys[row], xs[col + 1], ys[row + 1]))
        tile = tile.resize((256, 256), Image.Resampling.LANCZOS)
        atlas.paste(tile, (col * 256, row * 256))
atlas.save(target, quality=94, subsampling=0, optimize=True)

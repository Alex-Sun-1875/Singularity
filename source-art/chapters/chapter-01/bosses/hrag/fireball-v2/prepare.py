"""Pack Hrag's round fireball and the mage's flame wake into one runtime atlas."""
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
RESOURCES = HERE.parents[5] / "src/cocos/assets/resources"
DESTINATION = HERE / "round-ball-atlas.png"


def head_tile(source):
    pixels = np.asarray(source.convert("RGBA")).copy()
    alpha = np.clip((pixels[:, :, 3].astype(np.float32) - 12) / 243, 0, 1)
    pixels[:, :, 3] = np.rint(alpha * 255).astype(np.uint8)
    pixels[pixels[:, :, 3] == 0, :3] = 0
    art = Image.fromarray(pixels)
    box = art.getchannel("A").getbbox()
    if box is None:
        raise ValueError("The fireball head has no visible pixels.")
    art = art.crop(box)
    art.thumbnail((212, 212), Image.Resampling.LANCZOS)
    tile = Image.new("RGBA", (224, 224))
    tile.paste(art, ((224 - art.width) // 2, (224 - art.height) // 2))
    return tile


def tail_tile(source):
    # Take the first flame-lance frame up to the base of its pointed head.
    painted_wake = source.convert("RGBA").crop((3, 7, 210, 86))
    tile = painted_wake.resize((276, 112), Image.Resampling.LANCZOS)
    pixels = np.asarray(tile).copy()
    x = np.linspace(0, 1, tile.width)
    rear_fade = np.clip(x / .18, 0, 1)
    alpha = (pixels[:, :, 3].astype(np.float32) / 255) ** .54
    pixels[:, :, 3] = np.rint(alpha * rear_fade * 255).astype(np.uint8)
    pixels[pixels[:, :, 3] == 0, :3] = 0
    return Image.fromarray(pixels)


if __name__ == "__main__":
    atlas = Image.new("RGBA", (512, 256))
    with Image.open(HERE / "head-source.png") as image:
        atlas.paste(head_tile(image), (4, 4))
    with Image.open(RESOURCES / "vfx/production/fire-lance-v30.png") as image:
        atlas.paste(tail_tile(image), (232, 4))
    atlas.save(DESTINATION, optimize=True)

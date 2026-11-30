"""Pack the continuous authored comet sprite for Hrag's flight mesh."""

from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
RESOURCES = HERE.parents[5] / "src/cocos/assets/resources"
DESTINATION = RESOURCES / "chapters/chapter-01/bosses/hrag/vfx/hrag-fireball.png"

with Image.open(HERE / "comet-source.png") as source:
    pixels = np.asarray(source.convert("RGBA")).copy()

alpha = np.clip((pixels[:, :, 3].astype(np.float32) - 13) / 242, 0, 1)
pixels[:, :, 3] = np.rint(alpha * 255).astype(np.uint8)
art = Image.fromarray(pixels)
box = art.getchannel("A").getbbox()
if box is None:
    raise ValueError("The comet sprite has no visible pixels.")

art = art.crop(box).resize((492, 172), Image.Resampling.LANCZOS)
pixels = np.asarray(art).copy()
front = np.clip(np.linspace(0, 1, art.width) / .72, 0, 1)
fade = .14 + .86 * front * front * (3 - 2 * front)
pixels[:, :, 3] = np.rint(pixels[:, :, 3] * fade).astype(np.uint8)
pixels[pixels[:, :, 3] == 0, :3] = 0
atlas = Image.new("RGBA", (512, 256))
atlas.paste(Image.fromarray(pixels), (10, 10))
atlas.save(DESTINATION, optimize=True)

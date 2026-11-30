"""Pack the approved RGBA paintings and the existing shared Boss materials."""

import json
import uuid
from pathlib import Path

from PIL import Image


source = Path(__file__).resolve().parent
production = source.parents[2] / "src/cocos/assets/resources/vfx/production"
atlas = Image.new("RGBA", (1024, 1024))
atlas.paste(Image.open(production / "boss-materials-v4.png"), (0, 0))
atlas.paste((255, 255, 255, 255), (1016, 504, 1020, 508))

painting = Image.open(source / "brush-silhouettes-rgba.png")
original = Image.open(source / "flow-silhouette-concept-source.png")
for index, rotation in enumerate((-25, 0, 0, -17)):
    x, y = index % 2 * 768, index // 2 * 512
    part = painting.crop((x, y, x + 768, y + 512)).rotate(
        rotation, Image.Resampling.BICUBIC, expand=True
    )
    if index == 2:
        # Keep the original contrast of the upturned crests. Runtime uses
        # these above the floor texture, at a shallow incline.
        part = original.crop((0, original.height // 2, original.width // 2, original.height))
    alpha = part.getchannel("A")
    bounds = alpha.point(lambda value: 255 if value > 9 else 0).getbbox()
    part = part.crop(bounds)
    part = part.resize((492, 238), Image.Resampling.LANCZOS)
    # Recover contrast lost against the pale stone floor while leaving wisps
    # translucent. Bright cores stay separate from the coverage layer.
    boost = (1.39, 1.48, 1.03, 1.51)[index]
    part.putalpha(part.getchannel("A").point(
        lambda value: min(250, round(value * (1 + (boost - 1) * min(1, value / 89))))
    ))
    atlas.paste(part, (10 + index % 2 * 512, 521 + index // 2 * 256))

sea = Image.open(source.parent / "boss-2d-redesign-v6/fire-sea-concept-source.png").convert("RGBA")
sea = sea.crop(sea.getchannel("A").point(lambda value: 255 if value > 30 else 0).getbbox())
atlas.paste(sea.resize((204, 132), Image.Resampling.LANCZOS), (502, 8))

name = "boss-brushwork-v7"
atlas.save(production / f"{name}.png", optimize=True)

meta = json.loads((production / "boss-materials-v4.png.meta").read_text(encoding="utf-8"))
old_id = meta["uuid"]
asset_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "singularity/vfx/production/boss-brushwork-v7"))
encoded = json.dumps(meta, indent=2).replace(old_id, asset_id).replace("boss-materials-v4", name)
(production / f"{name}.png.meta").write_text(encoded + "\n", encoding="utf-8")

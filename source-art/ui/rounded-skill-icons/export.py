"""Export the panel tiles. The circular HUD has its own textures and atlases."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[2] / "src/cocos/assets/resources/ui/combat-relief"
N = 256


def originals():
    # Original painted swatches are shared with the separate circular HUD exporter.
    for path in sorted((HERE / "originals").glob("*.png")):
        with Image.open(path) as tile:
            yield path.stem, tile.convert("RGBA")


def silhouette(inset):
    # Same radius/side ratio (.12) as the equipment sockets. Supersample the alpha edge.
    ss = 4
    m = Image.new("L", (N * ss, N * ss))
    ImageDraw.Draw(m).rounded_rectangle((inset * ss, inset * ss, (N-inset)*ss-1, (N-inset)*ss-1),
                                        radius=(31-inset)*ss, fill=255)
    return m.resize((N, N), Image.Resampling.LANCZOS)


# A few approved WAR swatches have off-centre or thicker baked rims.
interiors = {"rpg-war-01": (6, 9, 244, 247), "rpg-war-04": (10, 6, 249, 245),
             "rpg-war-05": (4, 5, 251, 252)}
outer, metal, well, opening = map(silhouette, (1, 3, 7, 9))
rim = Image.new("RGB", (N, N))
draw = ImageDraw.Draw(rim)
for y in range(N):
    t = y / (N - 1)
    top, bottom = (222, 180, 111), (152, 105, 59)
    draw.line((0, y, N, y), fill=tuple(round(a*(1-t)+b*t) for a, b in zip(top, bottom)))

for name, source in originals():
    motif = source.crop(interiors.get(name, (7, 7, 249, 249)))
    # Contain the whole interior at its own aspect. Only the corner alpha follows the rim.
    face = ImageOps.contain(motif, (N-18, N-18), Image.Resampling.LANCZOS)
    tile = Image.new("RGB", (N, N), (21, 15, 11))
    tile.paste(rim, mask=metal)
    tile.paste((60, 41, 26), (0, 0, N, N), well)
    art = Image.new("RGB", (N, N), (21, 15, 11))
    art.paste(face, ((N-face.width)//2, (N-face.height)//2), face)
    tile.paste(art, mask=opening)
    tile.putalpha(outer)
    tile.save(OUTPUT / (name + ".png"), optimize=True)

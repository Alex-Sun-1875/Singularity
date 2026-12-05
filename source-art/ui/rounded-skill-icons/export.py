"""Rebuild the panel skill tiles and equipment rims. The circular HUD uses originals/."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageChops, ImageOps

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'antique-gold'))
from antique_gold import GROOVE, SHADE, INNER, BODY, METAL, CREST
UI = HERE.parents[2] / "src/cocos/assets/resources/ui"
N = 256
# Metal dimensions use a 128-unit square; the exported tiles are sampled at 256px.
RADIUS, DEPTH = 15.36, 6.6
INTERIORS = {"rpg-war-01": (6, 9, 244, 247), "rpg-war-04": (10, 6, 249, 245),
             "rpg-war-05": (4, 5, 251, 252)}


def contour(size, radius):
    axis = (np.arange(size * 4) + .5) * 128 / (size * 4) - 64
    x, y = np.meshgrid(axis, axis)
    qx, qy = abs(x) - (64 - radius), abs(y) - (64 - radius)
    vx, vy = np.maximum(qx, 0), np.maximum(qy, 0)
    norm = np.hypot(vx, vy)
    d = radius - norm - np.minimum(np.maximum(qx, qy), 0)
    nx = np.sign(x) * np.where(norm > 0, vx / np.maximum(norm, 1e-9), qx >= qy)
    ny = np.sign(y) * np.where(norm > 0, vy / np.maximum(norm, 1e-9), qy > qx)
    # Reflections travel along the rim, including on straight sections.
    glint = .18 * np.exp(-((x + y + 65) / 19)**2) + .11 * np.exp(-((x + y - 72) / 21)**2)
    return d, -.50 * nx - .82 * ny, glint


def coverage(dist):
    return np.clip(.5 + dist / .65, 0, 1)


def plane(values, size):
    return Image.fromarray(np.rint(np.clip(values, 0, 255)).astype("uint8")).resize(
        (size, size), Image.Resampling.BOX)


def metal(size, finish, radius=RADIUS):
    # Sample the rounded contour at 4x. Light extends through transparent
    # texels so bilinear filtering cannot pull in a black matte.
    d, light, glint = contour(size, radius)
    # A raised lip, a broad satin bevel and one reflected line on the inner edge.
    stops = (0, .85, 2.45, 2.95, 4.2, 4.65, 5.85, DEPTH)
    value = np.interp(d, stops, (.84, 1.08, 1.02, .46, .41, .68, .96, .56))
    value += light * np.interp(d, stops, (.14, .18, .18, .16, .11, -.04, -.16, -.08))
    value += glint * np.interp(d, stops, (.5, 1, 1, .8, .25, .3, .6, .3))
    alpha = coverage(d - .65) * coverage(DEPTH - d)
    if finish == 'selection':
        alpha = coverage(d - DEPTH + .6) * coverage(DEPTH + 1.75 - d)
        channels = [Image.new('L', (size, size), 255)] * 3
    elif finish == 'quality':
        # The engine supplies the rarity hue. Keep the bevel neutral enough to carry it.
        satin = np.interp(value, (.24, .44, .7, .94, 1.1, 1.3, 1.55),
                          (.27, .39, .53, .68, .79, .89, .95))
        recess = np.interp(d, (2.4, 4.5, 5.8, DEPTH), (0, .65, 1, .6))
        channels = [plane(255*satin*(1-recess*amount), size) for amount in (0, .18, .44)]
    else:
        # Sample the painted bronze instead of multiplying a pale gold into white highlights.
        if finish == 'locked':
            value = .8*value
        elif finish != 'gold':
            raise ValueError(finish)
        tones = (GROOVE, SHADE, INNER, BODY, METAL, CREST)
        levels = (.26, .51, .74, .96, 1.14, 1.42)
        channels = [plane(np.interp(value, levels, channel), size) for channel in zip(*tones)]
    outer = plane(coverage(d - .65) * 255, size)
    return Image.merge("RGBA", (*channels, plane(alpha * 255, size))), outer


def bake(rim, outer, face):
    # Paint the rim colour into the entire outer contour (including fully
    # transparent corner texels), then lay the artwork behind the inner bevel.
    tile = face.copy()
    weight = ImageChops.add(rim.getchannel('A'), ImageOps.invert(outer))
    tile.paste(rim.convert("RGB"), mask=weight)
    tile.putalpha(outer)
    return tile


def skill_row(chrome, selected):
    # Keep the clean interior from the approved painted row. The old opaque
    # square corners and its baked selection lines must not enter the new rim.
    source = "prep-selection-row-v7" if selected else "prep-skill-row-v5"
    w, h, ss = 256, 128, 4
    with Image.open(chrome / (source + ".png")) as art:
        face = art.convert("RGB").crop((24, 11, art.width-24, art.height-11)).resize((w, h), Image.Resampling.LANCZOS)
    x, y = np.meshgrid((np.arange(w*ss)+.5)/ss-w/2, (np.arange(h*ss)+.5)/ss-h/2)
    radius = 32  # four texels per logical pixel at runtime
    qx, qy = abs(x)-(w/2-radius), abs(y)-(h/2-radius)
    d = radius - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)
    def mask(v):
        return Image.fromarray(np.uint8(np.rint(np.clip(v, 0, 1)*255))).resize((w,h),Image.Resampling.BOX)
    # One continuous copper lip. The selected inlay is steel-blue and stays inside it.
    metal_color = INNER if selected else SHADE
    face.paste(metal_color,(0,0,w,h),mask(3.8-d))
    if selected:
        face.paste((112, 130, 142),(0,0,w,h),mask(np.minimum(d-3.0,5.9-d)))
    face.putalpha(mask(d+.5))
    return face


def export():
    chrome = UI / "quiet-bronze"
    metal(256, 'quality')[0].save(chrome / "prep-socket-v8.png", optimize=True)
    metal(256, 'selection')[0].save(chrome / "prep-socket-selected-v8.png", optimize=True)
    # A larger corner section keeps the 8 logical pixel worn rim at its previous bevel weight.
    for selected, name in [(False, "worn-socket"), (True, "worn-socket-selected")]:
        tile, _ = metal(256, 'selection' if selected else 'quality', radius=27.65)
        tile.save(chrome / f"prep-{name}-v8.png", optimize=True)
    locked = bake(*metal(N, 'locked', radius=24.65), Image.new("RGB", (N, N), (32, 25, 20)))
    locked.save(chrome / "prep-locked-skill-v8.png", optimize=True)
    for selected, name in [(False, "book-row"), (True, "book-row-selected")]:
        skill_row(chrome, selected).save(chrome / f"prep-{name}-v8.png", optimize=True)
    rim, outer = metal(N, 'gold', radius=24.65)
    inset = int(DEPTH * N / 128) - 1
    for path in sorted((HERE / "originals").glob("*.png")):
        with Image.open(path) as src:
            motif = src.convert("RGB").crop(INTERIORS.get(path.stem, (7, 7, 249, 249)))
        inner = ImageOps.contain(motif, (N - 2*inset, N - 2*inset), Image.Resampling.LANCZOS)
        # Extend the outer paint under the bevel without stretching the motif.
        x, y = (N-inner.width)//2, (N-inner.height)//2
        face = Image.fromarray(np.pad(np.asarray(inner), ((y, N-inner.height-y),
            (x, N-inner.width-x), (0, 0)), mode="edge"))
        bake(rim, outer, face).save(UI / "combat-relief" / path.name, optimize=True)


if __name__ == "__main__":
    export()

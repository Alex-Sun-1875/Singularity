"""Make flat sword shadows from the original pose masks. Requires Pillow."""

from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFilter
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import art_work


ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'source-art/characters/2d-concepts/sword-echo-v2'
OUTPUT = ROOT / 'src/cocos/assets/resources/vfx/production/sword-echo-v1.png'
CELL = 96
COLUMNS = 4
FOOT = (48, 78)
MARGIN = 2
BODY_HEIGHT = 46
BODY_MASK = [255 if value >= 186 else 0 for value in range(256)]
SILVER = (252, 253, 255)
# Baked into the body only. The runtime still fades each actor on its own beat.
BODY_ALPHA = [round(value * 228 / 255) for value in range(256)]


def cells(path, rows):
    with Image.open(path) as atlas:
        rgba = atlas.convert('RGBA')
    width, height = rgba.size
    return [rgba.crop((
        width * col // COLUMNS, height * row // rows,
        width * (col + 1) // COLUMNS, height * (row + 1) // rows,
    )) for row in range(rows) for col in range(COLUMNS)]


def foot_anchor(source):
    # Erode away the thin sword before using the lowest boot to find the sole.
    core = source.getchannel('A').point(BODY_MASK).filter(ImageFilter.MinFilter(9))
    _, top, _, bottom = core.getbbox()
    sole = min(source.height - 1, bottom + 2)
    foot = core.crop((0, bottom - 6, source.width, bottom)).getbbox()
    return ((foot[0] + foot[2]) / 2, sole), bottom - top


def silhouette(source):
    # Recover only the connected stance. The RGB paint and variation in opacity
    # inside the costume must never be visible in a shadow.
    body = source.getchannel('A').point(lambda a: 255 if a >= 125 else 0)
    core = body.filter(ImageFilter.MinFilter(9))
    _, top, _, _ = core.getbbox()
    left = core.crop((0, top, core.width, top + 1)).getbbox()[0]
    ImageDraw.floodfill(body, (left, top), 128)
    body = body.point(lambda a: 255 if a == 128 else 0)

    # Round off hair, hems and fingers at the scale at which the stance is read.
    # Lightly dilate before reducing so the narrow sword survives the same pass.
    factor = max(2, round(min(body.size) / 72))
    small = body.filter(ImageFilter.MaxFilter(3)).resize(
        (round(body.width / factor), round(body.height / factor)), Image.Resampling.BOX)
    smooth = small.resize(body.size, Image.Resampling.BICUBIC)
    return smooth.point(lambda a: min(255, max(0, (a - 87) * 8)))


def tinted(mask):
    sprite = Image.new('RGBA', mask.size, SILVER)
    sprite.putalpha(mask.point(BODY_ALPHA))
    return sprite


def packed_pose(opacity, anchor, scale):
    left, top, right, bottom = opacity.getbbox()
    x, y = anchor
    # A long blade may reach past the nominal trim. Fit that pose uniformly.
    scale = min(
        scale, (FOOT[0] - MARGIN) / max(1, x - left),
        (CELL - MARGIN - FOOT[0]) / max(1, right - x),
        (FOOT[1] - MARGIN) / max(1, y - top),
        (CELL - MARGIN - FOOT[1]) / max(1, bottom - y),
    )
    bounds = (left, top, right, bottom)
    sprite = opacity.crop(bounds).resize(
        (round((right - left) * scale), round((bottom - top) * scale)),
        Image.Resampling.BOX,
    )
    result = Image.new('L', (CELL, CELL))
    result.paste(sprite, (
        round(FOOT[0] - (x - left) * scale),
        round(FOOT[1] - (y - top) * scale),
    ))
    return result


def render():
    contacts = cells(ART / 'contact-poses.png', 3)
    sequence = cells(ART / 'anticipation-and-follow-through.png', 6)
    contact_anchors = [foot_anchor(pose) for pose in contacts]
    sequence_anchors = [foot_anchor(pose) for pose in sequence]
    contact_scale = BODY_HEIGHT / median(height for _, height in contact_anchors)
    sequence_scale = BODY_HEIGHT / median(height for _, height in sequence_anchors)
    contacts = [silhouette(pose) for pose in contacts]
    sequence = [silhouette(pose) for pose in sequence]
    # The review sheet uses the same twelve masks and placement as the supplied image.
    w, h = contacts[0].size
    sheet = Image.new('L', (w * COLUMNS, h * 3))
    for index, mask in enumerate(contacts):
        sheet.paste(mask, ((index % COLUMNS) * w, (index // COLUMNS) * h))
    tinted(sheet).save(art_work.mirror(ART) / 'contact-poses-silver.png', optimize=True)
    atlas = Image.new('L', (COLUMNS * CELL, 15 * CELL))

    for move in range(3):
        for direction in range(COLUMNS):
            index = move * COLUMNS + direction
            before = sequence[index], sequence_anchors[index][0], sequence_scale
            strike = contacts[index], contact_anchors[index][0], contact_scale
            after = sequence[index + 12], sequence_anchors[index + 12][0], sequence_scale
            # Two small settle steps retain the runtime's five-phase timing.
            for phase, ((art, foot, scale), sizing) in enumerate((
                (before, .93), (before, 1), (strike, 1), (after, 1), (after, .91),
            )):
                tile = packed_pose(art, foot, scale * sizing)
                atlas.paste(tile, (direction * CELL, (move * 5 + phase) * CELL))

    tinted(atlas).save(OUTPUT, optimize=True)


if __name__ == '__main__':
    render()

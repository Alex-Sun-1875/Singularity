"""Pack whole-character Bridge Warden drawings for the standard flat actor renderer."""
import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, label
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import art_work

from boss_palette import match_palette

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'source-art/chapters/chapter-02/bosses/bridge-warden/appearance'
ORIGINAL = ROOT / 'source-art/encounters/cloud-world-v2/actor-production-v1/BOSS_R2/processed/runtime-1024'
RUNTIME = ROOT / 'src/cocos/assets/resources/chapters/chapter-02/bosses/bridge-warden/appearance'
ATLAS = 'whole-body-v21'
DIRECTIONS = ('down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright')
SIZE = 256
PACKED = 184
FOOT = (128, 236)
BODY_HEIGHT = 198


def cutout(sheet, columns, row, col, cutoff):
    width, height = sheet.size
    cell = sheet.crop((round(width * col / columns), height * row // 2,
                       round(width * (col + 1) / columns), height * (row + 1) // 2))
    pixels = np.array(cell)
    alpha = pixels[:, :, 3].astype('float32')
    if cutoff:
        # Generated side views carry a translucent studio backdrop in their alpha channel.
        alpha = np.clip((alpha - cutoff) / 14, 0, 1) * 255
    labels, _ = label(alpha >= 24, np.ones((3, 3)))
    counts = np.bincount(labels.ravel())
    counts[0] = 0
    component = int(np.argmax(counts))
    if not component:
        raise ValueError(f'Empty character at cell {row}, {col}')
    mask = labels == component
    pixels[:, :, 3] = np.where(mask, alpha, 0).astype('uint8')
    if cutoff:
        # Remove the bright backdrop halo from the cutout edge.
        distance = distance_transform_edt(mask)
        edge = mask & (distance <= 3)
        _, nearest = distance_transform_edt(distance <= 3, return_indices=True)
        pixels[edge, :3] = pixels[nearest[0][edge], nearest[1][edge], :3]
    # Match the game's cooler steel tint. Apply one correction to the entire pose.
    exposure = .84 if cutoff else 1
    pixels[:, :, :3] = np.clip(pixels[:, :, :3] * np.array([.93, 1.03, 1.13]) * exposure, 0, 255).astype('uint8')
    frame = Image.fromarray(pixels)
    return frame.crop(frame.getbbox())


def anchor_at_feet(frame):
    alpha = np.array(frame.getchannel('A'))
    _, boot_columns = np.where(alpha[-max(4, round(frame.height * .025)):, :] > 110)
    return (boot_columns.min() + boot_columns.max() + 1) / 2


def register_drawing(frame, factor, pivot, target_x=FOOT[0]):
    resized = frame.resize((round(frame.width * factor), round(frame.height * factor)), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (SIZE, SIZE))
    canvas.paste(resized, (round(target_x - pivot * factor), FOOT[1] - resized.height))
    return canvas


def head_landmark(frame, expected_axis=None):
    """Return the head's horizontal axis and its height above the grounded sole."""
    alpha = np.asarray(frame.getchannel('A'))
    height = frame.height
    if expected_axis is None:
        _, columns = np.where(alpha[round(height * .045):round(height * .105)] > 120)
        expected_axis = float(np.median(columns))
    center = round(expected_axis)
    radius = max(2, round(height * .016))
    crown = np.flatnonzero(np.sum(alpha[:, center-radius:center+radius+1] > 100, axis=1) > radius)[0]
    # Use the hair and skull immediately below the crown. The nearby hammer is
    # outside this window, so extending the weapon upward never shrinks the body.
    radius = round(height * .085)
    left, right = max(0, center - radius), min(frame.width, center + radius + 1)
    _, columns = np.where(alpha[crown+round(height*.035):crown+round(height*.085), left:right] > 120)
    return left + float(np.median(columns)), height - crown


def paired_drawings():
    front = Image.open(ART / 'front-and-rear-left.png')
    rear = Image.open(ART / 'rear-poses.png')
    sides = Image.open(ART / 'side-poses.png')
    references = {
        'down': (front, 2, (0, 1), (0, 0), 0),
        'downleft': (sides, 4, (1, 1), (0, 1), 215),
        'left': (sides, 4, (1, 0), (0, 0), 213),
        'upleft': (front, 2, (1, 1), (1, 0), 0),
        'up': (rear, 3, (1, 1), (0, 1), 0),
        'upright': (rear, 3, (1, 2), (0, 2), 0),
        'right': (sides, 4, (1, 3), (0, 3), 205),
        'downright': (sides, 4, (1, 2), (0, 2), 210),
    }
    result = {}
    for direction, (sheet, columns, low_cell, high_cell, cutoff) in references.items():
        low = cutout(sheet, columns, *low_cell, cutoff)
        high = cutout(sheet, columns, *high_cell, cutoff)
        support = anchor_at_feet(low)
        axis, height = head_landmark(low)
        factor = BODY_HEIGHT / height
        head_x = FOOT[0] + (axis - support) * factor
        guess = anchor_at_feet(high) + axis - support
        raised_axis, raised_height = head_landmark(high, guess)
        ready = register_drawing(low, factor, support)
        raised = register_drawing(high, BODY_HEIGHT / raised_height, raised_axis, head_x)
        result[direction] = (ready, match_palette(raised, (ready,), strength=.65), head_x)
    return result


def walking_drawings(pairs):
    result = {}
    sheets = (
        ('walk-front-and-right.png', ('down', 'downleft', 'downright', 'right')),
        ('walk-rear-and-left.png', ('up', 'upleft', 'upright', 'left')),
    )
    for file, directions in sheets:
        artwork = Image.open(ART / file)
        for column, direction in enumerate(directions):
            frames = []
            ready, _, head_x = pairs[direction]
            for row in range(2):
                frame = cutout(artwork, 4, row, column, 0)
                axis, height = head_landmark(frame)
                registered = register_drawing(frame, BODY_HEIGHT / height, axis, head_x)
                frames.append(match_palette(registered, (ready,), strength=.95))
            result[direction] = frames
    return result


def pack(rows):
    width = 1024
    x = y = 2
    row_height = 0
    placements, origins, rects = [], [], []
    unique = {}
    factor = PACKED / SIZE
    for frame in (frame for row in rows for frame in row):
        if id(frame) not in unique:
            canvas = frame.resize((PACKED, PACKED), Image.Resampling.LANCZOS)
            bounds = canvas.getbbox()
            image = canvas.crop(bounds)
            if x + image.width + 2 > width:
                x, y, row_height = 2, y + row_height + 4, 0
            placements.append((x, y, image))
            origin = [round(FOOT[0] * factor - bounds[0], 4), round(FOOT[1] * factor - bounds[1], 4)]
            unique[id(frame)] = origin, [x, y, *image.size]
            x += image.width + 4
            row_height = max(row_height, image.height)
        origin, rect = unique[id(frame)]
        origins.append(origin)
        rects.append(rect)
    atlas = Image.new('RGBA', (width, y + row_height + 2))
    for x, y, image in placements:
        atlas.paste(image, (x, y))
    return atlas, origins, rects


def action(indices, starts=None, **options):
    return {'frames': len(indices), 'frameIndices': indices,
            **({'phaseStarts': starts} if starts else {}), **options}


def main():
    original = json.loads((ORIGINAL / 'manifest.json').read_text(encoding='utf-8'))
    pairs = paired_drawings()
    steps = walking_drawings(pairs)
    rows = [(*pairs[direction][:2], *steps[direction]) for direction in DIRECTIONS]

    atlas, origins, rects = pack(rows)
    atlas.save(RUNTIME / f'{ATLAS}.png', optimize=True)
    manifest = {
        'revision': 'bridge-warden-motion-v22-palette',
        'sourceDesign': original['sourceDesign'],
        'loaded3DModel': False,
        'image': f'{ATLAS}.png',
        'steadyFrames': True,
        'columns': len(rows[0]),
        'frameWidth': PACKED,
        'frameHeight': PACKED,
        'directions': DIRECTIONS,
        'origin': [round(point * PACKED / SIZE, 4) for point in FOOT],
        'perFrameOrigins': origins,
        'perFrameRects': rects,
        'alphaThreshold': original['alphaThreshold'],
        'camera': {'worldUnitsPerPixel': original['camera']['worldUnitsPerPixel'] * SIZE / PACKED},
        'actions': {
            'idle': action([0], loop=True),
            'walk': action([2, 3], [0, .50], loop=True, fps=8, nominalSpeedMetresPerSecond=1.7),
            'guard_step': action([0, 2], [0, .45]),
            'attack_sword': action([0, 1, 0, 0], [0, .18, .50, .82]),
            'shield_drive': action([0, 1, 0, 0], [0, .18, .50, .84]),
            'shield_plant': action([0, 1, 0, 0], [0, .24, .60, .88]),
            'shield_recover': action([0]),
            'hammer_sweep': action([0, 1, 0, 0], [0, .15, .50, .85]),
            'arc_throw': action([0, 1, 0, 0], [0, .15, .50, .85]),
            'hit': action([0]),
        },
    }
    (RUNTIME / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    meta = json.loads((RUNTIME / 'atlas.png.meta').read_text(encoding='utf-8'))
    uuid = str(uuid5(NAMESPACE_URL, f'singularity/flat2d/boss-r2/{ATLAS}'))
    (RUNTIME / f'{ATLAS}.png.meta').write_text(
        json.dumps(meta, indent=2).replace(meta['uuid'], uuid).replace('"atlas"', f'"{ATLAS}"') + '\n',
        encoding='utf-8',
    )

    review_dir = art_work.directory('bridge-warden')
    review_dir.mkdir(exist_ok=True)
    review = Image.new('RGB', (120 * len(DIRECTIONS), 495), (38, 42, 48))
    draw = ImageDraw.Draw(review)
    for column, direction in enumerate(DIRECTIONS):
        draw.text((column * 120 + 8, 5), direction, fill='white')
        for row, frame in enumerate(rows[column]):
            thumbnail = frame.resize((116, 116), Image.Resampling.LANCZOS)
            review.paste(thumbnail, (120 * column, 25 + 117 * row), thumbnail)
    review.save(review_dir / 'warden-whole-body-review.jpg', quality=92)
    print(f'{ATLAS}: {atlas.width}×{atlas.height}, {len(rects)} frame slots')


if __name__ == '__main__':
    main()


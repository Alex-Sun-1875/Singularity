"""Register the seven additional whole-body views to Gareth's combat manifest."""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from scipy.ndimage import binary_dilation, find_objects, label

from boss_palette import grade, palette_delta


SOURCE = Path(__file__).resolve().parent
DIRECTIONS = ('down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright')
WIDTH, HEIGHT = 320, 312
ORIGIN = (160, 279)
FLOOR = 300
UNIT = .012
# The side cut and guard paintings in these views are vertically compressed.
# Match the helm, bridle and bell with the hooves on the floor.
SABRE_VERTICAL_SCALE = {'right': 1.057, 'upright': 1.053, 'upleft': 1.026}
UPPER_BODY_POSES = range(8, 16)
SAMPLES = {
    'idle': [0],
    'idle_outbound': [3],
    'spell': [0, 1, 1, 2, 3, 3, 3, 0],
    'attack_sword': [0, 4, 4, 5, 5, 6, 5, 6, 5, 7, 7, 7, 0],
    'attack_sword_step0': [0, 8, 8, 9, 9, 10, 10, 11, 11, 0],
    'attack_sword_step1': [0, 12, 12, 13, 14, 14, 13, 15, 0],
    'attack_sword_step2': [7, 8, 8, 9, 10, 10, 11, 11, 0],
}



# The frames below reuse the registered whole-body paintings. Consecutive
# clips share the preceding pose's final hoof and shoulder positions.
RETURN_TIPS = {
    'down': (126, 44), 'downleft': (104, 53), 'left': (71, 66),
    'upleft': (160, 48), 'up': (198, 56), 'upright': (150, 64), 'right': (120, 40),
}


def add_mounted_combinations(manifest):
    views = manifest['directionalAtlases']
    actions = manifest['actions']
    # Index the down-right hand and return edge by the painted cell,
    # independently of how many poses are sampled in a follow-up.
    manifest['frameSockets'] = {
        'spearGrip': [None, [261.72, 62.85], None, [235.61, 58.84]],
        'sabreReturnTip': [None, None, [167, 71]],
    }
    # The interpolated throw contains two overlapping arms. The original
    # charge has a stretched hoof (6), a duplicate flight (8) and a broken
    # hindquarter (13). Use the clean keys for every clip including pursuit.
    actions['spell']['frameIndices'] = [0, 1, 3, 7, 10, 12, 14, 15]
    actions['attack_sword']['frameIndices'] = [0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 14, 15]
    for name, samples in SAMPLES.items():
        clip = actions[name]
        assert len(samples) == len(clip['frameIndices'])
        clip['directionalFrames'] = {direction: samples for direction in views}
    for direction, view in views.items():
        view['sockets']['sabreReturnTip'] = RETURN_TIPS[direction]

    # Starts are normalized within the clip. Keep contact on the release
    # cell, finish the stroke promptly and hold the ready pose during recovery.
    def timing(name, starts, contact, follow):
        clip = actions[name]
        assert len(starts) == len(clip['frameIndices'])
        clip['phaseStarts'] = starts
        clip['bossPhaseAnchors'] = [starts[contact], starts[follow]]

    timing('spell', [0, .08, .28, .50, .68, .70, .75, .80], 3, 4)
    timing('attack_sword', [0, .05, .20, .34, .38, .43, .51, .61, .69, .74, .78, .84, .87], 3, 11)
    timing('attack_sword_step0', [0, .07, .20, .34, .44, .50, .64, .66, .69, .75], 5, 6)
    timing('attack_sword_step1', [0, .05, .14, .28, .46, .49, .58, .72, .78], 3, 7)
    timing('attack_sword_step2', [0, .05, .17, .34, .46, .54, .69, .71, .76], 4, 6)

    # Cycle the existing gathered, airborne and landing poses by ground
    # distance for pursuit. The acceleration and brake cells belong to rushes.
    charge = actions['attack_sword']
    actions['walk'] = {
        **{key: charge[key] for key in ('image', 'frameWidth', 'frameHeight', 'origin', 'worldUnitsPerPixel', 'columns', 'alphaBounds')},
        'absoluteFrameIndices': True, 'loop': True, 'strideMetres': 3.1,
        'frameIndices': [4, 5, 7, 9, 10, 11, 3],
        'directionalFrames': {direction: [4, 5, 5, 6, 6, 5, 4] for direction in views},
    }

    def action(source, frames, directions, starts, anchors):
        inherited = {key: value for key, value in actions[source].items() if key not in {
            'frameIndices', 'directionalFrames', 'phaseStarts', 'bossPhaseAnchors', 'bossContinuationFrame',
        }}
        return {
            **inherited, 'frameIndices': frames, 'phaseStarts': starts, 'bossPhaseAnchors': anchors,
            'directionalFrames': {direction: directions for direction in views},
        }

    actions['gareth_sabre_return'] = action('attack_sword_step0', [6, 5, 4, 2, 2, 1, 0],
        [10, 9, 9, 8, 8, 11, 0], [0, .09, .29, .47, .59, .62, .68], [.47, .59])
    actions['gareth_short_charge'] = action('attack_sword', [0, 1, 2, 3, 4, 5, 9, 12, 14, 15],
        [0, 4, 4, 5, 6, 5, 6, 7, 7, 0], [0, .08, .24, .37, .46, .55, .65, .73, .80, .84], [.37, .80])
    throws = [0, .06, .30, .46, .68, .80]
    actions['gareth_javelin_reload'] = action('spell', [10, 1, 3, 7, 10, 15],
        [3, 1, 1, 2, 3, 0], throws, [.46, .68])
    actions['gareth_charge_throw'] = action('spell', [0, 1, 3, 7, 10, 15],
        [7, 1, 1, 2, 3, 0], throws, [.46, .68])

    # The left high cut and both rear guards sprout an extra arm or
    # cross the cloak. Keep the blade on the visible side of the shoulder.
    actions['attack_sword_step0']['directionalFrames']['left'] = [0, 12, 12, 8, 8, 10, 10, 11, 11, 0]
    actions['attack_sword_step2']['directionalFrames']['left'] = [7, 12, 12, 8, 10, 10, 11, 11, 0]
    actions['gareth_sabre_return']['directionalFrames']['left'] = [10, 12, 12, 8, 8, 11, 0]
    for direction in ('up', 'upleft'):
        actions['attack_sword_step1']['directionalFrames'][direction] = [0, 12, 12, 8, 8, 8, 8, 15, 0]
    manifest['revision'] = 'gareth-combat-v16'


def register_equipment(direction, frames):
    """Composite clean parts of the registered drawings, before atlas packing."""
    if direction == 'downleft':
        # The original has a second spearhead behind the glove. Keep the
        # leading end and match the capped shaft to each pose's slope.
        end = frames[0].crop((216, 53, 234, 66))
        cap = Image.new('L', end.size)
        ImageDraw.Draw(cap).rounded_rectangle((-4, 1, 17, 9), radius=3, fill=255)
        end.putalpha(ImageChops.darker(end.getchannel('A'), cap))
        for index, x, y in [(0, 236, 58), (4, 229, 94), (5, 246, 89),
                            (6, 242, 94), (7, 229, 69),
                            *((i, 236, 60 if i < 12 else 61) for i in range(8, 16))]:
            cell = frames[index]
            cell.paste((0, 0, 0, 0), (x, y-15, x+45, y+7))
            cell.alpha_composite(end, (x-2, y-8))
    if direction != 'up':
        return

    # Release with the same arm that drew back. Keep the other gauntlet,
    # cloak and saddle from the aim cell.
    release = frames[1].copy()
    hand = frames[2].crop((184, 57, 213, 84)).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    release.paste((0, 0, 0, 0), (105, 57, 141, 81))
    release.alpha_composite(hand, (108, 56))
    frames[2] = release

    # Keep the charging horse and billowing cloak. Register the upper armour
    # to the helmet and use the same hands as the opening and braking poses.
    mask = Image.new('L', frames[0].size)
    ImageDraw.Draw(mask).polygon([
        (85, 27), (261, 27), (261, 182), (218, 182), (207, 149),
        (195, 139), (172, 107), (144, 104), (134, 110), (113, 111), (85, 93),
    ], fill=255)
    for index, dx, dy in [(4, 2, 20), (5, -4, 1), (6, 13, 9)]:
        cell = frames[index]
        cell.paste(frames[0], (dx, dy), mask)
        cell.alpha_composite(frames[0].crop((211, 170, 246, 205)), (211+dx, 170+dy))


def painted_poses(image):
    """Find the main rider in each cell without cutting its weapon at grid lines."""
    labels, _ = label(np.asarray(image.getchannel('A')) >= 36, np.ones((3, 3)))
    boxes = find_objects(labels)
    counts = np.bincount(labels.ravel())
    poses = {}
    for component in np.argsort(counts[1:])[-16:] + 1:
        rows, columns = boxes[component - 1]
        column = int((columns.start + columns.stop) * 2 / image.width)
        row = int((rows.start + rows.stop) * 2 / image.height)
        box = (max(0, columns.start - 3), max(0, rows.start - 3),
               min(image.width, columns.stop + 3), min(image.height, rows.stop + 3))
        crop = np.array(image.crop(box))
        mask = labels[box[1]:box[3], box[0]:box[2]] == component
        crop[~binary_dilation(mask, iterations=3)] = 0
        assert row * 4 + column not in poses
        poses[row * 4 + column] = Image.fromarray(crop)
    return [poses[index] for index in range(16)]


def register_view(poses, palette, target_height):
    scale = min(target_height / poses[0].height,
                (HEIGHT - 18) / max(pose.height for pose in poses),
                (WIDTH - 12) / max(pose.width for pose in poses))
    correction = palette_delta(poses[0], palette, limits=(23, 10, 12), strength=.9)
    frames = []
    for pose in poses:
        pose = grade(pose, correction)
        pose = pose.resize(tuple(round(value * scale) for value in pose.size), Image.Resampling.LANCZOS)
        alpha = np.asarray(pose.getchannel('A'))
        foot_band = alpha[int(pose.height * .72):] >= 96
        _, foot_columns = np.nonzero(foot_band)
        foot_center = np.median(foot_columns)
        x = min(WIDTH - pose.width - 4, max(4, round(ORIGIN[0] - foot_center)))
        frame = Image.new('RGBA', (WIDTH, HEIGHT))
        frame.paste(pose, (x, FLOOR - pose.height))
        frames.append(frame)
    return frames


def load_view(direction, palette, body_unit):
    canonical_alpha = palette[0].getchannel('A').point(lambda value: 255 if value >= 36 else 0)
    _, top, _, bottom = canonical_alpha.getbbox()
    with Image.open(SOURCE / f'{direction}.png') as raw:
        poses = painted_poses(raw.convert('RGBA'))
    frames = register_view(poses, palette, (bottom - top + 6) * body_unit / UNIT)
    stretch = SABRE_VERTICAL_SCALE.get(direction)
    if stretch is not None:
        for index in UPPER_BODY_POSES:
            frames[index] = frames[index].transform(
                (WIDTH, HEIGHT), Image.Transform.AFFINE,
                (1, 0, 0, 0, 1 / stretch, FLOOR - FLOOR / stretch),
                Image.Resampling.BICUBIC,
            )
    register_equipment(direction, frames)
    return frames


def pack_directions(manifest, appearance, palette, body_unit):
    sockets = json.loads((SOURCE / 'sockets.json').read_text(encoding='utf-8'))
    views = {}
    for direction in DIRECTIONS[:-1]:
        frames = load_view(direction, palette, body_unit)
        atlas = Image.new('RGBA', (4 * WIDTH, 4 * HEIGHT))
        for index, frame in enumerate(frames):
            atlas.paste(frame, (index % 4 * WIDTH, index // 4 * HEIGHT))
        image = f'view-{direction}.png'
        atlas.save(appearance / image, optimize=True)
        points = dict(sockets[direction])
        aim = points.pop('spearGrip')
        if direction in SABRE_VERTICAL_SCALE:
            for key in ('sabreTip', 'guardBlade', 'guardBrace'):
                x, y = points[key]
                points[key] = (x, round(FLOOR + (y - FLOOR) * SABRE_VERTICAL_SCALE[direction]))
        views[direction] = {
            'image': image, 'columns': 4, 'frameWidth': WIDTH, 'frameHeight': HEIGHT,
            'origin': ORIGIN, 'worldUnitsPerPixel': UNIT,
            'alphaBounds': [frame.getchannel('A').getbbox() for frame in frames],
            'sockets': points, 'frameSockets': {'spearGrip': {'1': aim}},
        }
    manifest.update(directions=DIRECTIONS, directionalAtlases=views)
    add_mounted_combinations(manifest)

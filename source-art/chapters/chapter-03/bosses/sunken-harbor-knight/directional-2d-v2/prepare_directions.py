"""Register the seven additional whole-body views to Gareth's combat manifest."""

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, find_objects, label

from boss_palette import grade, palette_delta


SOURCE = Path(__file__).resolve().parent
DIRECTIONS = ('down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright')
WIDTH, HEIGHT = 320, 312
ORIGIN = (160, 279)
FLOOR = 300
UNIT = .012
# The side slash paintings in these views are vertically compressed. Match
# their helm, bridle and bell to the ready pose with the hooves on the floor.
SABRE_VERTICAL_SCALE = {'right': 1.057, 'upright': 1.053, 'upleft': 1.026}
SABRE_POSES = range(8, 12)
SAMPLES = {
    'idle': [0],
    'idle_outbound': [3],
    'spell': [0, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 3, 0],
    'attack_sword': [0, 4, 4, 5, 5, 6, 6, 5, 6, 6, 5, 7, 7, 7, 7, 0],
    'attack_sword_step0': [0, 8, 8, 9, 9, 10, 10, 11, 11, 0],
    'attack_sword_step1': [0, 12, 12, 13, 14, 14, 13, 15, 0],
    'attack_sword_step2': [7, 8, 8, 9, 10, 10, 11, 11, 0],
}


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
        for index in SABRE_POSES:
            frames[index] = frames[index].transform(
                (WIDTH, HEIGHT), Image.Transform.AFFINE,
                (1, 0, 0, 0, 1 / stretch, FLOOR - FLOOR / stretch),
                Image.Resampling.BICUBIC,
            )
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
            x, y = points['sabreTip']
            points['sabreTip'] = (x, round(FLOOR + (y - FLOOR) * SABRE_VERTICAL_SCALE[direction]))
        views[direction] = {
            'image': image, 'columns': 4, 'frameWidth': WIDTH, 'frameHeight': HEIGHT,
            'origin': ORIGIN, 'worldUnitsPerPixel': UNIT,
            'alphaBounds': [frame.getchannel('A').getbbox() for frame in frames],
            'sockets': points, 'frameSockets': {'spearGrip': {'1': aim}},
        }
    for name, samples in SAMPLES.items():
        action = manifest['actions'][name]
        assert len(samples) == len(action['frameIndices'])
        action['directionalFrames'] = {direction: samples for direction in views}
    manifest.update(revision='gareth-combat-v13', directions=DIRECTIONS, directionalAtlases=views)

"""Extract Nailos's full-body game frames and material cells from ImageGen sheets."""

import argparse
import json
import sys
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from PIL import Image
from scipy import ndimage


SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[5]
sys.path.insert(0, str(ROOT / 'tools/design'))
from boss_palette import match_palette

ASSETS = ROOT / 'src/cocos/assets'
CHAPTER = Path('chapters/chapter-03/bosses')
RUNTIME = ASSETS / 'resources' / CHAPTER / 'tide-gargoyle'
REFERENCE = ASSETS / 'resources' / CHAPTER / 'sunken-harbor-knight'
CODE = ASSETS / 'scripts' / CHAPTER
FACING = ['down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright']
QUADRANT = {
    'down': 'downright', 'downleft': 'downleft', 'left': 'downleft', 'upleft': 'upleft',
    'up': 'upright', 'upright': 'upright', 'right': 'downright', 'downright': 'downright',
}
CELL = 320
PIVOT = (160, 270)
WORLD_SCALE = .0146
RESAMPLE = Image.Resampling.LANCZOS


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def meta(path, template):
    target = path.with_name(path.name + '.meta')
    if target.exists():
        return
    original = json.loads(template.read_text(encoding='utf-8'))
    identity = str(uuid5(NAMESPACE_URL, f'singularity/asset/{path.relative_to(ASSETS).as_posix()}'))
    data = json.dumps(original).replace(original['uuid'], identity)
    if path.suffix == '.png':
        data = data.replace('guard-contact', path.stem)
    write_json(target, json.loads(data))


def cells(path, columns, rows):
    with Image.open(path) as source:
        sheet = source.convert('RGBA')
    width, height = sheet.size
    return [sheet.crop((round(x * width / columns), round(y * height / rows),
                        round((x + 1) * width / columns), round((y + 1) * height / rows)))
            for y in range(rows) for x in range(columns)]


def cut_character(cell):
    rgb = np.asarray(cell.convert('RGB'), dtype=np.float32)
    spill = np.minimum(rgb[:, :, 0], rgb[:, :, 2]) - rgb[:, :, 1]
    # The gray/copper subject has no saturated magenta. Keep partial edge alpha
    # and suppress colored spill without changing the steel/stone core palette.
    alpha = np.clip((188 - spill) / 144, 0, 1)
    labels, _ = ndimage.label(alpha > .05)
    counts = np.bincount(labels.ravel())
    counts[0] = 0
    body = labels == counts.argmax()
    alpha *= ndimage.binary_dilation(body, iterations=1)
    edge = (alpha < .99) & (alpha > 0)
    neutral = rgb[:, :, 1] * 1.15 + 7
    for channel in (0, 2):
        rgb[:, :, channel][edge] = np.minimum(rgb[:, :, channel][edge], neutral[edge])
    purple = np.minimum(np.maximum(0, rgb[:, :, 0] - rgb[:, :, 1] - 3),
                        np.maximum(0, rgb[:, :, 2] - rgb[:, :, 1] - 1))
    rgb[:, :, 2] -= purple
    rgb[:, :, 0] -= .45 * purple
    frame = Image.fromarray(np.dstack((rgb, alpha * 255)).astype('uint8'))
    box = frame.getchannel('A').getbbox()
    if not box or min(box[2] - box[0], box[3] - box[1]) < 40:
        raise ValueError('Character sprite cell without a complete detectable subject')
    return frame.crop(box)


def place(frame, scale, x_weight, y_weight):
    width, height = frame.size
    # All cells in a facing have one scale. Fit the atlas as a whole to leave
    # room for fully spread wings at the common grounded pose pivot.
    scale = min(scale, width and (CELL - 8) / width, height and (CELL - 8) / height)
    size = (round(width * scale), round(height * scale))
    x = round(PIVOT[0] - size[0] * x_weight)
    y = round(PIVOT[1] - size[1] * y_weight)
    x = max(2, min(CELL - size[0] - 2, x))
    y = max(2, min(CELL - size[1] - 2, y))
    output = Image.new('RGBA', (CELL, CELL))
    output.paste(frame.resize(size, RESAMPLE), (x, y))
    return output


def pack(frames, path):
    grid = Image.new('RGBA', (4 * CELL, (len(frames) + 3) // 4 * CELL))
    for index, frame in enumerate(frames):
        grid.paste(frame, (index % 4 * CELL, index // 4 * CELL))
    grid.save(path, optimize=True)
    meta(path, REFERENCE / 'vfx/guard-contact.png.meta')
    return [frame.getchannel('A').getbbox() for frame in frames]


def prepare_appearance(inputs):
    dest = RUNTIME / 'appearance'
    dest.mkdir(parents=True, exist_ok=True)
    directions = [cut_character(cell) for cell in cells(inputs.directions, 4, 2)]
    idle_scale = 166 / float(np.median([frame.height for frame in directions]))
    idle = [place(frame, idle_scale, .50, .86) for frame in directions]
    frame_layout = dict(frameWidth=CELL, frameHeight=CELL, origin=PIVOT, columns=4)
    manifest = dict(revision='nailos-combat-v2', image='idle.png', **frame_layout, directions=FACING,
                    steadyFrames=True, alphaThreshold=.035,
                    camera=dict(worldUnitsPerPixel=WORLD_SCALE, projectedFootprint=True),
                    alphaBounds=pack(idle, dest / 'idle.png'))
    layout = {}
    idle_indices = {}
    for facing in ('downright', 'downleft', 'upleft', 'upright'):
        poses = [cut_character(cell) for cell in cells(getattr(inputs, facing), 4, 3)]
        typical = np.median([poses[index].height for index in (3, 7, 9, 11)])
        scale = min(166 / float(typical), (CELL - 8) / max(frame.width for frame in poses),
                    (CELL - 8) / max(frame.height for frame in poses))
        # A swiping wing can extend past the torso's ground pivot. Track the
        # full body around that support instead of centering the broadest wing.
        x_weights = [.50, .43, .46, .50, .5, .44, .51, .44, .50, .50, .50, .51]
        if facing in ('downleft', 'upleft'):
            x_weights = [1 - x for x in x_weights]
        y_weights = [.85, .86, .88, .86, .90, .84, .85, .82, .87, .85, .88, .87]
        palette = [directions[FACING.index(facing)], directions[0], directions[7]]
        aligned = [place(match_palette(frame, palette), scale, x, y)
                   for frame, x, y in zip(poses, x_weights, y_weights)]
        for view in FACING:
            if QUADRANT[view] == facing:
                idle_indices[view] = len(aligned)
                aligned.append(idle[FACING.index(view)])
        image = f'action-{facing}.png'
        layout[facing] = dict(image=image, worldUnitsPerPixel=WORLD_SCALE,
                              alphaBounds=pack(aligned, dest / image), **frame_layout)
    manifest['directionalAtlases'] = {view: layout[QUADRANT[view]] for view in FACING}

    def clip(indices, starts=None, anchors=None, walk=False):
        result = dict(frameIndices=indices, absoluteFrameIndices=True, loop=walk,
                      directionalFrames={view: [idle_indices[view] if index == 12 else index for index in indices]
                                         for view in FACING})
        if starts:
            result.update(phaseStarts=starts, bossPhaseAnchors=anchors,
                          bossHoldFacingOnRecovery=True)
        if walk:
            result.update(strideMetres=1.55, nominalSpeedMetresPerSecond=3.25)
        return result

    manifest['actions'] = {
        'idle': dict(frames=1, fps=1, directionFrameIndices=list(range(8))),
        'walk': clip([12, 3, 12, 3], walk=True),
        'attack_sword': clip([12, 0, 1, 2, 12], [0, .12, .46, .79, .96], [.46, .79]),
        'wing_return': clip([2, 2, 1, 0, 12], [0, .16, .46, .80, .95], [.46, .8]),
        'wing_from_hook': clip([9, 0, 1, 2, 12], [0, .14, .46, .79, .95], [.46, .79]),
        'hook_cast': clip([12, 6, 7, 9, 12], [0, .16, .49, .80, .96], [.49, .8]),
        'spell': clip([12, 4, 5, 9, 12], [0, .14, .49, .82, .96], [.49, .82]),
        'stone_return': clip([9, 4, 5, 9, 12], [0, .16, .49, .82, .96], [.49, .82]),
        'pillars': clip([12, 8, 9, 9, 12], [0, .17, .48, .79, .95], [.48, .79]),
        'bell_burst': clip([12, 8, 10, 11, 12], [0, .22, .48, .84, .97], [.48, .84]),
    }
    path = dest / 'manifest.json'
    write_json(path, manifest)
    meta(path, REFERENCE / 'appearance/manifest.json.meta')
    meta(dest, REFERENCE / 'appearance.meta')


def extract_effect(cell):
    rgba = np.array(cell, dtype='uint8')
    alpha = rgba[:, :, 3].astype(np.float32)
    alpha = np.clip((alpha - 20) * 255 / 235, 0, 255).astype('uint8')
    # Fade translucent dust near a source grid boundary.
    y, x = np.ogrid[:alpha.shape[0], :alpha.shape[1]]
    edge = np.minimum(np.minimum(x, alpha.shape[1] - 1 - x),
                      np.minimum(y, alpha.shape[0] - 1 - y))
    alpha = np.where(alpha < 160, alpha * np.minimum(1, edge / 20), alpha).astype('uint8')
    rgba[:, :, 3] = alpha
    rgba[alpha == 0] = 0
    art = Image.fromarray(rgba)
    box = art.getchannel('A').getbbox()
    if not box:
        raise ValueError('Effect cell has no alpha artwork')
    return art.crop(box)


def prepare_effects(effects, stone_effects, metal_effects, thrown_stone):
    dest = RUNTIME / 'vfx'
    dest.mkdir(parents=True, exist_ok=True)
    atlas = Image.new('RGBA', (1020, 1020))

    def paste(cell, left, top, width=332, height=332):
        # The gameplay renderer sets the appropriate world aspect ratio.
        art = extract_effect(cell).resize((width - 8, height - 8), RESAMPLE)
        atlas.paste(art, (left + 4, top + 4))

    previous = cells(effects, 3, 3)
    for index in (0, 6, 7):
        paste(previous[index], index % 3 * 340 + 4, index // 3 * 340 + 4)

    # The wing mesh wraps the unrolled grit strip around the locked fan.
    # The four-way bell burst retains its original crescent in cell zero.
    with Image.open(SOURCE.parent / 'field-remaster-v1/wing-grit.png') as wake:
        atlas.paste(wake.convert('RGBA').resize((324, 324), RESAMPLE), (688, 688))

    _, impact, footing, *pillars = cells(stone_effects, 3, 2)
    hook, link = cells(metal_effects, 2, 1)
    with Image.open(thrown_stone) as slab:
        art = extract_effect(slab.convert('RGBA'))
    alpha = np.asarray(art.getchannel('A'))
    y, x = np.where(alpha > 64)
    tip_y = round(float(np.median(y[x >= x.max() - 3])))
    # Match the visible tip to the centre line used by the flight mesh.
    half_height = max(tip_y, art.height - 1 - tip_y)
    aligned = Image.new('RGBA', (art.width, 2 * half_height + 1))
    aligned.paste(art, (0, half_height - tip_y))
    atlas.paste(aligned.resize((324, 324), RESAMPLE), (348, 8))
    paste(impact, 684, 4)
    paste(hook, 4, 344)
    paste(link, 344, 344)
    for index, pillar in enumerate(pillars):
        paste(pillar, 684 + 112 * index, 344, 102, 154)
    paste(footing, 684, 514, 332, 158)
    path = dest / 'atlas.png'
    atlas.save(path, optimize=True)
    meta(path, REFERENCE / 'vfx/guard-contact.png.meta')
    meta(dest, REFERENCE / 'vfx.meta')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ('directions', 'downright', 'downleft', 'upleft', 'upright', 'effects'):
        cli.add_argument('--' + name, type=Path, default=SOURCE / (name + '.png'))
    cli.add_argument('--stone-effects', type=Path, default=SOURCE / 'stone-effects-v2.png')
    cli.add_argument('--metal-effects', type=Path, default=SOURCE / 'metal-effects-v2.png')
    cli.add_argument('--thrown-stone', type=Path, default=SOURCE / 'thrown-stone-forward-aligned.png')
    cli.add_argument('--effects-only', action='store_true')
    inputs = cli.parse_args()
    prepare_effects(inputs.effects, inputs.stone_effects, inputs.metal_effects, inputs.thrown_stone)
    if inputs.effects_only:
        return
    prepare_appearance(inputs)
    meta(RUNTIME, REFERENCE.with_suffix('.meta'))
    code = CODE / 'tide-gargoyle'
    example = CODE / 'sunken-harbor-knight'
    meta(code, example.with_suffix('.meta'))
    data = ASSETS / 'scripts/data' / CHAPTER
    meta(data / code.name, data / (example.name + '.meta'))
    meta(data / code.name / 'Nailos.ts', data / example.name / 'Gareth.ts.meta')
    meta(code / 'runtime', example / 'runtime.meta')
    meta(code / 'runtime/NailosEffects.ts', example / 'runtime/GarethEffects.ts.meta')


if __name__ == '__main__':
    main()

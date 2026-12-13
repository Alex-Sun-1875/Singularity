"""Rebuild Mordran's eight facings from whole paintings, including grip-dependent actions."""
import json
from pathlib import Path
import runpy

import numpy as np
from PIL import Image
from scipy.ndimage import label, find_objects

HERE = Path(__file__).resolve().parent
BASE = runpy.run_path(str(HERE.parent / 'prepare-runtime.py'))
COCOS = BASE['ROOT'] / 'src/cocos'
OUT = BASE['RUNTIME']
DIRECTIONS = BASE['DIRECTIONS']


def cut(name, columns=4, rows=2):
    """Recover each entire figure by its connected silhouette, even across a grid gutter."""
    im = Image.open(HERE / (name + '.png')).convert('RGBA')
    alpha = np.asarray(im.getchannel('A'))
    labels, _ = label(alpha > 60)
    frames = [None] * (rows * columns)
    for index, (y, x) in enumerate(find_objects(labels), start=1):
        if y.stop - y.start < im.height / 4:
            continue
        row = (y.start + y.stop) * rows // (2 * im.height)
        cell = row * columns + (x.start + x.stop) * columns // (2 * im.width)
        assert frames[cell] is None
        sprite = im.crop((x.start, y.start, x.stop, y.stop))
        sprite.putalpha(Image.fromarray(np.where(labels[y, x] == index, alpha[y, x], 0).astype('uint8')))
        frames[cell] = sprite
    assert all(frames)
    return frames


def register(sprite, height):
    width = round(sprite.width * height / sprite.height)
    sprite = sprite.resize((width, height), Image.Resampling.LANCZOS)
    cell = Image.new('RGBA', (192, 216))
    assert width <= 190 and height < 204
    cell.paste(sprite, (96 - width // 2, 205 - height))
    return cell


def grade(frame, reference):
    # Match the midtones of each complete cel to this facing's guard. Bound
    # the change so lit edges, facial planes and the open clasp stay legible.
    def levels(im):
        a = np.asarray(im)
        return np.percentile(a[a[:, :, 3] > 160, :3], [15, 50, 88], axis=0)
    palette, source = levels(reference), levels(frame)
    shift = np.clip((palette - source) * .70, -17, 17)
    ramp = np.arange(256)
    keys = [np.clip(np.rint(ramp + np.interp(ramp, points, delta)), 0, 255).astype(int).tolist()
            for points, delta in zip(source.T, shift.T)]
    return frame.point(keys[0] + keys[1] + keys[2] + list(range(256)))


def poses(artwork):
    turn = cut('left-turns', 3)
    drive, overhead, roar = cut('drive'), cut('overhead'), cut('roar')
    # Rejected directions have their axes reversed. Replace the whole cel.
    drive[6:] = turn[3:5]
    overhead[3], overhead[7] = turn[0], turn[2]
    overhead[2], overhead[6] = cut('side-stride', 2, 1)
    for name, frames, heights in (
        ('drive', drive, [120, 120, 119, 121, 120, 120, 120, 120]),
        ('overhead', overhead, [177, 177, 157, 178, 178, 178, 157, 179]),
        ('roar', roar, [161] * 8),
    ):
        artwork[name] = [register(f, h) for f, h in zip(frames, heights, strict=True)]
    for name, frames in artwork.items():
        if name.startswith('swing_') or name in ('drive', 'overhead', 'roar', 'base_33', 'base_34',
                                                 'base_35', 'base_36', 'base_37', 'base_38', 'base_39'):
            artwork[name] = [grade(f, guard) for f, guard in zip(frames, artwork['base_0'], strict=True)]


def choreography(original):
    # Keep separate hands for all states, including airborne axes on a restored game.
    actions = {name: clip for name, clip in original.items()
               if name.startswith(('idle', 'hit')) or name in ('death', 'walk', 'walk_left', 'walk_right', 'walk_empty')}
    actions['walk']['sequence'] = ['base_8', 'base_9']
    actions['walk_empty']['sequence'] = ['base_13', 'base_14']
    idle, right, left, empty = ('base_0', 'base_1', 'base_2', 'base_3')
    step, cast, palm, tucked = ('base_31', 'base_33', 'base_34', 'base_35')
    lift_l, lift_r = 'swing_left_lift', 'swing_right_lift'
    cut_l, cut_r = 'swing_left_downstroke', 'swing_right_downstroke'
    end_l, end_r = 'swing_left_sweep', 'swing_right_sweep'

    def clip(name, seq, times, entry=None):
        assert len(seq) == len(times) and .52 in times and times == sorted(set(times))
        assert all(a != b for a, b in zip(seq, seq[1:]))
        actions[name] = dict(sequence=seq, phaseStarts=times, bossPhaseAnchors=[.52, .82],
                             bossHoldFacingOnRecovery=True)
        if entry is not None:
            actions[name]['bossContinuationFrame'] = entry

    # The handoff holds the preceding endpoint. Reuse the first stroke for
    # the third hit, entering directly at the shoulder instead of standing up.
    clip('axe_low', [idle, lift_l, cut_l, end_l, idle], [0, .095, .445, .52, .832], 1)
    clip('axe_diagonal', [lift_r, cut_r, end_r, idle], [0, .38, .52, .832])
    for hand, guard in [('left', left), ('right', right)]:
        clip('axe_low_' + hand, [guard, 'swing_' + hand + '_lift_solo',
                                 'swing_' + hand + '_sweep_solo', guard], [0, .12, .52, .832])
    # The broad cleave opens with both heads above the horns. Its first
    # contact is the outstretched blade, then it carries on across the knees.
    clip('axe_wide_left', [idle, 'drive', 'overhead', cut_l, end_l, idle],
         [0, .08, .205, .52, .628, .841], 1)
    clip('axe_wide_right', [lift_r, cut_r, end_r, idle], [0, .52, .638, .841])
    clip('axe_cutoff', [idle, step, 'base_8', 'drive', idle], [0, .075, .38, .52, .833])
    clip('axe_cutoff_left', [left, 'base_12', left], [0, .52, .833])
    clip('axe_cutoff_right', [right, 'base_11', right], [0, .52, .833])
    clip('axe_cutoff_empty', [empty, 'base_13', 'base_14', empty], [0, .10, .52, .833])

    # Both variants share the clock. If an axe has already returned, meet
    # it with bent knees and carry that stance straight into the second throw.
    clip('axe_throw_left', [idle, step, cast, palm, tucked, right], [0, .075, .24, .52, .72, .858], 1)
    clip('axe_throw_left_both', [idle, step, cast, step, idle], [0, .075, .24, .52, .858], 1)
    clip('axe_throw_right', [tucked, 'base_36', 'base_37', empty], [0, .10, .52, .858])
    clip('axe_throw_right_left', [left, 'base_38', 'base_39', left], [0, .10, .52, .858])
    clip('axe_throw_right_both', [step, 'base_38', step, idle], [0, .10, .52, .858])
    clip('axe_rage', [idle, 'base_40', 'roar', 'base_4'], [0, .125, .52, .844])
    for hand, guard, opened in [('right', right, 'base_5'), ('left', left, 'base_6'), ('empty', empty, 'base_7')]:
        clip('axe_rage_' + hand, [guard, opened], [0, .52])
    return actions


def build():
    artwork, original, sockets = BASE['load_artwork']()
    poses(artwork)
    actions = choreography(original)
    # Visible edges on the extended contact drawings, measured before trimming.
    sockets['axeRelease'].update({
        'swing_left_downstroke': [(185, 159), (270, 150), (246, 113), (214, 92),
                                  (108, 128), (56, 121), (126, 152), (98, 147)],
        'swing_right_downstroke': [(206, 143), (230, 146), (240, 126), (216, 121),
                                   (201, 127), (74, 104), (98, 120), (76, 124)],
    })
    sheets = {}
    layout = BASE['pack_body'](artwork, actions, sockets, sheets)
    # Original paintings drifted up to half a boot span across the cell.
    # Locate the ground axis between the actual soles, independent of weapon bounds.
    cols = layout['columns']
    rooted = {idx for name, clip in layout['actions'].items() if name != 'death' and not name.startswith('walk')
              for idx in clip['frameIndices']}
    for i, boots in enumerate(layout['perFrameBoots']):
        if i % cols in rooted:
            dx = round((boots[0] + boots[2]) / 2)
            layout['perFrameOrigins'][i][0] += dx
            boots[0] -= dx
            boots[2] -= dx
    return sheets, layout


def install():
    sheets, layout = build()
    bake = runpy.run_path(str(BASE['ROOT'] / 'source-art/encounters/enemy-relief/bake.py'))['bake']
    surfaces = {name: bake(sheet) for name, sheet in sheets.items()}
    surface = Image.new('RGB', (max(p.width for p in surfaces.values()) + 4,
                                sum(p.height + 4 for p in surfaces.values())), (128, 128, 0))
    y, regions = 2, {}
    for name, panel in surfaces.items():
        surface.paste(panel, (2, y))
        regions[name] = [2, y, *panel.size]
        y += panel.height + 4
    surface.quantize(256, dither=Image.Dither.NONE).save(OUT / 'surface-relief.png', optimize=True)
    manifest = dict(relief=dict(image='surface-relief.png', regions=regions, sheen=.4),
                    fallen=dict(image='fallen.png', width=2.4294, duration=.8, impact=.73, roll=.92, tuck=.31),
                    revision='mordran-field-v3', frameWidth=192, frameHeight=216, origin=[96, 205],
                    image='whole-body.png', directions=DIRECTIONS, steadyFrames=True, alphaThreshold=.025,
                    camera=dict(worldUnitsPerPixel=.0138), **layout)
    lines = ['  ' + json.dumps(k) + ': ' + json.dumps(v, separators=(',', ':')) for k, v in manifest.items()]
    (OUT / 'manifest.json').write_bytes(('{\r\n' + ',\r\n'.join(lines) + '\r\n}\r\n').encode())
    packer = runpy.run_path(str(COCOS / 'tools/pack-boss-atlases.py'))
    print(packer['pack'](OUT, True, False, True))


if __name__ == '__main__':
    install()

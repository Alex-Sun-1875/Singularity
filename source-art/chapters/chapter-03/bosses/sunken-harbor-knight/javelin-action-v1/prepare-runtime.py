"""Package Gareth's registered rider actions and dedicated effects."""

import json
import sys
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

from PIL import Image


SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parents[5]
ASSETS = ROOT / 'src/cocos/assets'
sys.path.insert(0, str(ROOT / 'tools/design'))
sys.path.insert(0, str(SOURCE.parent / 'directional-2d-v2'))
from boss_palette import match_palette
from prepare_directions import pack_directions

RELATIVE = Path('chapters/chapter-03/bosses/sunken-harbor-knight')
RUNTIME = ASSETS / 'resources' / RELATIVE
CELL = 433
RESAMPLE = Image.Resampling.LANCZOS
BODY_UNIT = .00846
THROW_SOURCE_UNIT = .0076
THROW_ORIGIN = (224, 378)
CHARGE_ORIGIN = (230, 370)
SABRE_ORIGIN = (264, 417)


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def meta(path, template):
    target = path.with_name(path.name + '.meta')
    if target.exists():
        return
    original = json.loads(template.read_text(encoding='utf-8'))
    identity = str(uuid5(NAMESPACE_URL, f'singularity/asset/{path.relative_to(ASSETS).as_posix()}'))
    payload = json.dumps(original).replace(original['uuid'], identity).replace('whole-body', path.stem)
    write_json(target, json.loads(payload))


def atlas_cell(sheet, index, width, height, columns=4):
    x, y = index % columns * width, index // columns * height
    return sheet.crop((x, y, x + width, y + height))


def ready_at(origin, size):
    x, y = (source - target for source, target in zip(SABRE_ORIGIN, origin))
    return ready.crop((x, y, x + size[0], y + size[1]))


def registered_throw(frame):
    # Resampling the whole painted pose preserves its existing hand and flight
    # alignment while putting it on the other actions' pixel-to-world scale.
    ratio = THROW_SOURCE_UNIT / BODY_UNIT
    scaled = frame.resize(tuple(round(size * ratio) for size in frame.size), RESAMPLE)
    x, y = (value - round(value * ratio) for value in THROW_ORIGIN)
    cell = Image.new('RGBA', frame.size)
    cell.paste(scaled, (x, y + 1))
    return cell


appearance, vfx = RUNTIME / 'appearance', RUNTIME / 'vfx'
for folder in (appearance, vfx):
    folder.mkdir(parents=True, exist_ok=True)
sabre_width, sabre_height = 510, 494
sabre_source = SOURCE.parent / 'saddle-cut-action-v1'
with Image.open(sabre_source / 'sabre-rider-whole-body-atlas.png') as file:
    sabre_source_atlas = file.convert('RGBA')
assert sabre_source_atlas.size == (4 * sabre_width, 4 * sabre_height)
ready = atlas_cell(sabre_source_atlas, 0, sabre_width, sabre_height)
palette = [ready, atlas_cell(sabre_source_atlas, 8, sabre_width, sabre_height)]
with Image.open(SOURCE / 'rider-pose-atlas.png') as file:
    art = file.convert('RGBA')
assert art.size == (CELL * 4, CELL * 4)
with Image.open(SOURCE / 'long-spear.png') as file:
    spear = file.convert('RGBA')
assert spear.size == (704, 30)
spear.save(vfx / 'long-spear.png', optimize=True)

samples = [0, 12, 16, 18, 20, 21, 22, 23, 25, 28, 31, 34, 39, 42, 46, 52]
alpha_bounds = []
throw_ready = ready_at(THROW_ORIGIN, (CELL, CELL))
for index in range(len(samples)):
    x, y = index % 4 * CELL, index // 4 * CELL
    if index in (0, len(samples) - 1):
        body = throw_ready
    else:
        # Keep the rider painting intact. Cocos aims the independent spear
        # from the left fist on the readying frames and in flight.
        body = registered_throw(match_palette(atlas_cell(art, index, CELL, CELL), palette))
    art.paste(body, (x, y))
    alpha_bounds.append(body.getchannel('A').getbbox())
art.save(appearance / 'rider.png', optimize=True)
charge_samples = [0, 12, 16, 20, 23, 27, 31, 34, 36, 39, 43, 46, 49, 53, 56, 59]
charge_timing = [0, 8, 14, *charge_samples[3:]]
charge_width, charge_height = 440, 445
with Image.open(SOURCE.parent / 'charge-action-v1/charge-rider-atlas.png') as file:
    charge = file.convert('RGBA')
assert charge.size == (4 * charge_width, 4 * charge_height)
charge_bounds = []
charge_ready = ready_at(CHARGE_ORIGIN, (charge_width, charge_height))
for index in range(len(charge_samples)):
    x, y = index % 4 * charge_width, index // 4 * charge_height
    if index in (0, len(charge_samples) - 1):
        frame = charge_ready
    else:
        frame = Image.new('RGBA', (charge_width, charge_height))
        body = match_palette(atlas_cell(charge, index, charge_width, charge_height), palette)
        frame.paste(body, (0, 2))
    charge.paste(frame, (x, y))
    charge_bounds.append(frame.getchannel('A').getbbox())
charge.save(appearance / 'charge.png', optimize=True)

sabre_frames = [0, 1, 3, 5, 6, 8, 10, 11, 13]
sabre_timing = [0, 5, 11, 16, 20.5, 23, 27, 34, 40, 49]
sabre = Image.new('RGBA', (4 * sabre_width, 3 * sabre_height))
sabre_bounds = []
for index, source in enumerate(sabre_frames):
    x, y = source % 4 * sabre_width, source // 4 * sabre_height
    frame = sabre_source_atlas.crop((x, y, x + sabre_width, y + sabre_height))
    sabre_bounds.append(frame.getchannel('A').getbbox())
    sabre.paste(frame, (index % 4 * sabre_width, index // 4 * sabre_height))
# Register the whole braking pose to the cut's origin without changing scale.
brake = atlas_cell(charge, 14, charge_width, charge_height)
lead = Image.new('RGBA', (sabre_width, sabre_height))
lead.paste(brake, tuple(a - b for a, b in zip(SABRE_ORIGIN, CHARGE_ORIGIN)))
sabre_bounds.append(lead.getchannel('A').getbbox())
sabre.paste(lead, (sabre_width, 2 * sabre_height))
sabre.save(appearance / 'sabre.png', optimize=True)
with Image.open(sabre_source / 'sabre-effect-atlas.png') as file:
    file.convert('RGBA').crop((0, 0, 376, 376)).save(vfx / 'sabre-wave.png', optimize=True)

guard_source = SOURCE.parent / 'upright-guard-action-v1'
with Image.open(guard_source / 'guard-rider-whole-body-atlas.png') as file:
    guard = file.convert('RGBA')
assert guard.size == (3 * sabre_width, 3 * sabre_height)
# Reuse the exact standing frame to open and close the whole-body clip.
guard.paste(ready, (0, 0))
guard.paste((0, 0, 0, 0), (2 * sabre_width, 2 * sabre_height, *guard.size))
guard_bounds = []
for index in range(8):
    x, y = index % 3 * sabre_width, index // 3 * sabre_height
    frame = atlas_cell(guard, index, sabre_width, sabre_height, 3)
    if index:
        frame = match_palette(frame, palette)
        guard.paste(frame, (x, y))
    guard_bounds.append(frame.getchannel('A').getbbox())
guard.save(appearance / 'guard.png', optimize=True)
with Image.open(guard_source / 'guard-contact-effects.png') as file:
    assert file.size == (512, 256)
    file.convert('RGBA').save(vfx / 'guard-contact.png', optimize=True)

with Image.open(SOURCE.parent / 'stomp-action-v1/stomp-dust-atlas.png') as file:
    dust = file.convert('RGBA').crop((0, 0, 226, 176)).resize((192, 112), RESAMPLE)
# Keep just the single hoof puff used in the approved charge animation.
alpha = dust.getchannel('A')
for x in range(160, dust.width):
    column = alpha.crop((x, 0, x + 1, dust.height)).point(lambda a: round(a * (dust.width - 1 - x) / 32))
    alpha.paste(column, (x, 0))
dust.putalpha(alpha)
dust.save(vfx / 'charge-dust.png', optimize=True)

fraction = [sample / samples[-1] for sample in samples]
sabre_layout = {
    'image': 'sabre.png', 'frameWidth': sabre_width, 'frameHeight': sabre_height,
    'origin': SABRE_ORIGIN, 'worldUnitsPerPixel': BODY_UNIT, 'columns': 4, 'alphaBounds': sabre_bounds,
    'absoluteFrameIndices': True,
}
manifest = {
    'revision': 'gareth-combat-v9', 'image': 'rider.png',
    'frameWidth': CELL, 'frameHeight': CELL, 'columns': 4,
    'directions': ['downright'], 'origin': THROW_ORIGIN,
    'steadyFrames': True, 'alphaThreshold': .03, 'alphaBounds': alpha_bounds,
    'camera': {'worldUnitsPerPixel': BODY_UNIT, 'projectedFootprint': True},
    'actions': {
        'idle': {**sabre_layout, 'frameIndices': [0]},
        'idle_outbound': {'frameIndices': [14], 'absoluteFrameIndices': True},
        'spell': {
            'frameIndices': list(range(16)), 'absoluteFrameIndices': True, 'loop': False,
            'phaseStarts': fraction, 'bossPhaseAnchors': [23 / samples[-1], 31 / samples[-1]],
            'bossContinuationFrame': 1,
        },
        'attack_sword': {
            'image': 'charge.png', 'frameWidth': charge_width, 'frameHeight': charge_height,
            'origin': CHARGE_ORIGIN, 'worldUnitsPerPixel': BODY_UNIT, 'columns': 4, 'alphaBounds': charge_bounds,
            'frameIndices': list(range(len(charge_samples))), 'absoluteFrameIndices': True, 'loop': False,
            'phaseStarts': [sample / charge_timing[-1] for sample in charge_timing],
            'bossPhaseAnchors': [20 / charge_samples[-1], 49 / charge_samples[-1]],
        },
        'attack_sword_step0': {
            **sabre_layout, 'frameIndices': [*range(len(sabre_frames)), 0], 'loop': False,
            'bossHoldFacingOnRecovery': True,
            'phaseStarts': [sample / 49 for sample in sabre_timing],
            'bossPhaseAnchors': [23 / 49, 34 / 49],
        },
        'attack_sword_step1': {
            **sabre_layout, 'image': 'guard.png', 'columns': 3, 'alphaBounds': guard_bounds,
            'frameIndices': [*range(8), 0], 'loop': False,
            'phaseStarts': [sample / 57 for sample in (0, 5, 10, 16, 26, 28, 33, 41, 50)],
            'bossPhaseAnchors': [16 / 57, 41 / 57],
        },
        'attack_sword_step2': {
            **sabre_layout, 'frameIndices': [9, 2, 3, 4, 5, 6, 7, 8, 0], 'loop': False,
            'bossHoldFacingOnRecovery': True,
            'phaseStarts': [sample / 48 for sample in (0, 3.5, 10, 17.5, 22, 26, 33, 39, 48)],
            'bossPhaseAnchors': [22 / 48, 33 / 48],
        },
    },
}
pack_directions(manifest, appearance, palette, BODY_UNIT)
write_json(appearance / 'manifest.json', manifest)

reference = ASSETS / 'resources/chapters/chapter-01/bosses/hrag/appearance'
for png in (appearance / 'rider.png', appearance / 'charge.png', appearance / 'sabre.png', appearance / 'guard.png',
            *appearance.glob('view-*.png'),
            vfx / 'long-spear.png', vfx / 'charge-dust.png', vfx / 'sabre-wave.png', vfx / 'guard-contact.png'):
    meta(png, reference / 'whole-body.png.meta')
meta(appearance / 'manifest.json', reference / 'manifest.json.meta')
directory_meta = ASSETS / 'scripts/chapters/chapter-03/bosses/ash-tide-commander.meta'
script_reference = ASSETS / 'scripts/data/chapters/chapter-01/bosses/hrag/Hrag.ts.meta'
scripts = ASSETS / 'scripts' / RELATIVE
data = ASSETS / 'scripts/data' / RELATIVE
for folder in (RUNTIME, appearance, vfx, scripts, data, scripts / 'runtime'):
    meta(folder, directory_meta)
for script in (*scripts.rglob('*.ts'), *data.glob('*.ts')):
    meta(script, script_reference)

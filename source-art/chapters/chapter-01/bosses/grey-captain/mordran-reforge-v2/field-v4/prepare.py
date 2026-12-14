"""Rebuild the eight-view, single-arm Mordran cels and his projectile from one item."""
from functools import cache
import json
from math import atan2, cos, degrees, radians, sin
from pathlib import Path
import runpy

import numpy as np
from PIL import Image, ImageOps
from scipy.ndimage import label, find_objects

HERE = Path(__file__).resolve().parent
BASE = runpy.run_path(str(HERE.parent / 'prepare-runtime.py'))
ROOT, OUT = BASE['ROOT'], BASE['RUNTIME']
ROWS = runpy.run_path(str(HERE / 'poses.py'))['ROWS']
SWINGS = runpy.run_path(str(HERE / 'grips.py'))['SWINGS']
ROWS.update(SWINGS)
# Small projected rotations about the measured palm, to clear the face.
TILT = {
    'stand': [(15,-30), (23,-29), (29,19), (33,-28), (-9,9)],
    'coil': [(25,-15), (13,-14), (-32,26), (-25,21), (-22,14), (-12,17), (32,-29), (22,-18)],
    'strike': [(7,-10), (14,-14), (18,-8), (14,0), (10,0), (-17,12), (-8,13), (-10,-41)],
    'low': [(-35,0), (16,-7), (16,-24), (16,0), (15,0), (-16,0), (-21,0), (-18,-46)],
}
GRADE = runpy.run_path(str(HERE.parent / 'field-v3/prepare.py'))['grade']
# Logical pixels. Frame origins and soles are measured before equipping either hand.
W, H, CX, GROUND = 336, 224, 168, 214
AXE_W, AXE_H, GRIP = 38, 74, 60
AA = 2


@cache
def paintings(name, cols, rows):
    image = Image.open(HERE / (name + '.png')).convert('RGBA')
    alpha = np.asarray(image.getchannel('A'))
    ids, _ = label(alpha > 60)
    cells = {}
    for n, (y, x) in enumerate(find_objects(ids), 1):
        if y.stop - y.start < image.height / (2 * rows):
            continue
        cell = ((x.start + x.stop) * cols // (2 * image.width),
                (y.start + y.stop) * rows // (2 * image.height))
        assert cell not in cells
        body = image.crop((x.start, y.start, x.stop, y.stop))
        body.putalpha(Image.fromarray(np.where(ids[y, x] == n, alpha[y, x], 0).astype('uint8')))
        cells[cell] = body, x.start, y.start
    assert len(cells) == cols * rows, name
    return cells


def item(width, height):
    return paintings('axe', 1, 1)[0, 0][0].resize((width, height), Image.Resampling.LANCZOS)


@cache
def held_item(view, off_hand=False):
    """Select the painted head by yaw before rotating the whole grip in plane."""
    prop = item(AXE_W * AA, AXE_H * AA)
    yaw = view % 4
    if yaw == 2:
        return prop  # Full broadside, also used by the spinning projectile.

    # Each drawing ends on the same dark haft, 22 logical pixels below
    # the top. Register to the shaft in the painting, not the bounding box.
    if yaw == 0:
        head = paintings('axe-front', 1, 1)[0, 0][0]
        shaft, cut, width = 363, 1228, 12
    else:
        head = paintings('axe-turn', 2, 1)[1, 0][0]
        shaft, cut, width = 346, 712, 27
    x = AXE_W * AA // 2 - round(shaft * width * AA / head.width)
    head = head.crop((0, 0, head.width, cut)).resize((width * AA, 22 * AA), Image.Resampling.LANCZOS)
    # Both front edges turn slightly inward. In the back view we see
    # the opposite crescent. The mirrored cel swaps hands afterwards.
    if yaw == 1 or (yaw == 0 and off_hand != (view == 4)):
        x = prop.width - x - head.width
        head = ImageOps.mirror(head)
    prop.paste((0, 0, 0, 0), (0, 0, prop.width, head.height))
    prop.paste(head, (x, 0))
    return prop


@cache
def projected_edge(view, positive):
    if view % 4 == 0:
        # On the acting hand the bright crescent is just left of the haft.
        # From behind, the far edge is visible only as a narrow sliver.
        return -5 if view == 0 else -4
    # Sample the real outline so the wave starts on the visible bevel
    # even when the near and far halves have unequal apparent widths.
    row = np.asarray(held_item(view))[11 * AA, :, 3]
    left, right = np.flatnonzero(row > 180)[[0, -1]]
    return (int(right) + 1 if positive else int(left)) / AA - AXE_W / 2 + (-3 if positive else 3)


@cache
def equipped(view, off_hand, angle, behind, gap=5, pivot=GRIP):
    # Register the same item under the painted fingers. No character parts
    # are cut or moved. Occluded grips are drawn behind the whole silhouette.
    radius = GRIP + AXE_W // 2
    canvas = Image.new('RGBA', (2 * radius * AA,) * 2)
    canvas.paste(held_item(view, off_hand), ((radius - AXE_W // 2) * AA, (radius - pivot) * AA))
    if not behind:
        mid = radius * AA
        canvas.paste((0, 0, 0, 0), (mid - 4*AA, mid - gap*AA, mid + 4*AA, mid + gap*AA))
    rotated = canvas.rotate(-angle, Image.Resampling.BICUBIC)
    extent = rotated.getbbox()
    return rotated.crop(extent), extent[0] - radius * AA, extent[1] - radius * AA


def grip_point(p):
    if not p or len(p) < 6:
        return p
    tx, ty, bx, by, px, py, *flags = p
    dx, dy = tx - bx, ty - by
    # Project the painted palm onto the axis between the two visible ends.
    # The direction is signed. Mirroring is done only on the finished cel.
    t = ((px-bx)*dx + (py-by)*dy) / (dx*dx + dy*dy)
    assert .2 < t < .8
    return bx + t*dx, by + t*dy, degrees(atan2(dx, -dy)), *flags


def clear_markers(body, x0, y0, points, capped, march, factor=1):
    """Mask the two guide tips outside each fist before drawing the common item."""
    pixels = np.array(body)
    for point in points:
        cx, cy, angle, *_ = grip_point(point)
        ux, uy = sin(radians(angle)), -cos(radians(angle))
        yy, xx = np.ogrid[:body.height, :body.width]
        along = (xx+x0-cx)*ux + (yy+y0-cy)*uy
        across = (yy+y0-cy)*ux - (xx+x0-cx)*uy
        tx, ty, bx, by = point[:4]
        length = (tx-cx)*ux + (ty-cy)*uy
        tail = (cx-bx)*ux + (cy-by)*uy
        cap = (13 if capped else 7) * factor
        tip = (abs(across) < cap) & ((along > length-11) | (along < 10-tail))
        span = (abs(along) > (24 if march else 14)*factor) & (along < length+cap) & (along > -tail-cap)
        r, g, b, alpha = pixels.astype('int16').transpose(2, 0, 1)
        dark = (r-b < 22) & (g < (160 if factor > 1 else 96)) & (abs(across) <= (12 if march else 10)*factor)
        mask = span & (alpha > 0) & (dark | (tip & capped))
        # At the silhouette the empty space between the knuckles and the
        # actual shaft must stay transparent. Inside the paint, extend only
        # the adjacent edge colours across the few pixels of the guide.
        ys, xs = np.nonzero(mask)
        def edge(offset):
            y = np.rint(ys + (offset-across[ys,xs])*ux).astype(int)
            x = np.rint(xs - (offset-across[ys,xs])*uy).astype(int)
            valid = (x >= 0) & (x < body.width) & (y >= 0) & (y < body.height)
            samples = np.zeros((len(xs), 4))
            samples[valid] = pixels[y[valid], x[valid]]
            return samples
        mix = np.clip(.5+across[ys,xs,None]/(28*factor), 0, 1)
        result = edge(-14*factor)*(1-mix) + edge(14*factor)*mix
        result[result[:,3] < 160] = 0
        pixels[ys, xs] = result
    # Discard any isolated cap highlights beyond the new silhouette.
    ids, _ = label(pixels[:,:,3] > 60)
    pixels[ids != np.bincount(ids.ravel())[1:].argmax()+1] = 0
    return Image.fromarray(pixels)


@cache
def figure(name, view, held='both'):
    source, row, height, grips = ROWS[name]
    cols = 4 if len(grips) == 8 else 5
    capped = name == 'coil'
    march = view == 2 and name in ('advance', 'pass', 'plant')
    if name == 'brace':
        if view == 2:
            body, x0, y0 = paintings('guard-side', 1, 1)[0, 0]
        else:
            body, x0, y0 = paintings(source, 4, 1)[view - int(view > 2), 0]
    elif march:
        body, x0, y0 = paintings('march', 3, 1)[('advance', 'pass', 'plant').index(name), 0]
    elif (name, view) in (('strike', 2), ('low', 1)):
        capped = True
        body, x0, y0 = paintings('socket', 3, 2)[1 + int(name == 'low'), 0]
    elif name in ('strike', 'low') and view in (2, 3, 4):
        # The rear view was painted with the right arm forward.
        body, x0, y0 = paintings('follow', 4, 2)[view-2, int(name == 'low')]
    else:
        body, x0, y0 = paintings(source, cols, 2)[view % cols, row + view // cols]
    if name == 'brace':
        # Preserve the painted fingers and both edges of each held grip.
        # Only remove guides from hands that are actually empty.
        empty = [p for p, hand in zip(grips[view], ('left', 'right'))
                 if len(p) == 6 and held not in ('both', hand)]
        if empty:
            body = clear_markers(body, x0, y0, empty, False, False, 2 if view == 2 else 1.25)
    elif name in SWINGS or march:
        body = clear_markers(body, x0, y0, grips[view], capped, march)
    body = GRADE(body, paintings('body', 5, 2)[min(view, 8-view), 0][0])
    scale = height / body.height
    width = round(body.width * scale)
    art = body.resize((width * AA, height * AA), Image.Resampling.LANCZOS)
    y = GROUND - height
    feet = BASE['boot_landmarks'](art.resize((width, height), Image.Resampling.LANCZOS), (0, height))
    center = round((feet[0] + feet[2]) / 2)
    x = CX - center
    feet[0] -= center
    feet[2] -= center
    hands = [None if not p else (x + (p[0]-x0)*width/body.width, y + (p[1]-y0)*scale, *p[2:])
             for p in map(grip_point, grips[view])]
    if march:
        # The side views have two separate fists and a relaxed lower wrist.
        hands = [(x + (p[4]-x0)*width/body.width, y + (p[5]-y0)*scale, angle)
                 for p, angle in zip(grips[view], (29, 19))]
    if name in TILT:
        hands = [(u, v, angle + delta, *behind)
                 for (u, v, angle, *behind), delta in zip(hands, TILT[name][view])]
    if name in ('strike', 'low') and view == 4:
        art = ImageOps.mirror(art)
        hands = [(2*x + width - px, py, -angle, *flags) for px, py, angle, *flags in hands]
        feet = [-feet[2], feet[3], -feet[0], feet[1]]
        x = 2*CX - x - width
    return art, x, y, hands, feet


def render(name, direction, grip='both', reverse=False):
    # A reflected attack swaps the acting hand AND the direction. Neutral
    # five-view sets are reflected only after swapping the equipment state.
    view = -direction % 8 if reverse else direction
    if len(ROWS[name][3]) == 5 and view > 4:
        view, reverse = 8-view, not reverse
    held = {'left': 'right', 'right': 'left'}.get(grip, grip) if reverse else grip
    body, x, y, hands, feet = figure(name, view, held if name == 'brace' else 'both')
    cell = Image.new('RGBA', (W * AA, H * AA))
    sockets = {}
    for behind in (True, False):
        if not behind:
            cell.alpha_composite(body, (x * AA, y * AA))
        for index, p in enumerate(hands):
            if p is None or (len(p) > 3) != behind:
                continue
            px, py = p[:2]
            hand = ('left', 'right')[index ^ reverse]
            if len(p) == 2:
                sockets['axeThrow' + hand.title()] = (round(px), round(py))
                continue
            if grip not in ('both', hand):
                continue
            angle = p[2]
            # The near hand holds a little higher on the same item. This
            # keeps the top edge below the beard without twisting the wrist.
            side_rest = view == 2 and name in ('stand', 'advance', 'pass', 'plant', 'palm', 'drive')
            pivot = GRIP
            if index == 1:
                if name == 'brace' and view <= 2:
                    pivot -= (11, 12, 9)[view]
                elif side_rest:
                    pivot -= 8
            prop, dx, dy = equipped(view, index == 1, angle, behind, 7 if name == 'brace' else 5, pivot)
            left, top = round(px*AA) + dx, round(py*AA) + dy
            assert 0 <= left <= W*AA-prop.width and 0 <= top <= H*AA-prop.height, (name, view, p)
            cell.alpha_composite(prop, (left, top))
            if index == 0 and name in ('strike', 'low'):
                a = radians(angle)
                edge = projected_edge(view, angle > 0)
                along = pivot - 11
                sockets['axeRelease'] = (round(px + edge*cos(a) + along*sin(a)),
                                         round(py + edge*sin(a) - along*cos(a)))
    cell = cell.resize((W, H), Image.Resampling.LANCZOS)
    cell.paste((0, 0, 0, 0), mask=cell.getchannel('A').point([255] * 6 + [0] * 250))
    if reverse:
        cell = ImageOps.mirror(cell)
        sockets = {s: (W-1-u, v) for s, (u, v) in sockets.items()}
        feet = [-feet[2], feet[3], -feet[0], feet[1]]
    for key, point in sockets.items():
        assert cell.getpixel(point)[3] >= 128, (name, direction, grip, key, point)
    return cell, feet, sockets



def choreography():
    poses, actions = [], {}

    def add(action, seq, phases=None, continuation=None, **opts):
        indices = []
        for frame in seq:
            if frame not in poses:
                poses.append(frame)
            indices.append(poses.index(frame))
        assert all(a != b for a, b in zip(indices, indices[1:]))
        if phases:
            assert len(phases) == len(seq) and phases == sorted(set(phases)) and .52 in phases
            opts.update(phaseStarts=phases, bossPhaseAnchors=[.52, .82], bossHoldFacingOnRecovery=True)
        if continuation is not None:
            opts['bossContinuationFrame'] = continuation
        actions[action] = dict(frames=len(seq), frameIndices=indices, **opts)

    def cel(name, grip='both', reverse=False):
        return name, grip, reverse

    for state in ('both', 'left', 'right', 'empty'):
        suffix = '' if state == 'both' else '_' + state
        stand, brace, run = (cel(p, state) for p in ('stand', 'brace', 'drive'))
        add('idle' + suffix, [stand])
        add('idle_open_' + state, [brace])
        add('hit' + suffix, [cel('hit', state)])
        # The two contacts share a passing pose, selected by distance travelled.
        stride = ([cel('advance'), cel('pass'), cel('plant'), cel('pass')]
                  if state == 'both' else [stand, cel('plant', state)])
        add('walk' + suffix, stride, loop=True, fps=7, strideMetres=1.65)
        if state == 'both':
            add('axe_cutoff', [stand, brace, run, brace], [0, .075, .52, .833])
            add('axe_rage', [stand, cel('hit'), cel('roar'), brace], [0, .125, .52, .844])
        else:
            add('axe_cutoff' + suffix, [stand, run, brace], [0, .52, .833])
            add('axe_rage' + suffix, [stand, brace], [0, .52])
    add('death', [cel('hit', 'empty'), cel('kneel', 'empty')], fps=5, phaseStarts=[0, .5])

    brace = cel('brace')
    for hand in ('left', 'right'):
        right = hand == 'right'
        lift, strike, low = [cel(p, 'both', right) for p in ('coil', 'strike', 'low')]
        # L-R-L light chain. The third hit skips the opening foot plant.
        # The second cut starts straight from the previous forward lean.
        if right:
            add('axe_diagonal', [lift, strike, low, brace], [0, .52, .631, .867])
            add('axe_wide_right', [lift, strike, low, brace], [0, .52, .638, .841])
        else:
            add('axe_low', [brace, lift, strike, low, brace], [0, .155, .52, .662, .868], 1)
            add('axe_wide_left', [brace, lift, strike, low, brace],
                [0, .145, .52, .657, .841], 1)
        guard = cel('brace', hand)
        add('axe_low_' + hand, [guard, cel('coil', hand, right), cel('low', hand, right), guard],
            [0, .12, .52, .832])

    # Grip changes at release and again when a projectile expires. All variants
    # share one clock. Returning early plants the hand instead of rewinding.
    first = [cel('stand'), brace, cel('coil')]
    add('axe_throw_left', first + [cel('palm', 'right'), cel('brace', 'right')],
        [0, .075, .24, .52, .858], 1)
    add('axe_throw_left_both', first + [brace, cel('stand')], [0, .075, .24, .52, .858], 1)
    for state, suffix in [('empty', ''), ('left', '_left'), ('both', '_both')]:
        windup = 'right' if state == 'empty' else 'both'
        release = cel('palm', state, True) if state != 'both' else brace
        add('axe_throw_right' + suffix,
            [cel('brace', windup), cel('coil', windup, True), release, cel('stand', state)],
            [0, .10, .52, .858])
    return poses, actions


def build():
    poses, actions = choreography()
    count = len(poses) * 8
    sockets = {key: [None]*count for key in ('axeRelease', 'axeThrowLeft', 'axeThrowRight')}
    boots, origins, stamps = [], [], []
    for direction in range(8):
        for name, grip, reverse in poses:
            cell, feet, points = render(name, direction, grip, reverse)
            x0, y0, x1, y1 = cell.getbbox()
            # The virtual sheet already leaves four pixels between cels.
            # The packer samples two on each side for filtering.
            assert x0 >= 0 and y0 >= 0 and x1 < W and y1 < H
            i = len(stamps)
            for key, (x, y) in points.items():
                sockets[key][i] = [x - x0, y - y0]
            boots.append(feet)
            origins.append([CX - x0, GROUND - y0])
            stamps.append((i, cell.crop((x0, y0, x1, y1))))

    # Virtual sheet for deriving the relief texture and packing the real
    # runtime pages. Transparent gutters allow exact whole-cel mirror reuse.
    width = 3200
    x = y = 2
    shelf = 0
    rects = [None]*count
    for i, frame in sorted(stamps, key=lambda pair: -pair[1].height):
        if x + frame.width + 2 > width:
            x, y, shelf = 2, y+shelf+4, 0
        rects[i] = [x, y, *frame.size]
        x += frame.width + 4
        shelf = max(shelf, frame.height)
    image = Image.new('RGBA', (width, y+shelf+2))
    for i, frame in stamps:
        image.paste(frame, tuple(rects[i][:2]))
    return {'mordran': image}, dict(columns=len(poses), actions=actions, perFrameRects=rects,
            perFrameOrigins=origins, perFrameBoots=boots, frameSockets=sockets)


def install():
    sheets, layout = build()
    bake = runpy.run_path(str(ROOT / 'source-art/encounters/enemy-relief/bake.py'))['bake']
    relief = bake(sheets['mordran'])
    relief.quantize(256, dither=Image.Dither.NONE).save(OUT / 'surface-relief.png', optimize=True)
    fallen = paintings('prone', 1, 1)[0, 0][0]
    fallen.thumbnail((286, 145), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (296, 151))
    canvas.paste(fallen, (5, 148 - fallen.height))
    canvas.save(OUT / 'fallen.png', optimize=True)
    manifest = dict(relief=dict(image='surface-relief.png', regions={'mordran': [0, 0, *relief.size]}, sheen=.4),
                    fallen=dict(image='fallen.png', width=2.4294, duration=.8, impact=.73, roll=.92, tuck=.31),
                    revision='mordran-field-v4', frameWidth=W, frameHeight=H, origin=[CX, GROUND],
                    image='mordran.png', directions=BASE['DIRECTIONS'], steadyFrames=True, alphaThreshold=.025,
                    camera=dict(worldUnitsPerPixel=.0138), **layout)
    text = ['  ' + json.dumps(k) + ': ' + json.dumps(v, separators=(',', ':')) for k, v in manifest.items()]
    (OUT / 'manifest.json').write_bytes(('{\r\n' + ',\r\n'.join(text) + '\r\n}\r\n').encode())
    packer = runpy.run_path(str(ROOT / 'src/cocos/tools/pack-boss-atlases.py'))
    print(packer['pack'](OUT, True, True, True))
    materials = runpy.run_path(str(ROOT / 'tools/design/pack-boss-materials.py'))
    materials['main']('BOSS_R1')


if __name__ == '__main__':
    install()

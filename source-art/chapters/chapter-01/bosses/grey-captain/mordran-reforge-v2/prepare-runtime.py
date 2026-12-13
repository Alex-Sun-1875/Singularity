"""Pack selected whole-body paintings without changing hands, weapons or anatomy."""

import hashlib
import json
from pathlib import Path

from PIL import Image

SOURCE = Path(__file__).resolve().parent
ROOT = next(parent for parent in SOURCE.parents if (parent/'src/cocos').is_dir())
RUNTIME = ROOT/'src/cocos/assets/resources/chapters/chapter-01/bosses/grey-captain/appearance'
MOTION = SOURCE/'runtime/base-poses/frames.json'
ART = SOURCE/'runtime/approved-costume'
DIRECTIONS = ['down', 'downright', 'right', 'upright', 'up', 'upleft', 'left', 'downleft']
WIDTH, HEIGHT = 192, 216
ORIGIN = (96, 205)


def load_artwork():
    data = json.loads(MOTION.read_text(encoding='utf-8'))
    sheet = Image.open(ART/'base.png').convert('RGBA')
    artwork = {
        pose: [sheet.crop((direction*WIDTH, row*HEIGHT, (direction+1)*WIDTH, (row+1)*HEIGHT))
               for direction in range(len(DIRECTIONS))]
        for row, pose in enumerate(data['poses'])
    }
    for variant, suffix in (('dual', ''), ('single', '_solo')):
        sheet = Image.open(ART/f'{variant}.png').convert('RGBA')
        for hand_index, hand in enumerate(('right', 'left')):
            for pose_index, pose in enumerate(('lift', 'sweep')):
                name = f'swing_{hand}_{pose}{suffix}'
                x = (hand_index*2+pose_index)*WIDTH
                artwork[name] = [sheet.crop((x, direction*HEIGHT, x+WIDTH, (direction+1)*HEIGHT))
                                 for direction in range(len(DIRECTIONS))]
    downstrokes = Image.open(ART/'downstrokes.png').convert('RGBA')
    downstroke_width, remainder = divmod(downstrokes.width, 4)
    if remainder or downstrokes.height != len(DIRECTIONS) * HEIGHT:
        raise ValueError('Unexpected downstroke sheet dimensions')
    for col, name in enumerate(('swing_right_downstroke', 'swing_left_downstroke',
                                'swing_right_downstroke_solo', 'swing_left_downstroke_solo')):
        x = col*downstroke_width
        artwork[name] = [downstrokes.crop((x, direction*HEIGHT, x+downstroke_width, (direction+1)*HEIGHT))
                         for direction in range(len(DIRECTIONS))]
    sockets = {'axeRelease': json.loads((ART/'axe-release.json').read_text(encoding='utf-8'))}
    sockets.update(json.loads((ART/'throw-release.json').read_text(encoding='utf-8')))
    return artwork, data['actions'], sockets


def add_swings(actions):
    idle = actions['idle']['sequence'][0]
    left_guard = actions['idle_left']['sequence'][0]
    right_guard = actions['idle_right']['sequence'][0]
    drive = actions['axe_cutoff']['sequence'][2]

    def swing(entry, hand, guard=idle):
        suffix = '_solo' if guard != idle else ''
        lift = f'swing_{hand}_lift{suffix}'
        downstroke = f'swing_{hand}_downstroke{suffix}'
        sweep = f'swing_{hand}_sweep{suffix}'
        return dict(sequence=[entry, lift, downstroke, sweep, sweep, guard], phaseStarts=[0, .12, .35, .52, .82, .94],
                    bossPhaseAnchors=[.52, .82], bossHoldFacingOnRecovery=True)

    actions.update({
        'axe_low': swing(idle, 'left'),
        'axe_diagonal': swing('swing_left_sweep', 'right'),
        'axe_return': swing('swing_right_sweep', 'left'),
        'axe_low_left': swing(left_guard, 'left', left_guard),
        'axe_low_right': swing(right_guard, 'right', right_guard),
        'axe_wide_left': swing(idle, 'left'),
        'axe_wide_follow': swing(drive, 'left'),
        'axe_wide_right': swing('swing_left_sweep', 'right'),
    })
    actions['attack_sword'] = actions['axe_low']
    # Plant the lead boot before the wide cut. After a charge it is planted already.
    # The reciprocal cleaves retain the preceding planted cel while the hips turn.
    wide = actions['axe_wide_left']
    wide['sequence'].insert(1, drive)
    wide['phaseStarts'] = [0, .07, .19, .39, .52, .82, .95]
    actions['axe_wide_follow']['phaseStarts'] = [0, .10, .37, .52, .82, .95]
    actions['axe_wide_right']['phaseStarts'] = [0, .10, .32, .52, .82, .95]
    for clip in ('axe_throw_left', 'axe_throw_left_both', 'axe_throw_right_left'):
        actions[clip]['bossContinuationFrame'] = 1


def boot_landmarks(frame, origin):
    """Registered screen-left and screen-right soles, in pixels relative to the ground origin."""
    alpha = frame.getchannel('A').point(lambda value: 255 if value >= 120 else 0)
    left, top, right, bottom = alpha.getbbox()
    cutoff = bottom - round((bottom - top) * .22)
    columns = []
    for x in range(left, right):
        ink = alpha.crop((x, cutoff, x + 1, bottom)).getbbox()
        if ink:
            columns.append((x, cutoff + ink[3] - 1, ink[3] ** 2))
    # Each boot has a long flat sole. Weight its low pixels more than a
    # neighboring cloak hem. In profile the two projected soles may overlap.
    split = (columns[0][0] + columns[-1][0]) / 2
    for _ in range(5):
        groups = [[p for p in columns if (p[0] <= split) == left_side] for left_side in (True, False)]
        if not all(groups):
            groups = [columns, columns]
            break
        centers = [sum(x * w for x, _, w in group) / sum(w for _, _, w in group) for group in groups]
        split = sum(centers) / 2
    points = []
    for group in groups:
        sole = max(y for _, y, _ in group)
        contact = [x for x, y, _ in group if y >= sole - 3]
        points.extend((round(sum(contact) / len(contact) - origin[0]), origin[1] - sole))
    return points


def pack_body(artwork, actions, sockets, sheets=None):
    used = list(dict.fromkeys(pose for clip in actions.values() for pose in clip['sequence']))
    downstrokes = [pose for pose in used if '_downstroke' in pose]
    base = [pose for pose in used if pose not in downstrokes]
    poses = base+downstrokes
    count = len(poses)*len(DIRECTIONS)
    rects, origins, boots = [None]*count, [None]*count, [None]*count
    frame_sockets = {name: [None]*count for name in sockets}
    page_for_pose = {}
    first_page = set(base[:len(base)//2])
    # The rear-right armor opening shares its art with the opened-armor stride.
    first_page.add(actions['axe_rage']['sequence'][1])
    pages = (
        ('whole-body.png', first_page, (1920, 2048)),
        ('whole-body-2.png', set(base)-first_page, (1920, 2048)),
        ('downstrokes.png', set(downstrokes), (1280, 1152)),
    )
    for filename, page_poses, dimensions in pages:
        stamps = []
        for slot, pose in enumerate(poses):
            if pose not in page_poses:
                continue
            page_for_pose[pose] = filename
            for direction, frame in enumerate(artwork[pose]):
                bounds = frame.getchannel('A').getbbox()
                if bounds is None:
                    raise ValueError(f'Empty sprite: {pose}/{DIRECTIONS[direction]}')
                x0, y0, x1, y1 = bounds
                x0, y0 = max(0, x0-1), max(0, y0-1)
                x1, y1 = min(frame.width, x1+1), min(frame.height, y1+1)
                index = direction*len(poses)+slot
                center_padding = (frame.width - WIDTH) // 2
                boots[index] = boot_landmarks(frame, (ORIGIN[0] + center_padding, ORIGIN[1]))
                origins[index] = [ORIGIN[0]+center_padding-x0, ORIGIN[1]-y0]
                for name, samples in sockets.items():
                    point = samples[pose][direction] if pose in samples else None
                    if point is not None:
                        px, py = point
                        if not (x0 <= px < x1 and y0 <= py < y1 and frame.getpixel((px, py))[3] >= 128):
                            raise ValueError(f'{name} is outside the painted cel: {pose}/{DIRECTIONS[direction]} {point}')
                        frame_sockets[name][index] = [px-x0, py-y0]
                stamp = frame.crop((x0, y0, x1, y1))
                transparent = stamp.getchannel('A').point([255] + [0] * 255)
                stamp.paste((0, 0, 0, 0), mask=transparent)
                stamps.append((index, stamp))
        stamps.sort(key=lambda stamp: stamp[1].height, reverse=True)
        page = Image.new('RGBA', dimensions)
        x, y, shelf = 1, 1, 0
        packed_rects = {}
        for index, frame in stamps:
            key = (frame.size, hashlib.sha256(frame.tobytes()).digest())
            shared = packed_rects.get(key)
            if shared is not None:
                rects[index] = shared
                continue
            if x+frame.width+1 > page.width:
                x, y, shelf = 1, y+shelf+2, 0
            if y+frame.height+1 > page.height:
                raise ValueError(f'Atlas exceeds texture size: {filename}')
            page.paste(frame, (x, y))
            rects[index] = [x, y, frame.width, frame.height]
            packed_rects[key] = rects[index]
            x += frame.width+2
            shelf = max(shelf, frame.height)
        page = page.crop((0, 0, page.width, y+shelf+1))
        if sheets is None:
            page.save(RUNTIME/filename, optimize=True)
        else:
            sheets[Path(filename).stem] = page
    packed = {}
    for name, clip in actions.items():
        sequence = clip['sequence']
        packed[name] = dict(frames=len(sequence), frameIndices=[poses.index(pose) for pose in sequence],
                            frameImages=[page_for_pose[pose] for pose in sequence],
                            **{key: value for key, value in clip.items() if key != 'sequence'})
    return dict(columns=len(poses), perFrameRects=rects, perFrameOrigins=origins,
                frameSockets=frame_sockets, perFrameBoots=boots, actions=packed)


if __name__ == '__main__':
    artwork, actions, sockets = load_artwork()
    add_swings(actions)
    manifest = dict(revision='mordran-v47-planted-axe-chain', frameWidth=WIDTH, frameHeight=HEIGHT,
                    origin=ORIGIN, image='whole-body.png', directions=DIRECTIONS, steadyFrames=True,
                    alphaThreshold=.025, camera={'worldUnitsPerPixel': .0138},
                    **pack_body(artwork, actions, sockets))
    (RUNTIME/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')

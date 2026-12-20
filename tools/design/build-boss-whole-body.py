"""Build independent boss atlases from complete painted exposures."""
import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import art_work

from boss_palette import grade, match_palette, palette_delta
from actor_runtime_path import RESOURCES, actor_runtime_path

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'source-art/encounters/boss-whole-body'
FACINGS = ('down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright')
DIAGONALS = ('downleft', 'upleft', 'upright', 'downright')
NEIGHBORS = dict(zip(DIAGONALS, (('down','left'),('left','up'),('up','right'),('right','down'))))
PACK_RATIO = .72

# The input atlas and the authored output keep their existing concept IDs.
SOURCES = {
    'grey': ('captain', 'grey-full', 'attack_sword', {'downleft':1,'upright':2,'downright':3}),
    'forge': ('elite-05', 'reclaimer-full', 'attack_sword', dict(zip(DIAGONALS, range(4)))),
    'chain': ('elite-06', 'chainwell-full', 'attack_sword_step2', {}),
    'roadblock': ('captain', 'roadblock-full', 'attack_sword', {'downleft':1,'upright':2,'downright':3}),
    'ridge': ('ridgebreaker', 'ridge-full', 'attack_sword', dict(zip(DIAGONALS, range(4)))),
    'ash': ('boss-r3', 'ash-full', 'spell', {'upleft':1,'upright':2,'downright':3}),
    'crown': ('boss-r4', 'crown-full', 'attack_sword', dict(zip(DIAGONALS, range(4)))),
    'oath': ('elite-06', 'oath-sentinel', 'attack_sword', {}),
}


def json_read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def save_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def asset_id(path, kind):
    return str(uuid5(NAMESPACE_URL, f'singularity/boss-whole-body/{path}/{kind}'))


def write_metadata(dest, source, path):
    if not dest.with_suffix('.meta').exists():
        save_json(dest.with_suffix('.meta'), {
            'ver': '1.2.0', 'importer': 'directory', 'imported': True,
            'uuid': asset_id(path, 'directory'), 'files': [], 'subMetas': {}, 'userData': {},
        })
    for inherited, authored in [('atlas.png', 'whole-body.png'), ('manifest.json', 'manifest.json')]:
        if (dest / f'{authored}.meta').exists():
            continue
        data = json_read(source / f'{inherited}.meta')
        value = json.dumps(data, indent=2).replace(data['uuid'], asset_id(path, authored))
        value = value.replace('"atlas"', '"whole-body"')
        (dest / f'{authored}.meta').write_text(value + '\n', encoding='utf-8')


def cell(image, cols, rows, x, y):
    return image.crop((round(x*image.width/cols), round(y*image.height/rows),
                       round((x+1)*image.width/cols), round((y+1)*image.height/rows)))


def bounds(frame, level=25):
    return frame.getchannel('A').point(lambda a: 255 if a >= level else 0).getbbox()


def clean_painting(frame):
    pixels = np.array(frame)
    alpha = pixels[:, :, 3]
    components, _ = label(alpha > 110, np.ones((3, 3)))
    count = np.bincount(components.ravel())
    count[0] = 0
    if not count.max():
        raise ValueError('empty boss art')
    largest = components == count.argmax()
    pixels[:, :, 3] = np.where(largest, np.minimum((alpha.astype('int32')-110)*3, 255), 0)
    result = Image.fromarray(pixels)
    return result.crop(result.getbbox())


def ochre_trim(frame):
    pixels = np.array(frame)
    red, green, blue = pixels[..., :3].astype('float32').transpose(2, 0, 1)
    warm = np.clip((red-green-14)/42, 0, 1) * np.clip((red-blue-26)/36, 0, 1)
    pixels[..., 1] = np.clip(green + warm*20, 0, 255)
    return Image.fromarray(pixels)


def pinned_frame(frame, x, y, factor):
    """Apply a single uniform scale and preserve the ground-contact point."""
    cropped = bounds(frame)
    left, top, right, bottom = cropped
    image = frame.crop((left, top, right, bottom))
    image = image.resize((round(image.width*factor), round(image.height*factor)), Image.Resampling.LANCZOS)
    return image, [round((x-left)*factor, 4), round((y-top)*factor, 4)]


def standing_axis(frame):
    alpha = np.asarray(frame.getchannel('A'))
    _, head = np.where(alpha[round(frame.height*.06):round(frame.height*.14)] > 100)
    return float(np.median(head))


def ground_axis(frame):
    alpha = np.asarray(frame.getchannel('A'))
    _, feet = np.where(alpha[-max(4,round(frame.height*.09)):] > 120)
    return (float(feet.min()) + float(feet.max()) + 1) / 2


def paint_row(poses, body_height, form):
    ready, first, second, strike = poses
    base = body_height / ready.height
    axis = ground_axis(ready)
    head_adjustment = (standing_axis(ready) - axis)*base
    result = [pinned_frame(ready, axis, ready.height, base)]
    if form == 'statues':
        for pose in poses[1:]:
            result.append(pinned_frame(pose, ground_axis(pose), pose.height, base))
    else:
        for pose in (first, second):
            scale = body_height / pose.height if form == 'human' else base
            foot = standing_axis(pose)-head_adjustment/scale if form == 'human' else ground_axis(pose)
            result.append(pinned_frame(pose, foot, pose.height, scale))
        result.append(pinned_frame(strike, ground_axis(strike), strike.height, base))
    return result


def actions_for(kind, count):
    def clip(frames, starts=None, **options):
        return {'frames':len(frames),'frameIndices':frames,
                **({'phaseStarts':starts} if starts else {}), **options}
    actions = {'idle':clip([0],loop=True), 'hit':clip([0])}
    if kind != 'chain':
        actions['walk'] = clip([1,2],[0,.5],loop=True,fps=8)
    if kind in ('grey','roadblock','ridge'):
        actions['attack_sword'] = clip([0,3,4,5],[0,.23,.50,.82])
    else:
        actions['attack_sword'] = clip([0,3,0],[0,.50,.83])
    if kind == 'chain':
        for step in range(3):
            actions[f'attack_sword_step{step}'] = clip([0,step+1,0],[0,.50,.83])
        actions['attack_sword'] = actions['attack_sword_step0']
    if kind in ('grey','roadblock'):
        actions['hit'] = clip([6])
        actions['death'] = clip([7,8,9],fps=4)
    if kind in ('ash','oath'):
        actions['spell'] = actions['attack_sword']
    if kind == 'oath' and count == 6:
        for step in range(3):
            actions[f'attack_sword_step{step}'] = clip([0,step+3,0],[0,.50,.83])
        actions['spell'] = actions['attack_sword_step2']
    return actions


def original_rows(source, manifest, kind, strike):
    directions = manifest['directions']
    columns = manifest['columns']
    actions = manifest['actions']
    unit = manifest['camera']['worldUnitsPerPixel']
    sources = {}
    def get(d, action, col, idle_height=None, stand=False):
        clip = actions[action]
        file = clip.get('image',manifest['image'])
        if file not in sources:
            sources[file] = Image.open(source / file).convert('RGBA')
        f = cell(sources[file], columns, len(directions), col, directions.index(d))
        index = directions.index(d)*columns+col
        px, py = clip.get('perFrameOrigins',manifest['perFrameOrigins'])[index]
        ratio = clip.get('worldUnitsPerPixel',unit) / unit
        left, top, right, bottom = bounds(f)
        if stand and idle_height is not None:
            ratio = idle_height / (py-top)
        if kind == 'roadblock':
            f = ochre_trim(f)
        return pinned_frame(f,px,py,PACK_RATIO*ratio), (py-top)*ratio
    result, heights = {}, {}
    for d in directions:
        idle, heights[d] = get(d,'idle',0)
        if kind == 'chain':
            result[d] = [idle]
            for i in (1,2,3):
                frame, origin = get(d,strike,i)[0]
                result[d].append((match_palette(frame, (idle[0],), strength=.75), origin))
            continue
        walk = actions['walk']['frameIndices']
        normal = kind not in ('forge','ridge')
        result[d] = [idle, *(get(d,'walk',i,heights[d],normal)[0]
                            for i in (walk[0],walk[len(walk)//2] if len(walk)>2 else walk[1]))]
        seq = [1,2,3] if kind in ('grey','roadblock') else [3,4,5] if kind=='ridge' else [3]
        result[d].extend(get(d,strike,i)[0] for i in seq)
        if kind in ('grey','roadblock'):
            result[d].extend([get(d,'hit',0)[0], *(get(d,'death',i)[0] for i in (1,2,3))])
            result[d][3:] = [(match_palette(frame, (idle[0],), limits=(9,6,6), strength=.7), origin)
                             for frame,origin in result[d][3:]]
    return result, heights


def generated_row_key(kind, poses, size):
    form = 'statues' if kind=='chain' else 'beast' if kind in ('forge','ridge') else 'human'
    ready, first, second, contact = paint_row(poses,size,form)
    if kind == 'ridge':
        return [ready,first,second,ready,contact,ready]
    if kind in ('grey','roadblock'):
        return [ready,first,second,contact,ready,ready,ready,ready,ready,ready]
    return [ready,first,second,contact]


def paint_diagonals(rows, heights, kind, columns):
    if not columns:
        return
    sheet = Image.open(ART/f'{kind}-diagonals.png').convert('RGBA')
    for direction, column in columns.items():
        pair = NEIGHBORS[direction]
        body_height = np.mean([heights[d] for d in pair])*PACK_RATIO
        if kind == 'ridge' and direction in ('upleft','upright'):
            phases = []
            for row in range(4):
                frame = clean_painting(cell(sheet,4,4,2,row))
                if (row < 3) == (direction == 'upright'):
                    frame = frame.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                phases.append(frame)
        else:
            phases = [clean_painting(cell(sheet,4,4,column,row)) for row in range(4)]
        if kind == 'roadblock':
            phases = [ochre_trim(frame) for frame in phases]
        correction = palette_delta(phases[0], [rows[d][0][0] for d in pair])
        phases = [grade(frame, correction) for frame in phases]
        rows[direction] = generated_row_key(kind,phases,body_height)


def oath_rows():
    rows = {}
    size = 179 * PACK_RATIO
    cardinals = ('down','left','up','right')
    moves = Image.open(ART/'oath-moves.png').convert('RGBA')
    for file, directions in [('oath-cardinals.png',cardinals),
                             ('oath-diagonals.png',DIAGONALS)]:
        with Image.open(ART/file) as sheet:
            for col,direction in enumerate(directions):
                frames = [clean_painting(cell(sheet,4,4,col,row)) for row in range(4)]
                row = paint_row(frames,size,'human')
                if direction in cardinals:
                    for phase in (0,1):
                        pose = clean_painting(cell(moves,4,2,col,phase))
                        axis = ground_axis(pose)
                        center = round(axis)
                        width = max(2,round(pose.height*.022))
                        alpha = np.array(pose.getchannel('A'))
                        top = np.flatnonzero((alpha[:,center-width:center+width+1]>105).sum(axis=1)>width)[0]
                        row.append(pinned_frame(pose,axis,pose.height,size/(pose.height-top)))
                else:
                    row.extend([row[3],row[3]])
                rows[direction] = row
    for direction, row in rows.items():
        colors = palette_delta(row[0][0], [rows[d][0][0] for d in NEIGHBORS[direction]]) if direction in NEIGHBORS else None
        rest = row[0][0]
        graded = {}
        for index,(frame,origin) in enumerate(row):
            if id(frame) not in graded:
                if index:
                    adjusted = match_palette(frame, (rest,), limits=(10,6,6), strength=.8)
                else:
                    adjusted = frame
                graded[id(frame)] = grade(adjusted, colors) if colors is not None else adjusted
            row[index] = graded[id(frame)], origin
    return rows


def pack(rows):
    width, gap = 1536, 4
    x = y = 2
    row_height = 0
    placements = []
    rects, origins = [], []
    seen = {}
    for images in rows.values():
        for image, origin in images:
            cache_key = id(image)
            if cache_key not in seen:
                if x+image.width+2>width:
                    x,y,row_height = 2,y+row_height+gap,0
                seen[cache_key] = [x,y,*image.size]
                placements.append((image,x,y))
                x += image.width+gap
                row_height = max(row_height,image.height)
            rects.append(seen[cache_key])
            origins.append(origin)
    result = Image.new('RGBA',(width,y+row_height+2))
    for image,x,y in placements:
        result.paste(image,(x,y))
    return result, rects, origins


def build(kind, source_id, target, strike, columns):
    source = actor_runtime_path(source_id)
    manifest = json_read(source/'manifest.json')
    concept = source_id+'/'+target
    dest = actor_runtime_path(concept)
    dest.mkdir(parents=True,exist_ok=True)
    if kind == 'oath':
        rows = oath_rows()
    else:
        rows, heights = original_rows(source,manifest,kind,strike)
        paint_diagonals(rows,heights,kind,columns)
        if kind in ('grey','roadblock'):
            cardinal_neighbor = {'downleft':'left','upright':'up','downright':'right'}
            for direction in columns:
                rows[direction][6:] = rows[cardinal_neighbor[direction]][6:]
    rows = {d:rows[d] for d in FACINGS if d in rows}
    count = len(next(iter(rows.values())))
    if any(len(row)!=count for row in rows.values()):
        raise ValueError(f'{kind}: inconsistent frame count by direction')
    atlas, rects, origins = pack(rows)
    atlas.save(dest/'whole-body.png', optimize=True)
    save_json(dest/'manifest.json', {
        'revision':f'{kind}-whole-body-v2-palette', 'frameWidth':184,'frameHeight':184,
        'origin':[92,170], 'image':'whole-body.png','columns':count,'directions':list(rows),
        'steadyFrames':True, 'alphaThreshold':.025,
        'camera':{'worldUnitsPerPixel':(.0108 if kind=='oath' else manifest['camera']['worldUnitsPerPixel'])/PACK_RATIO},
        'perFrameRects':rects,'perFrameOrigins':origins,'actions':actions_for(kind,count),
    })
    write_metadata(dest,source,concept)
    if kind == 'oath':
        portrait, _ = rows['down'][0]
        portrait = portrait.crop((round(portrait.width*.31),0,round(portrait.width*.92),round(portrait.height*.58)))
        portrait.thumbnail((118,118),Image.Resampling.LANCZOS)
        icon = Image.new('RGBA',(128,128))
        icon.paste(portrait,((128-portrait.width)//2,128-portrait.height))
        path=dest.parent/'portrait.png'
        icon.save(path)
        output_meta=path.with_suffix('.png.meta')
        if not output_meta.exists():
            meta = json_read(RESOURCES/'ui/boss-awareness/alpha.png.meta')
            value = json.dumps(meta,indent=2).replace(meta['uuid'],asset_id('oath-sentinel','portrait'))
            output_meta.write_text(value.replace('"alpha"','"portrait"')+'\n',encoding='utf-8')
    preview = Image.new('RGB',(120*len(rows),135*min(count,6)),(34,39,47))
    title = ImageDraw.Draw(preview)
    for col,(direction,row) in enumerate(rows.items()):
        for j,(image,_) in enumerate(row[:6]):
            frame = image.copy()
            frame.thumbnail((112,115))
            preview.paste(frame,(col*120+(120-frame.width)//2,j*135+130-frame.height),frame)
        title.text((col*120+5,4),direction,'white')
    preview.save(art_work.directory('boss-whole-body')/f'whole-boss-{kind}.jpg',quality=93)
    print(f'{kind}: {len(rows)} directions, {len(atlas.getbands())} channels, {atlas.size}')


if __name__ == '__main__':
    for boss, config in SOURCES.items():
        build(boss,*config)

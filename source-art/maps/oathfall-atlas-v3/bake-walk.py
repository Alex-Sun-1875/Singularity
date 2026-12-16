"""Export regional paintings, palace entrances and independent collision plans."""
import json
import shutil
import subprocess
import sys
import uuid
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from districts import districts
from painted_paths import base_regions, paintings, pair, survey_pins, surveys
from river_rooms import rooms
from river_walk import river_floor

source = Path(__file__).resolve().parent
root = source.parents[2]
resources = root/'src/cocos/assets/resources'
output = resources/'expedition'
regions = base_regions()
regions['82'] = dict(title='葬日龙狱', img='../oathfall-atlas-v2/08-sunshackle.png', start='1',
    sites={str(i): dict(name=name, xy=[x,y], spots=[[None, name, hint]]) for i,(name,x,y,hint) in enumerate([
        ('悬街断口',247,500,'脚下是悬街。沿环道绕过心石，两侧都能走到龙首。'),
        ('西翼锁',166,274,'西翼铁索一直绷到下方的街区。'),
        ('厄兰图斯',346,175,'双翼撑住悬街，爪下的那一枚心石正在跳动。'),
        ('东翼锁',839,256,'东翼锁旁的踏步回到悬街断口。'),('东爪断台',659,177,'龙爪下方的金链绷得笔直。')],1)},
    roads=['1-310,399-218,360-2','2-245,203-3','4-718,183-5','4-750,351-588,395-316,399-1'])
regions.update(districts)


def publish(key, region):
    image = (source/(paintings[key] if key in paintings else region['img'])).resolve()
    with Image.open(image) as art:
        assert art.size == (1536, 1024), image
    if image.is_relative_to(resources):
        return image.relative_to(resources).with_suffix('').as_posix()
    target = output/key/'painting.png'
    shutil.copyfile(image, target)
    meta = target.with_suffix('.png.meta')
    if not meta.exists():
        template = (resources/'atlas/riverbend.png.meta').read_text(encoding='utf8')
        uid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'singularity/expedition/'+key+'/painting'))
        meta.write_text(template.replace(json.loads(template)['uuid'], uid)
                        .replace('"riverbend"', '"painting"'), encoding='utf8')
    return target.relative_to(resources).with_suffix('').as_posix()


def obstacles(floor, width, depth):
    """Merge consecutive closed runs in the actor's half-metre grid."""
    mask = np.asarray(floor.resize((2*width, 2*depth), Image.Resampling.BOX)) < 128
    previous = {}
    rectangles = []
    for row, cells in enumerate(mask):
        changes = np.flatnonzero(np.diff(np.r_[False, cells, False])).tolist()
        current = {}
        for a, b in zip(changes[::2], changes[1::2]):
            rect = previous.get((a, b))
            if rect is None:
                rect = [a, row, b-a, 0]
                rectangles.append(rect)
            rect[3] += 1
            current[a, b] = rect
        previous = current
    return rectangles


def corridor_floor(corridors, pins):
    # Temporary painting-only maps do not have surveyed shore geometry.
    floor = Image.new('L', (1536, 1024))
    draw = ImageDraw.Draw(floor)
    for span, runs in corridors.items():
        for run in runs:
            route = [pair(t) if ',' in t else pins[t] for t in run.split()]
            points = [(2*x, 2*y) for x, y in route]
            draw.line(points, fill=255, width=span*2, joint='curve')
            for x, y in points:
                draw.ellipse((x-span, y-span, x+span, y+span), fill=255)
    return floor


def bake(key):
    region = regions[key]
    width = 360 if key in rooms else 66 if key == '82' else 240 if key in ('71', '81') else 192
    depth = width*2//3
    pins = survey_pins(key, region)
    def world(x, y):
        return [round((x-384)*width/768, 4), round((y-256)*width/768, 4)]
    floor = river_floor(output/key, width) if key in rooms else corridor_floor(surveys[key][1], pins)
    sites = {i: [s['name'], *world(*pins[i]), s['spots'][0][2]] for i, s in region['sites'].items()}
    paths = []
    for trail in region['roads']:
        ends = trail.split('@')[0].split('-')
        paths.append([ends[0], ends[-1]])
    plan = dict(name=region['title'], width=width, depth=depth,
                spawn=region['start'], sites=sites, paths=paths, blocked=obstacles(floor, width, depth))
    if key not in rooms and key != '6':
        plan['painting'] = publish(key, region)
    if key == '71':
        # Real breaks in the imperial road. Travel between the painted
        # cable stations and the isolated spring uses paired rune circles.
        plan['crossings'] = [['8', '19'], ['8', '18'], ['18', '21']]
    if key in rooms:
        plan['rooms'] = rooms[key]
        fronts = json.loads((output/key/'objects.json').read_bytes()).get('frontages', {})
        plan['inspect'] = {}
        for i in rooms[key]:
            x, y = pins[i]
            u, v, size = fronts.get(i, (x, y-6, 9.375))
            half = size*384/width
            plan['inspect'][i] = [*world(min(x-3, u-half), min(y-3, v-15)),
                                  *world(max(x+3, u+half), max(y+3, v))]
    # Keep the shared doorway and the regional gate independently selectable.
    if key in ('3', '6'):
        site, front, hall, name, box = {
            '3': ('8', 'river-front', 'bell-hall', '沉钟会盟殿', (335, 120, 401, 192)),
            '6': ('13', 'crown-front', 'crown-hall', '黑冠敕令宫', (408, 8, 462, 59)),
        }[key]
        if key == '6':
            plan['painting'] = 'expedition/interiors/' + front
        plan.setdefault('rooms', {})[site] = [hall, name]
        plan.setdefault('inspect', {})[site] = [*world(*box[:2]), *world(*box[2:])]
    (output/key/'plan.json').write_text(json.dumps(plan, ensure_ascii=False, separators=(',', ':'))+'\n',
                                      encoding='utf8')


if __name__ == '__main__':
    keys = sys.argv[1:] or list(surveys)
    for key in keys:
        bake(key)
    subprocess.run(['node', '--require', 'tsx/cjs', source/'align-trails.cjs', *keys],
                   cwd=root/'src/cocos', check=True)

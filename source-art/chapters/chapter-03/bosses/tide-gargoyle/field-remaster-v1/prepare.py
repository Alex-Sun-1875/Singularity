"""Rebuild Nailos from the approved whole-body poses and independent wing strokes."""
from pathlib import Path
import json
import runpy

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
COCOS = ROOT / 'src/cocos'
TARGET = COCOS / 'assets/resources/chapters/chapter-03/bosses/tide-gargoyle'
FIELD = ROOT / 'source-art/encounters/field-remaster-v1'
cut = runpy.run_path(str(FIELD / 'prepare.py'))['cut']
bake = runpy.run_path(str(FIELD.parent / 'enemy-relief/bake.py'))['bake']
DENSITY = .89  # common sampling density; preserve world distances below
DIRECTIONS = ['down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright']
# Scale, horizontal foot centre (fraction of crop), pixels from bottom to support.
# Calibrate to head, bell and planted claws. The slab, hook and spread wings never
# determine the size of the body. The two passes use opposite diagonal pairs.
CALIBRATION = [
    [(.86,.50,25),(.86,.50,30),(.86,.50,26),(.56,.50,15),(.84,.50,21),(.86,.50,34),(.86,.50,21),(.85,.50,22)],
    [(.86,.49,24),(.88,.48,30),(.89,.48,25),(.56,.48,16),(.86,.50,21),(.86,.45,34),(.86,.40,21),(.85,.48,22)],
    [(.91,.48,16),(.93,.48,21),(.95,.48,15),(.55,.44,15),(.86,.43,17),(.86,.45,30),(.88,.39,17),(.84,.44,18)],
    [(.60,.49,24),(.60,.49,24),(.60,.49,24),(.56,.48,21),(.90,.45,23),(.91,.44,24),(.89,.40,22),(.88,.52,23)],
    [(.91,.49,26),(.90,.49,30),(.90,.49,28),(.56,.50,23),(.84,.50,23),(.88,.43,27),(.88,.50,25),(.85,.50,24)],
]


# Each four-pose stroke is painted in full: lift, drop, sweep and follow-through.
# Facing left/right swaps the order of the near and far strokes. Mirror an entire
# view across directions only, never swap the bell mid-combo or run a clip backwards.
def strokes():
    front = cut(HERE/'sweep.png',4,3)[0]
    back = cut(HERE/'sweep-back.png',4,2)[1]
    pair = cut(HERE/'study'/'opposite-wing.png',2,2)
    near = cut(HERE/'return-left.png',4,3)
    far = cut(HERE/'return-right.png',4,3)
    diagonal, rear = cut(HERE/'return-rear.png',4,2)
    # Keep the far wing clear of the spine until it crosses over the head.
    far[2] = diagonal[:2] + far[2][2:]

    def stroke(images, *marks):
        assert len(images)==len(marks)==4
        return list(zip(images,marks))

    n1 = stroke(near[0],(.76,.40,24),(.76,.42,27),(.76,.46,40),(.76,.60,36))
    n2 = stroke(near[1],(.75,.48,17),(.76,.51,38),(.76,.56,28),(.76,.60,24))
    n3 = stroke(near[2],(.78,.68,25),(.78,.72,25),(.78,.73,25),(.78,.70,25))
    f1 = stroke(far[0],(.78,.41,24),(.78,.36,24),(.78,.42,46),(.78,.49,42))
    f2 = stroke(far[1],(.79,.41,18),(.79,.33,18),(.79,.36,22),(.79,.38,34))
    f3 = stroke(far[2],(.77,.72,26),(.77,.74,26),(.82,.36,27),(.82,.31,27))
    return [
        stroke(front,(.84,.67,24),(.84,.71,54),(.84,.57,64),(.84,.36,48)) +
        stroke(pair[0]+pair[1],(.513,.31,34),(.518,.26,39),(.51,.385,60),(.514,.565,74)),
        f1+n1, f2+n2, f3+n3,
        stroke(back,(.80,.32,26),(.81,.25,25),(.81,.36,25),(.80,.75,25)) +
        stroke(rear,(.78,.67,26),(.78,.75,26),(.78,.59,26),(.78,.22,26)),
        n3+f3, n2+f2, n1+f1,
    ]


def sheet():
    walk = cut(HERE/'wing.png', 5, 5)
    walk[3], front, back = cut(HERE/'brace.png', 3, 3)
    cast = cut(HERE/'cast.png', 4, 5)
    wings = strokes()
    # Use cropped logical frames for the normal map too. Pack-boss-atlases
    # collapses repeated and mirrored regions in the colour texture.
    atlas = Image.new('RGBA', (2048,4096))
    rects, origins, bounds = [], [], []
    x = y = bottom = 0
    for i,row in enumerate([0,1,2,3,4,3,2,1]):
        poses = [*walk[row][:3], (front+back)[row], *cast[row]]
        frames = list(zip(poses, CALIBRATION[row]))
        # The first stroke of a lateral view is the other side's second
        # stroke. Flip after resampling so both use exactly the same texels.
        flips = [1 <= i <= 3]*8 + [i not in (0,4)]*4 + [False]*4
        for (image, (scale, centre, drop)), mirror in zip(frames + wings[i], flips, strict=True):
            w,h = (round(n*scale*DENSITY) for n in image.size)
            sprite = image.resize((w,h), Image.Resampling.LANCZOS)
            if mirror:
                sprite = sprite.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                centre = 1-centre
            if x+w+12 > atlas.width:
                x,y = 0,bottom
            atlas.paste(sprite,(x+6,y+6))
            rects.append([x,y,w+12,h+12])
            origins.append([6+round(centre*w),6+h-round(drop*DENSITY)])
            a = sprite.getchannel('A')
            bounds.append([v+6 for v in a.point(lambda n:255 if n>56 else 0).getbbox()])
            x += w+12
            bottom = max(bottom,y+h+12)
    assert bottom <= atlas.height
    return atlas.crop((0,0,atlas.width,bottom)), dict(perFrameRects=rects,perFrameOrigins=origins,alphaBounds=bounds)


def actions():
    stand, lead, trail, brace, slab, hook, reach, roar = range(8)

    def clip(frames, times, contact, recovery):
        return dict(frameIndices=frames, phaseStarts=times, bossPhaseAnchors=[contact,recovery],
                    bossHoldFacingOnRecovery=True, loop=False)

    lift, start, middle, finish = range(8,12)
    # The handoff samples the recovery anchor. Hold the same painted endpoint
    # there so a return stroke goes straight back without a frame of recoil.
    sweep = clip([brace,lift,start,middle,finish,finish,brace,stand],
                 [0,.13,.40,.53,.67,.80,.81,.86], .40,.80)
    other_lift, other_start, other_middle, other_finish = range(12,16)
    follow = clip([finish,other_lift,other_start,other_middle,other_finish,other_finish,brace,stand],
                  [0,.105,.40,.53,.67,.80,.81,.86], .40,.80)
    return dict(
        idle=dict(frames=1, fps=1),
        walk=dict(frameIndices=[lead,stand,trail,stand], loop=True, strideMetres=1.70,
                  nominalSpeedMetresPerSecond=3.25),
        attack_sword=sweep,
        wing_from_hook=sweep,
        wing_return=follow,
        hook_cast=clip([brace,hook,reach,brace,stand], [0,.13,.49,.66,.80], .49,.66),
        spell=clip([brace,slab,reach,brace,stand], [0,.14,.49,.72,.82], .49,.72),
        stone_return=clip([brace,slab,reach,brace,stand], [0,.11,.49,.72,.82], .49,.72),
        pillars=clip([lead,reach,brace,trail,stand], [0,.15,.48,.79,.84], .48,.79),
        bell_burst=clip([lead,brace,roar,brace,stand], [0,.12,.48,.84,.91], .48,.84),
    )


def install():
    folder = TARGET / 'appearance'
    atlas, layout = sheet()
    surface = bake(atlas)
    padded = Image.new('RGB', (surface.width+4, surface.height+4), (128,128,0))
    padded.paste(surface, (2,2))
    padded.quantize(256, dither=Image.Dither.NONE).save(folder/'surface-relief.png', optimize=True)
    fallen = cut(HERE/'brace.png',3,3)[2][2]
    fallen.thumbnail((320,200),Image.Resampling.LANCZOS)
    fallen.save(folder/'fallen.png', optimize=True)
    manifest = dict(
        revision='nailos-field-v1', image='nailos.png', frameWidth=288, frameHeight=256,
        columns=16, origin=layout['perFrameOrigins'][0], directions=DIRECTIONS, steadyFrames=True, alphaThreshold=.035,
        camera=dict(worldUnitsPerPixel=.0146/DENSITY, projectedFootprint=True),
        relief=dict(image='surface-relief.png', regions=dict(nailos=[2,2,*surface.size]), sheen=.40),
        fallen=dict(image='fallen.png',width=3.5284,duration=.90,impact=.71,roll=.55,tuck=.42),
        **layout, actions=actions())
    lines = ['  '+json.dumps(k)+': '+json.dumps(v, separators=(',',':')) for k,v in manifest.items()]
    (folder/'manifest.json').write_bytes(('{\r\n'+',\r\n'.join(lines)+'\r\n}\r\n').encode())
    packer = runpy.run_path(str(COCOS/'tools/pack-boss-atlases.py'))
    print(packer['pack'](folder, True, True, True))


if __name__ == '__main__':
    install()

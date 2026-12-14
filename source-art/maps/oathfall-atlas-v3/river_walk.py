"""Bake Riverbend's field from the rendered coast, spans and scenery.

Do this offline. Manual movement and route search both consume the resulting
half-metre obstacle rectangles through the existing Navigation instance.
"""
import json

from PIL import Image, ImageDraw, ImageOps


# Riverbend atlas keys, see riverbend-field-v1/export.py. Flowers, ground
# cover, loose gravel and low outcrops are part of the walking surface.
GROUND_COVER = {'C6','C7','C8','F8','T4','T5','T6','T7','T8','T9'}
TREES = {'C3','C4','C5','V0','V1','V2','N6'}
ROCKS = {'C0','C1','C2','T0','T1','T2','T3'}


def river_floor(folder, width):
    # At 0.44 the riverbank shader blends rock and water in equal parts.
    with Image.open(folder/'layers.png') as layers:
        floor = layers.getchannel('R').point(lambda r: 255 if r < .44*255 else 0)
    layout = json.loads((folder/'objects.json').read_bytes())
    draw = ImageDraw.Draw(floor)
    scale, ppm = floor.width/768, floor.width/width

    # Riverbend.ts shares the end corners across adjoining quads. Interpolate
    # across each end, never along the span, to avoid gaps at the joints.
    # deck_art() paints a raised 32-pixel curb on each side of a 448px deck.
    curb = 32/448
    for key,*xy in layout['spans']:
        if key not in ('stone','timber'):
            continue
        corners = []
        for i, j in ((0,2),(2,0),(6,4),(4,6)):
            x = xy[i] + curb*(xy[j]-xy[i])
            y = xy[i+1] + curb*(xy[j+1]-xy[i+1])
            corners.append((x*scale,y*scale))
        draw.polygon(corners,255)

    sheet = folder.parent/'3' if folder.name in ('31','32','33') else folder
    with Image.open(sheet/'scenery.png') as atlas:
        alpha = atlas.getchannel('A')
    frames = {key:alpha.crop((x,y,x+w,y+h)) for key,(x,y,w,h) in layout['frames'].items()}
    for key,u,v,size in layout['props']:
        metres = abs(size)
        if key in GROUND_COVER or (key in ROCKS and metres < 1.65):
            continue
        x,base = u*scale,v*scale
        w = metres*ppm
        if (key in TREES and folder.name!='34') or key in ('N8','N2','W14'):
            # Trunks, braziers and posts are rooted at the foot, not at
            # the centre of the projected crown or the hanging lantern.
            r = ppm*(min(.44,metres*.10) if key in TREES else .27)
            draw.ellipse((x-r,base-2*r,x+r,base),0)
            continue
        if key=='H2':
            # Walk through the arch between its two piers.
            for side in (-1,1):
                cx = x+side*.37*w
                draw.rectangle((cx-.1*w,base-.17*w,cx+.1*w,base),0)
            continue
        # Buildings and rock faces are painted on the survey plane. Follow
        # their opaque contours to keep cut-out corners and shadows walkable.
        frame = frames[key]
        if size<0:
            frame = ImageOps.mirror(frame)
        h = w*frame.height/frame.width
        box = round(x-w/2),round(base-h),round(x+w/2),round(base)
        solid = frame.resize((box[2]-box[0],box[3]-box[1]),Image.Resampling.BOX)
        floor.paste(0,box,solid.point(lambda a: 255 if a>=128 else 0))
    return floor

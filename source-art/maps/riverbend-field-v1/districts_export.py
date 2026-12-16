"""Chapter 3. Rebuild the four coastal fields from their own painted surveys.
The game and both map views share the same surface weights and UV rectangles.
"""
import json
import math
import random
import subprocess
import sys
import uuid
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

source = Path(__file__).resolve().parent
atlas = source.parent / 'oathfall-atlas-v3'
sys.path.insert(0, str(atlas))
from painted_paths import pair, surveys

resources = source.parents[2] / 'src/cocos/assets/resources'
art = resources / 'flat2d/terrain-v1'
root = resources / 'expedition'
scale = 360 / 768
W, H = 768, 512
# Geography in original survey coordinates. Each entry names the landmark
# beside the landing, with its footprint in world metres.
fronts = {
    '31': 'A:Q0:7 B:D2:6 C:H8:3 D:Q1:8 E:H4:9 F:H5:5 G:crypt:6 H:T1:4 I:H5:5 J:S4:6 K:N8:1.7 L:D3:6 M:H8:3 N:Q1:7 O:H4:8 P:H7:5 Q:Q1:8 R:N0:11 S:R5:7 T:Q1:7',
    '32': 'A:D0:8 B:S3:6 C:D2:7 D:H8:3 E:H0:5 F:N6:5 G:H4:10 H:F4:6 I:N1:4 J:F4:6 K:H3:9 L:S4:6 M:N6:5 N:H5:5 O:N8:1.5 P:H7:5 Q:D0:7 R:S3:6 S:H0:5 T:H7:6',
    '33': 'A:Q2:8 B:H8:3 C:N1:5 D:D0:7 E:S4:7 F:D3:9 G:R5:9 H:H4:10 I:N1:5 J:H4:12 K:N1:5 L:H3:8 M:D3:7 N:Q2:9 O:N1:6 P:S3:7 Q:Q2:8 R:H7:5 S:N0:11 T:Q1:6',
    '34': 'A:V7:9 B:V2:7 C:V1:9 D:V6:7 E:V5:9 F:V7:6 G:V0:7 H:V3:8 I:bell:15 J:V2:7 K:V0:9 L:V1:7 M:V5:8 N:relic:8 O:V8:8 P:V2:7 Q:V6:6 R:V1:8 S:V7:7 T:V8:9'
}
# Individually drawn headlands, embankments, inlets and buildings. Site letters
# anchor the surveyed roads. Adjacent districts use the same unit as Riverbend.
# Final foot anchors relative to the landing centre. Split at real forks,
# keep the floor of a bridge clear, and moor boats on the water side.
front_offsets = {
    '31': dict(A=(-8,-8), B=(-15,-6), C=(-2,-6), E=(-14,-5), F=(13,-20),
               G=(0,-7), I=(-13,28), J=(2,-9), K=(-2,-7), L=(11,-4), M=(5,-6),
               N=(-1,-6), P=(5,-9), Q=(11,-10), R=(-9,-22), S=(11,-8)),
    '32': dict(A=(-9,-10), B=(4,-15), D=(0,-8), E=(-10,-6), H=(0,-9), I=(8,-7),
               J=(8,-10), L=(-7,-21), N=(23,-10), P=(-2,-8), Q=(-1,-9),
               R=(-7,-8), S=(2,-11), T=(-8,-9)),
    '33': dict(A=(0,-8), B=(7,-7), C=(-11,-6), D=(3,-9), F=(-7,-11), G=(4,-9),
               H=(14,-18), I=(-7,-8), K=(1,-7), L=(-11,-6), N=(-13,-5),
               O=(4,-7), P=(10,-5), S=(-30,-49), T=(-10,-6)),
    '34': dict(A=(-14,-10), B=(0,-10), C=(0,-11), D=(-13,-11), E=(4,-11), F=(-7,-14),
               G=(-14,-5), H=(4,-18), J=(14,-8), K=(0,-9), L=(0,-8), M=(-17,-4),
               N=(22,4), O=(16,-5), P=(5,-14), Q=(-2,-9), R=(18,-27), S=(0,-7), T=(0,-8)),
}
banks = {
    '31': [
        '17,155 42,65 109,29 151,75 122,134 88,154 113,226 144,274 195,270 255,247 310,247 323,305 240,322 210,348 261,380 228,457 121,489 91,391 18,427 3,362 78,307 40,240',
        '148,60 219,7 295,21 318,61 343,88 397,143 357,193 309,163 278,101 236,76',
        '155,177 210,143 243,166 245,201 212,221 160,216',
        '447,42 555,3 662,43 731,115 735,181 701,220 625,266 586,199 592,100 527,144 485,176 431,143',
        '332,139 381,140 419,167 404,207 367,198 334,174',
        '347,431 412,379 451,334 478,303 497,294 527,305 478,361 450,408 369,452 301,469 280,445',
        '589,406 568,366 599,323 628,307 684,286 754,348 751,438 705,455 637,426'
    ],
    '32': ['29,30 150,9 221,46 332,10 424,58 592,6 699,55 747,194 696,229 734,291 707,432 626,472 496,448 359,491 240,450 132,495 20,416 64,334 31,217 71,165'],
    '33': ['9,13 262,10 344,45 365,120 317,173 274,226 258,264 177,257 87,214 75,319 193,344 258,383 283,477 150,455 27,404 43,237',
           '361,45 432,15 524,13 555,103 471,134 414,146 369,120',
           '576,86 690,7 747,110 724,246 674,236 621,179 584,151',
           '547,339 596,304 655,344 714,273 757,336 729,466 576,486 500,435',
           '245,382 311,419 388,387 492,422 507,469 334,503 254,464'],
}
pools = {
    '31': ['100,253 165,258 173,271 143,302 111,288','77,346 140,343 166,377 105,393'],
    '32': ['81,160 131,131 199,143 254,177 192,211 106,209','354,94 463,141 496,122 547,138 483,207 356,189',
           '587,227 628,160 704,197 716,254 631,282','78,289 181,241 254,277 206,312 115,314',
           '218,331 258,264 330,247 416,276 474,332 415,381 309,381','438,211 507,243 594,227 572,290 513,336 455,281',
           '598,121 622,112 673,142 647,178 619,159','368,1 347,92 319,116 334,37'],
    '33': ['215,70 237,65 243,209 210,222','314,77 334,105 358,142 345,190 319,167',
           '100,226 170,226 267,273 262,386 129,337 85,293','635,359 654,334 703,300 694,369'],
}
plots = {
    '32': ['46,356 101,357 93,383 44,389','133,405 177,420 154,448 104,442','88,54 144,60 133,91 91,79',
           '446,90 512,90 501,126 453,122','430,420 471,404 498,434 449,452','319,406 373,412 349,446 290,437','75,230 128,224 141,257 89,273'],
    '33': ['117,370 181,351 198,376 139,397','197,402 259,397 245,447 194,429','585,397 632,420 597,454 549,431']
}
# Hand-placed work yards, boat racks and cottages, outside travel lanes.
yards = {
    '31': [('N0',55,317,11),('H8',99,200,3),('D2',238,47,6),('H5',265,108,6),('H4',553,51,8),('N0',606,273,10),('D3',701,383,6),('H8',682,389,3)],
    '32': [('F4',60,364,6),('S3',91,398,5),('H7',64,59,5),('D2',101,44,6),('H5',371,115,6),('H8',402,68,3),('H7',621,47,5),('D0',375,457,7),('S3',326,433,6),('H4',654,371,9)],
    '33': [('D3',147,124,9),('D3',155,153,8),('R1',112,176,8),('H4',271,151,14),('D3',332,53,5),('H8',344,54,2),('D3',372,94,8),('D3',385,113,8),('H8',204,164,4),('N0',385,185,13),('N0',460,199,12),('S3',584,108,7),('R1',656,119,8),('D3',695,164,8),('H7',176,425,6),('D0',545,420,8),('D3',715,372,7)],
    '34': [('V2',447,61,6),('V3',129,408,8),('V0',217,415,7),('V5',670,203,7)]
}


def meta(out, filename):
    target = out / (filename+'.meta')
    if target.exists():
        return
    template = (root/'3'/(filename+'.meta')).read_text()
    uid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'singularity/expedition/'+out.name+'/'+filename))
    target.write_text(template.replace(json.loads(template)['uuid'], uid))


def dungeon_atlas(out):
    tiles = {}
    im = Image.open(art/'vault-buildings.png').convert('RGBA')
    # V4 is unused in the sanctum. Keep its space for the close-up floor and lamps.
    for n in (0,1,2,3,5,6,7,8):
        x,y = n%3,n//3
        tiles['V'+str(n)] = im.crop(tuple(round(a*im.width/3) for a in (x,y,x+1,y+1)))
    tiles['bell'] = Image.open(source/'sunken-bell.png').convert('RGBA')
    tiles['rosette'] = Image.open(source/'sanctum-rosette.png').convert('RGBA')
    # Same N8 cell as export.py, before the outdoor atlas reduces it to 72 x 119.
    tiles['N8'] = Image.open(source.parent/'current/riverbend/03-harbour.png').crop((830,786,1254,1254))
    tiles['relic'] = Image.open(art/'dungeon-relic-mirror.png').convert('RGBA')
    from sanctum import chasm_texture, edge_art, rock_shelf
    chasm_texture(source,out,root/'surfaces/stonebridge-shore.jpg.meta')
    trim = edge_art(source,art)
    tiles.update(trim)
    for k in ('C0','C1'):
        tiles[k] = shared[k]
    result = Image.new('RGBA',(2048,1024))
    frames, heights = {},np.zeros(result.width,dtype=int)
    vaults = [k for k in tiles if k.startswith('V')]
    for code in ['bell','rosette','N8','arch','relic',*vaults,'C0','C1','rail','finial','coping','inlay','cap']:
        tile = tiles[code].copy()
        if code not in trim:
            tile = tile.crop(tile.getchannel('A').point(lambda x:255 if x>60 else 0).getbbox())
            limit = {'bell':800,'rosette':544,'N8':352,'relic':305}.get(code,242 if code[0]=='V' else 157)
            tile.thumbnail((limit,limit), Image.Resampling.LANCZOS)
        if code in ('C0','C1'):
            tile = rock_shelf(tile)
        w,h = tile.size
        bands = np.lib.stride_tricks.sliding_window_view(heights,w+10).max(axis=1)
        x = int(bands.argmin())
        y = int(bands[x])
        heights[x:x+w+10] = y+h+10
        assert y+h+10 <= result.height, (code,y,h)
        result.paste(tile,(x+5,y+5))
        frames[code] = [x+5,y+5,w,h]
    result.save(out/'scenery.png')
    meta(out,'scenery.png')
    return frames


def read_tiles(folder,frames):
    sheet=Image.open(folder/'scenery.png').convert('RGBA')
    return {code:sheet.crop((x,y,x+w,y+h)) for code,(x,y,w,h) in frames.items()}


def filtered(mask,n):
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(n)),dtype='f')/255


def clip(x):
    return np.clip(x,0,1)


def bake(key):
    out = root/key
    vault = key=='34'
    frames = dungeon_atlas(out) if vault else shared_frames
    tiles = read_tiles(out,frames) if vault else shared
    rng = random.Random(830000+int(key))
    pins = dict(zip('ABCDEFGHIJKLMNOPQRST',map(pair,surveys[key][0].split()),strict=True))
    rows = surveys[key][1]
    def points(row):
        return [pins[k] if k in pins else pair(k) for k in row.split()]
    def noise(n):
        a = np.random.default_rng(int(key)*100+n).normal(0,1,(H//n,W//n)).astype('f')
        return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC))
    def blank():
        return Image.new('L',(W,H))
    def circle(img,x,y,r,value=255):
        ImageDraw.Draw(img).ellipse((x-r,y-r,x+r,y+r),value)
    def stroke(img,line,width):
        ImageDraw.Draw(img).line(line,255,width,joint='curve')
        for x,y in line:
            circle(img,x,y,width*.5)
    def mask(polygons):
        img=blank()
        for row in polygons:
            ImageDraw.Draw(img).polygon(points(row),255)
        return img
    def save_channels(name,*channels):
        Image.fromarray((clip(np.stack(channels,-1))*255+.5).astype('uint8')).save(out/name)
        meta(out,name)
    wet = mask(pools.get(key,[]))
    dry = mask(banks.get(key,[]))
    dry.paste(0,mask=wet)
    roads,quays,fields,keep = blank(),blank(),mask(plots.get(key,[])),blank()
    paths = [points(r) for width,group in rows.items() if width <= (20 if vault else 8) for r in group]
    for path in paths:
        stroke(roads,path,12 if vault else 7)
        stroke(keep,path,13 if vault else 10)
        if vault:
            stroke(dry,path,30)
    if vault:
        for i,(x,y) in pins.items():
            a,b=(31,23) if i in 'CEIKN' else (20,18)
            ImageDraw.Draw(dry).rounded_rectangle((x-a,y-b,x+a,y+b),6,255)
        circle(dry,369,346,63)
        circle(dry,369,346,38,0)
    for i,(x,y) in pins.items():
        r=18 if i in ('I','N','G','R') or key=='32' and i in 'OB' else 12
        circle(dry,x,y,r+3)
        circle(roads,x,y,r*.64)
        circle(keep,x,y,r*.62)
        if vault or key=='33' and y<310 or key=='31' and i in 'DQN':
            circle(quays,x,y,r+1)
    # Build real side bays for the vaults and the quay buildings. Only their
    # lower storey needs support. The upper silhouette can overhang the water.
    # The bell hangs above the central shaft. Boats never create dry land.
    frontages = {}
    for token in fronts[key].split():
        i,k,w = token.split(':')
        x,y = pins[i]
        dx,dy = front_offsets[key].get(i,(0,-6))
        frontages[i] = (k,369,394,float(w)) if k=='bell' else (k,x+dx,y+dy,float(w))
    if vault or key in ('31','33'):
        for k,x,y,w in [*frontages.values(), *yards[key]]:
            if k in ('bell','H5','N0','N8','T1'):
                continue
            half = math.ceil(w/(2*scale))+3
            box = (x-half,y-half-3,x+half,y+4)
            ImageDraw.Draw(dry).rounded_rectangle(box,4,255)
            if vault or key=='33':
                ImageDraw.Draw(quays).rounded_rectangle(box,4,255)
    if key=='33':
        for row in ['A E F B A','E J K M','P R Q P','F I N O','I J']:
            stroke(quays,points(row),30)
    if key=='32':
        for row in ['B 170,265','E 230,251','O 197,398','Q 372,422','H 486,104']:
            stroke(dry,points(row),26)
    # A surveyed road can cross water only on a bridge. Deck geometry is
    # split into metre-scaled UV spans, with continuous coping across bends.
    spans=[]
    decks=blank()
    if not vault:
        for path in paths:
            for (x,y),(u,v) in zip(path,path[1:]):
                length=math.hypot(u-x,v-y)
                if length<1:continue
                n=math.ceil(length)
                dx,dy=(u-x)/n,(v-y)/n
                offshore=[not dry.getpixel((round(x+i*dx),round(y+i*dy))) for i in range(n+1)]
                if any(offshore):
                    lo=max(0,offshore.index(True)-6)
                    hi=min(n,n+6-offshore[::-1].index(True))
                    div=max(1,round((hi-lo)/17))
                    for j in range(div):
                        quad=[]
                        for f in (j,j+1):
                            t=lo+(hi-lo)*f/div
                            cx,cy=x+t*dx,y+t*dy
                            for sign in (-1,1):
                                quad.extend((round(cx-sign*dy*4.75,2),round(cy+sign*dx*4.75,2)))
                        spans.append(['timber' if key=='32' or key=='33' and y>300 else 'stone',*quad])
                        ImageDraw.Draw(decks).polygon([(quad[i],quad[i+1]) for i in (0,2,6,4)],255)
                    for i in (0,n):
                        if offshore[i]:
                            circle(dry,x+i*dx,y+i*dy,6)
                for i,water in enumerate(offshore):
                    if not water:
                        circle(dry,x+i*dx,y+i*dy,5)
    fine,broad,cloud=noise(2),noise(8),noise(24)
    edge=filtered(dry,1.6 if vault else 3.6)
    coast=clip(.45+(.50-edge)*1.14+(.015 if vault else .08)*fine+(.02 if vault else .10)*broad)
    coast=np.minimum(coast,1-clip((filtered(keep,1)-filtered(decks,.8))*1.25))
    paving=clip(filtered(quays,2.7)+fine*.04)
    lane=clip(filtered(roads,1.3)+.10*fine+.05*broad)
    lane=np.maximum(lane,paving*.86)
    bank=clip((.94-edge)*2.8+.11*fine+.20*broad+{'31':.43,'32':.14,'33':.06,'34':0}[key])
    barley=clip(filtered(fields,1.2)-lane)
    if key=='31':
        bank=clip(.66+bank*.66+.1*broad)
    if vault:
        lane[:]=1
        paving=clip(.32+.56*filtered(roads,2)+.1*broad+.06*fine)
        # 3.75 m diameter, leaving two survey cells of paving before the doorstep.
        r = 1.875 / scale
        for i in 'CEJKN':
            x,y=pins[i]
            spans.append(['rosette',x-r,y-r,x+r,y-r,x-r,y+r,x+r,y+r])
    props=[]
    shadow,occupied=blank(),blank()
    def prop(k,x,y,w):
        im=tiles[k]
        a=abs(w)/scale
        h=a*im.height/im.width
        props.append([k,round(x,2),round(y,2),round(w,2)])
        if a>3:
            ImageDraw.Draw(occupied).ellipse((x-.51*a,y-h*.80,x+.51*a,y+a*.12),255)
        r=max(1,a*.47)
        ImageDraw.Draw(shadow).ellipse((x-r,y-r*.39,x+r*.7,y+r*.14),140)
    for item in frontages.values():
        prop(*item)
    if key=='33':
        for x,y in [(93,135),(100,155),(152,91),(436,79),(599,85),(557,393),(146,388),(714,338)]:
            for i,k in enumerate(['S3','D3','H8']):
                prop(k,x+i*11,y+i*1.8,5 if k!='H8' else 2)
        for x,y in [(291,204),(398,86),(607,119),(74,287),(283,412)]:
            prop('N1',x,y,4)
    for p in yards[key]:
        prop(*p)
    if vault:
        for path in paths:
            for (x,y),(u,v) in zip(path,path[1:]):
                length=math.hypot(u-x,v-y)
                if length<20: continue
                for i in range(math.ceil(length/25)):
                    t=(i+.5)/math.ceil(length/25)
                    for side in (1,-1):
                        a=round(x+t*(u-x)+side*(v-y)*10/length)
                        b=round(y+t*(v-y)-side*(u-x)*10/length)
                        if occupied.getpixel((a,b)) or keep.getpixel((a,b)):continue
                        # Match the Riverbend lamp scale, including pairs at gallery junctions.
                        prop('N8',a,b,.86)
        # Basalt shelves trace the full perimeter of the rock-cut galleries.
        for j in range(18500):
            x,y=rng.randrange(8,W-8),rng.randrange(10,H-8)
            if coast[y,x]<.27 or edge[y,x]<.26 or keep.getpixel((x,y)) or occupied.getpixel((x,y)):continue
            prop(rng.choice(['C1','C0']),x,y,rng.uniform(2,4))
    else:
        protected=keep.filter(ImageFilter.MaxFilter(3))
        for j in range(36000):
            x,y=rng.randrange(4,W-4),rng.randrange(5,H-4)
            if coast[y,x]>.48 or occupied.getpixel((x,y)) or protected.getpixel((x,y)) or barley[y,x]>.31 or paving[y,x]>.6:continue
            if j<9200 and key=='31' and (edge[y,x]<.96 or cloud[y,x]>.47):
                k,w=rng.choice(['C0','C1','C2','T1','T3']),rng.uniform(2,5)
            elif key=='32' and edge[y,x]<.83:
                k,w=rng.choice(['F8','C7','T6']),rng.uniform(.8,2.25)
            elif j<13600 and cloud[y,x]+.22*broad[y,x]>(-.29 if key=='32' else .32):
                k,w=rng.choice(['C3','C4','V0','V1','C5'] if key=='32' else ['V2','C3','C5','N6']),rng.uniform(2,5.4)
            elif rng.random()<.36:
                k,w=rng.choice(['C7','T4','C6','C8','T6','T8','T9','T5','T0']),rng.uniform(.56,1.61)
            else:
                continue
            im=tiles[k]
            half=math.ceil(w/(2*scale))
            height=math.ceil(2*half*im.height/im.width)
            if protected.crop((x-half,y-height,x+half+1,y+1)).getbbox():continue
            prop(k,x,y,rng.choice([w,-w]))
    props.sort(key=lambda p:p[2])
    shade=(1+.038*cloud+.042*broad+.026*fine)*(1-.8*filtered(shadow,1.2))
    shade*=1-.18*filtered(decks,1.4)
    shade*=1-.16*clip((.85-lane)*1.4)*clip(1-abs(edge-.5)*2.6)
    if vault:
        shade*=.85+.22*paving
        shade*=.67+.33*clip(edge*1.45)
        # Darken the foot of the walk and break up the light on distant cliffs.
        shade*=1-clip((coast-.5)*2)*clip(.21-.27*cloud)
        shade*=1-.47*clip((filtered(dry,7)-edge)*3)
        from sanctum import gallery_spans, gallery_light
        spans.extend(gallery_spans(coast,scale))
        barley,bank = gallery_light(props,dry,roads,broad,fine)
    save_channels('layers.png',coast,lane,paving)
    save_channels('light.png',shade/1.25,barley,bank)
    layout=dict(frames={k:frames[k] for k in sorted({p[0] for p in props+spans})},props=props,spans=spans)
    # The inspection box must include both the shifted door and the original
    # landing. World coordinates and the story's site ID remain unchanged.
    layout['frontages'] = {i:[x,y,w] for i,(_,x,y,w) in frontages.items()}
    if vault:
        layout['belowDeck'] = ['C0','C1']
    (out/'objects.json').write_text(json.dumps(layout,separators=(',',':'))+'\n')
    meta(out,'objects.json')
    print(key,len(props),'props',len(spans),'spans')

def export_landings():
    target = resources.parent/'scripts/data/chapters/chapter-03/RiverPins.ts'
    lines = ['// Generated by districts_export.py from the five approved surveys.',
             'export const RIVER_PINS:Record<string,Record<string,[number,number]>>={']
    for k in ['3', *fronts]:
        plan = json.loads((root/k/'plan.json').read_bytes())
        coordinates = {i:entry[1:3] for i,entry in plan['sites'].items()}
        lines.append(" '"+k+"':"+json.dumps(coordinates,separators=(',',':'))+",")
    target.write_text('\n'.join(lines+['};','']),newline='\n')


if __name__=='__main__':
    shared_frames=json.loads((root/'3'/'objects.json').read_bytes())['frames']
    shared=read_tiles(root/'3',shared_frames)
    keys=sys.argv[1:] or list(fronts)
    for key in keys:
        bake(key)
    subprocess.run([sys.executable,'-B',atlas/'bake-walk.py',*keys],check=True)
    export_landings()

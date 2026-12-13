"""Build the walkable Riverbend scene from the approved river-front survey.

Geometry below uses half-art coordinates. Only control weights use this
resolution at runtime. All colour comes from metre-scaled campaign surfaces
and individual sprites. Bake the small chart from those same layers.
"""
import json
import math
import random
import subprocess
import sys
import uuid
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

source = Path(__file__).resolve().parent
atlas = source.parent/'oathfall-atlas-v3'
sys.path.insert(0, str(atlas))
from painted_paths import base_regions, survey_pins, surveys

resources = source.parents[2]/'src/cocos/assets/resources'
art = resources/'flat2d/terrain-v1'
river = source.parent/'current/riverbend'
out = resources/'expedition/3'
scale = 360/768
pins = survey_pins('3', base_regions()['3'])
S = 2
size = 768*S, 512*S
shape = size[::-1]


def points(row):
    return [pins[k] if k in pins else tuple(map(float, k.split(','))) for k in row.split()]


def line(canvas, row, width, value=255):
    coords = [(round(x*S), round(y*S)) for x,y in points(row)]
    draw = ImageDraw.Draw(canvas)
    draw.line(coords, fill=value, width=round(width*S), joint='curve')
    r = width*S/2
    for x,y in coords:
        draw.ellipse((x-r,y-r,x+r,y+r), fill=value)


def patch(canvas, row, value=255):
    ImageDraw.Draw(canvas).polygon([(x*S,y*S) for x,y in points(row)], fill=value)


def noise(seed, step):
    data = np.random.default_rng(seed).normal(0, 1, (512//step,768//step)).astype('f')
    return np.asarray(Image.fromarray(data).resize(size, Image.Resampling.BICUBIC))


def sat(a):
    return np.clip(a, 0, 1)


def distance(mask):
    return ndimage.distance_transform_edt(mask).astype('f')/S


# River gorges, western island, wine country irrigation and the tidal basin.
water = Image.new('L',size)
patch(water, '0,188 23,175 67,170 84,181 153,156 222,138 263,108 265,77 244,51 211,43 177,27 144,21 188,16 249,25 270,47 303,34 369,26 311,48 283,63 286,94 317,116 295,120 274,111 243,137 217,151 145,181 110,195 74,191 23,213 0,242')
line(water, '157,-5 146,26 118,39 80,79 62,118 78,159 64,185', 10)
line(water, '768,-2 720,35 741,92 714,125 701,184 762,246', 17)
patch(water, '111,190 142,171 138,198 161,221 196,229 245,225 317,243 334,225 309,197 354,197 408,181 437,188 476,184 523,190 546,187 585,181 554,217 594,228 682,218 705,184 778,222 777,358 699,381 650,415 694,523 371,530 342,495 333,458 296,426 318,376 281,345 223,318 222,284 177,258 132,246')
patch(water, '350,216 398,200 437,203 424,250 443,279 350,265 333,244',0)
patch(water, '641,284 716,257 748,302 732,332 657,323',0)
line(water, '134,214 173,249 135,273 99,313 54,260 38,227', 6)
line(water, '-6,388 60,381 128,374 162,388 205,421 260,450 275,493 302,520',14)
line(water, '52,279 90,344 97,381', 13)
line(water, '269,477 283,450 240,386', 5)
# Reed beds with channels of water through them.
for row, width in [('257,299 369,342 396,314 498,327 555,382 503,457 389,481 368,400 441,383',46),
                   ('472,379 543,350 627,395 598,497 552,527',29),
                   ('468,228 504,259 571,269',16),('490,296 563,313',31),
                   ('441,438 420,505 479,533',34)]:
    line(water,row,width,0)

# Break the shoals into shallows with narrow winding rills. The tower and
# its steps stand on a limestone promontory above the tidal channel.
line(water,'305,329 370,362 396,350 439,330 473,338',7)
line(water,'363,411 412,392 492,398 534,377 583,392 616,427',10)
line(water,'367,465 395,451 428,469 487,440 538,439 562,464 609,473',12)
line(water,'390,287 422,306 456,295 485,334 528,361',7)
patch(water,'99,175 119,173 122,193 101,202 94,191',0)
patch(water,'278,83 295,81 292,110 278,114 270,108',0)
# Bridges follow the painted bank lips and the exact crossing axes. Keep
# the coping continuous on both sides of a turn.
bridges = [
    ('stone','236,17 236,46'), ('stone','253,84 274,107'), ('stone','174,117 197,155'),
    ('stone','61,146 82,192'), ('stone','134,185 172,172'),
    ('stone','322,193 351,228'), ('stone','75,367 71,399'),
    ('stone','118,370 75,367'),
    ('stone','559,188 491,201 447,214 420,223'),
    ('timber','121,218 110,237'),
    ('timber','639,219 665,277'), ('timber','82,192 110,195 135,185'),
    ('timber','403,256 405,264 432,275 434,326 461,333 464,348 499,360 509,389 570,404 660,413'),
    ('timber','464,348 382,376 415,403 424,431 427,454 422,491'),
    ('timber','91,325 119,370'),
]
# Keep dry paths and all four corners of each landing out of the water.
# A round stroke would extend past both ends and flood the far stair.
decks = Image.new('L',size)
def bridge_edges(route):
    pts = np.array(points(route),dtype=float)
    vectors = np.diff(pts,axis=0)
    lengths = np.linalg.norm(vectors,axis=1)
    normals = vectors[:,::-1]*[-1,1]/lengths[:,None]
    edges = np.concatenate([normals[:1],normals[:-1]+normals[1:],normals[-1:]])
    edges[1:-1] /= (edges[1:-1]*normals[1:]).sum(1)[:,None]
    return pts,vectors,lengths,edges


for code,route in bridges:
    pts,_,_,edges = bridge_edges(route)
    for i in range(len(pts)-1):
        quad = [(pts[j]+sign*edges[j]*4.45)*S for j,sign in ((i,-1),(i,1),(i+1,1),(i+1,-1))]
        ImageDraw.Draw(decks).polygon([tuple(p) for p in quad],255)
roads = Image.new('L',size)
for width,runs in surveys['3'][1].items():
    for run in runs:
        line(roads,run,width)
walk = np.asarray(roads)>0
road_dist = distance(~walk)
deck = np.asarray(decks)>0
fine, broad, cloud = noise(3,2), noise(11,8), noise(7,24)
edge = fine*.55 + broad*1.15
wet = np.asarray(water)>0
depth = distance(wet)-distance(~wet)+edge
# Extend natural banks beneath landings so no dry path ends over open water.
depth = np.minimum(depth, distance(~walk | deck)-3.2+edge*.37)
for u,v in pins.values():
    z,x = np.ogrid[:size[1],:size[0]]
    depth = np.minimum(depth, np.hypot(x/S-u,z/S-v)-7.3+edge*.27)
depth = depth.astype('f')
coast = sat(.44+depth*.085)
bank = sat(1.24+depth*.29+fine*.13)
forest = sat(.39 + cloud*.53 + broad*.12)
marsh = Image.new('L',size)
patch(marsh, '245,274 441,243 617,296 628,512 346,512 319,348')
silt = ndimage.gaussian_filter(np.asarray(marsh,dtype='f')/255,10)
bank = np.maximum(bank, silt*sat(.51+cloud*.21+broad*.24+fine*.08))
lane = sat((distance(walk)-road_dist+edge*.42+.55)*.65+.42)
# The harbour and courthouse are stone-paved. Leave individual plots,
# gardens and the original river arms visible between the built-up quarters.
court = Image.new('L',size)
for row in ['143,76 179,76 175,104 144,104', '148,184 206,161 259,136 294,135 313,181 318,213 230,226 162,212',
            '334,174 339,130 393,127 400,177 387,193 343,193',
            '364,81 385,81 385,103 376,113 362,105', '550,161 623,152 656,205 647,220 578,217',
            '655,286 717,268 730,310 721,324 659,309', '124,286 151,266 180,295 174,322 132,317',
            '532,62 558,60 558,82 535,89', '456,148 477,143 481,166 454,170']:
    patch(court,row)
for row in ['2 305,126 323,194 8 398,188 422,156', 's6 11', 's2 145,182 201,162 243,182 3']:
    line(court,row,8)
paving = sat(ndimage.gaussian_filter(np.asarray(court,dtype='f')/255,3.8)+fine*.072)
paving *= 1-.56*sat(.48+broad*.48+cloud*.25+fine*.12)*(1-lane)
fields = Image.new('L',size)
for row in ['210,76 232,82 216,115 194,109','82,409 131,388 159,399 117,430',
            '159,407 193,421 168,448 130,438','209,435 243,446 225,463 177,449',
            '22,347 64,332 69,363 15,369','698,401 770,383 775,462 723,426']:
    patch(fields,row)
barley = sat(ndimage.gaussian_filter(np.asarray(fields,dtype='f')/255,1.55)-lane)
lane = np.maximum(lane, paving)


@lru_cache(None)
def sheet(path):
    return Image.open(path).convert('RGBA')


def deck_art(stone):
    """Lay the actual limestone/period oak along the span with raised coping."""
    base = Image.open(art/('stonebridge-limestone.jpg' if stone else 'period-oak.jpg')).convert('RGB')
    board = np.tile(np.array(base), (2,1,1)).astype('f')[:900,:448]
    rim = np.array(Image.open(art/('stonebridge-court.jpg' if stone else 'period-oak.jpg')).convert('RGB'))
    side = np.tile(np.rot90(rim),(2,1,1))[:900,:32].astype('f')
    if stone:
        board *= [.88,.89,.89]
        side *= [1.08,1.15,1.28]
    else:
        board *= [.94,.96,1.01]
        side *= .87
    for i in (0,1):
        board = board[:,::-1]
        board[:,:32] = side
        board[:,:5] *= .55
        board[:,27:32] *= 1.27
        board[:,32:70] *= np.linspace(.47,1,38)[None,:,None]
        if stone:
            for row in range(0,900,75):
                board[row:row+3,:32] *= .4
                board[row+3:row+5,:32] *= 1.25
    return Image.fromarray(np.clip(board,0,255).astype('uint8')).convert('RGBA')


@lru_cache(None)
def sprite(code):
    if code=='rosette':
        tile = Image.open(art/'stonebridge-square.jpg').convert('RGBA')
        mask = Image.new('L',tile.size)
        ImageDraw.Draw(mask).ellipse((12,12,tile.width-12,tile.height-12),255)
        tile.putalpha(mask.filter(ImageFilter.GaussianBlur(3)))
        return tile.resize((338,338),Image.Resampling.LANCZOS)
    if code in ('stone','timber'):
        return deck_art(code=='stone')
    kits = {
        'C': (source/'river-cliffs.png',3,3), 'H': (source/'riverside.png',3,3),
        'R': (art/'river-buildings.png',3,3), 'S': (art/'stonebridge-buildings.png',3,2),
        'W': (art/'world-props-bright-v2.png',4,4), 'P': (art/'../world/small-props-natural-v3.png',4,4),
        'T': (art/'terrain-props.png',4,3), 'V': (source.parent/'landscape-palette/tree-source.png',3,1),
        'D': (river/'03-homes.png',2,2), 'Q': (river/'03-gates.png',2,2),
        'N': (river/'03-harbour.png',3,3), 'F': (river/'03-tide-kit.png',3,3)
    }
    single = {'bells':source/'twin-bells.png','manor':river/'03-manor.png','crypt':river/'03-mausoleum.png'}
    if code in single:
        tile = sheet(single[code])
    else:
        prefix = code[0]
        path,n,m = kits[prefix]
        im = sheet(path)
        j,i = divmod(int(code[1:]),n)
        xs = {'C':[0,425,827,1254],'H':[0,415,838,1254],'V':[0,730,1270,1774],
              'N':[0,430,830,1254]}.get(prefix,[round(im.width*k/n) for k in range(n+1)])
        ys = {'C':[0,376,840,1254],'H':[0,420,825,1254],'Q':[0,674,1254],
              'N':[0,402,(795,781,786)[min(i,2)],1254]}.get(prefix,[round(im.height*k/m) for k in range(m+1)])
        tile = im.crop((xs[i],ys[j],xs[i+1],ys[j+1]))
    bounds = tile.getchannel('A').point(lambda a: 255 if a>48 else 0).getbbox()
    tile = tile.crop(bounds)
    limit = {'bells':1200,'manor':760,'crypt':616,'Q1':620}.get(code,384 if code[0] not in 'TWPF' else 224)
    tile.thumbnail((limit,limit),Image.Resampling.LANCZOS)
    return tile


props, spans = [], [['rosette',362,183,378,183,362,199,378,199]]
shadow = np.zeros(shape,'f')
occupied = Image.new('L',size)


def prop(code,x,y,width):
    im = sprite(code)
    w = abs(width)/scale
    h = w*im.height/im.width
    props.append([code,round(x,2),round(y,2),round(width,2)])
    # A low contact patch and a wider cast shadow towards the lower left.
    for dx,dy,rx,ry,opacity in [(0,-.064,.43,.10,.6),(-.21,-.10,.55,.24,.33)]:
        u,v = (x+w*dx)*S,(y+w*dy)*S
        rx,ry = max(.6,rx*w*S),max(.6,ry*w*S)
        l,t = max(0,int(u-rx)),max(0,int(v-ry))
        r,b = min(size[0],int(u+rx+1)),min(size[1],int(v+ry+1))
        if l<r and t<b:
            sy,sx = np.ogrid[t:b,l:r]
            shade = opacity*sat(1-((sx-u)/rx)**2-((sy-v)/ry)**2)
            shadow[t:b,l:r] = np.maximum(shadow[t:b,l:r],shade)
    if w>3:
        ImageDraw.Draw(occupied).ellipse(((x-.46*w)*S,(y-.71*h)*S,(x+.46*w)*S,(y+.12*w)*S),255)


def row(code, width, coords):
    for x,y in points(coords):
        prop(code,x,y,width)


# Doors, frontage and work yards are surveyed together. The anchors below
# are final – never move an individual building to the next vacant patch.
prop('bells',368,187.5,30.4)
prop('crypt',375,102,11)
prop('manor',162,96,13)
prop('Q1',285,107,6.5)

# The churchyard is behind the palace. Keep the crosses on the grass bed
# beside the crypt and leave the entire south stair and east lane open.
row('H0',2.45,'350,91 357,91 350,99 357,99')
row('C4',4.2,'331,173 403,165 349,81 392,80 141,97 190,90')
row('C6',1.6,'330,174 335,175 401,167 406,165 343,97 405,94 145,96 193,91')
row('C8',1.15,'332,176 405,168 345,99 403,97 142,99 190,94')

# North gorge, along the banks between the bridges and the lighthouse.
row('C0',6.9,'217.5,20 250,23 260.5,31 269.5,40.5 193.5,49.5 210.5,56.5 291,70.5 292,83 296.5,94.5 311,99')
row('C1',4.8,'226,22 222.5,56 248.5,66 253,74 260,85.5')
row('C2',3.6,'244.5,55 229.5,58 233,65 252.5,68.5 258.5,77 227,84 260,102')
row('C3',5.1,'247.5,65 222.5,68 217,93')
row('C4',3.9,'230.5,57.5 254.5,82 262.5,84 232,94 301,104')
row('V2',3.2,'246.5,64.5 215,66.5 259,79.5 218,82.5 239,95')
row('C6',1.45,'235,58 237.5,66.5 246.5,69 229,77 246,85 236.5,87 262,99 281.5,109.5')
row('C8',1.05,'241.5,52 247,59 229,67 238,69 248.5,70 240.5,82 242,84 262.5,104 271.5,109')

# West town. Two streets flank the inn and open into a market by the quay.
prop('D3',108,189,6.4)
prop('D0',241,184,6.45)
row('D0',7.1,'178,189 204,199 222,221 287,150')
row('D3',6.4,'225,179.5 185,204 206.5,224.5 278,190 298,180')
prop('D2',283,165,5.5)
row('N3',6.3,'164.5,194.5 273,145 308,190')
row('R5',6,'216,166 232,166 271,170 292,191 168,218.5')
row('S1',7.5,'193,189 280,218')
row('S3',6,'263,221 296,218')
row('H7',3.5,'219,196 232.5,206')
row('H8',2,'252,221 306,218')

# Fish market, coppersmiths and shipyard. Keep the hulls parallel to the
# working shore and leave the road between the two groups of sheds clear.
row('H7',3.5,'45,313 54,313')
prop('H8',61,316,2)
prop('D2',175,319,5.5)
prop('D3',135,299,6.4)
prop('S1',150,311,7.5)
row('H6',6.6,'145,286 161,286 165,300')
row('S3',6,'225,348 208,377')
row('H4',9,'242.5,369 279.5,391.5')
prop('N1',257,371,3.4)
prop('H3',401,224,10)

# One silhouette per ridge or gate. Warehouses follow the dry wharf edges.
prop('H1',468,160,9)
prop('Q0',546,78,9.3)
prop('Q2',562,169,7.6)
prop('S1',639,213,6.2)
row('S4',7.2,'601,161 618,161 721,319')
row('N3',6.3,'586,204 684.5,301 633,161')
row('S3',6,'601,205 668,302 704,319')
row('H8',2,'589,212 676,310')
row('N1',3.4,'605,214 688,283')
row('N0',12,'194.5,256.5 282.5,281.5 701,352.5 613,356')
row('H5',6,'203.5,239.5 233,240 470,201 704,240 633,259')

# Farms and reed flats. Keep the ferry landing clear.
row('R1',6.3,'128,357 99,439 192,439 704,439')
row('F4',4.7,'452,314 437,445')
row('N6',5,'389.5,350 450,388 555.5,351 519,414')

# Two pairs of lights mark the north crossing. A tessellation joint on a
# bridge or a boardwalk is not a location for a prop.
row('N8',.86,'232.25,18 239.75,18 232.25,45 239.75,45')


# Each piece has real corners. Shared mitres at bends keep the two banks of a
# boardwalk joined without drawing one rectangle on top of another.
for code,route in bridges:
    pts,vectors,lengths,edges = bridge_edges(route)
    half = 4.9
    for i,length in enumerate(lengths):
        sections = max(1,round(length/19))
        for j in range(sections):
            corners = []
            for t in (j/sections,(j+1)/sections):
                pos = pts[i]+t*vectors[i]
                axis = edges[i]*(1-t)+edges[i+1]*t
                for sign in (-1,1):
                    x,y = pos+sign*axis*half
                    corners.extend([round(x,3),round(y,3)])
            spans.append([code,*corners])

# Reserve the full painted facades, including their front steps. Roots
# on an empty verge can still put a crown over a shop or an entrance.
frontages = Image.new('L',size)
for code,x,y,width in props:
    if code.startswith(('C','V')) or code in ('N6','N0','H5'):
        continue
    im = sprite(code)
    w = abs(width)/scale
    h = w*im.height/im.width
    ImageDraw.Draw(frontages).rectangle(((x-w/2)*S,(y-h)*S,(x+w/2)*S,(y+1)*S),255)
frontages = np.asarray(frontages)

# Dense pine escarpments north of town, meadow understory on the western
# island and reeds on the shoals. Reserve enough space for an entire crown
# above each root, not just the root itself.
deck_dist = distance(~deck)
for i in range(32000):
    # Skipping a tree beside a house must not move the rest of the forest.
    rng = random.Random(713 + i)
    x,y = rng.uniform(2,765),rng.uniform(2,511)
    ix,iy = round(x*S),round(y*S)
    d,co = road_dist[iy,ix],depth[iy,ix]
    # Keep the north bridge approach and the palace landing unobstructed.
    if (332<x<404 and 178<y<200) or (220<x<252 and y<16):
        continue
    if occupied.getpixel((ix,iy)) or paving[iy,ix]>.35 or barley[iy,ix]>.25:
        continue
    ridge = y<72 or (y<184 and (x<105 or x>412))
    fen = 281<x<647 and y>235
    if d<.54 or co>4.5 or deck_dist[iy,ix]<1.35:
        continue
    flip = rng.choice((-1,1))
    if abs(co)<1.38 and i<18000:
        if fen:
            code,w = rng.choice(['F8','C7','C7']),rng.uniform(.72,2.1)
        else:
            code,w = rng.choice(['T0','T1','T2','T3','C2']),rng.uniform(1.3,3.7)
    elif fen and i<21600 and (co>-7 or broad[iy,ix]>.07):
        code,w = rng.choice(['C7','F8','F8','C6','C8']),rng.uniform(1,2.5)
    elif co>0:
        continue
    elif ridge and i<7700 and d>6.5 and (forest[iy,ix]<.36 or co>-5):
        code,w = rng.choice(['C0','C1','C2']),rng.uniform(3.4,8)
    elif i<9200 and d>5.4 and (ridge or (forest[iy,ix]>.37 and not fen)):
        choices = ['V2','C5','C5','C3','V0','C4'] if ridge else ['C3','C4','V0','V1','C5']
        code,w = rng.choice(choices),rng.uniform(2.4,5.2)
    elif (d<4 or (ridge and i<18000) or (forest[iy,ix]>.59 and i<13500)):
        code,w = rng.choice(['T4','T6','T7','T8','T9','C6','C7','C8','T0','T5']),rng.uniform(.64,1.7)
    else:
        continue
    im = sprite(code)
    if min(d,deck_dist[iy,ix])*scale<.38*w or (w>1.7 and road_dist[max(0,round(iy-w*im.height/im.width/scale*S*.68)),ix]<2):
        continue
    half = math.ceil(w*S/(2*scale))
    height = math.ceil(w*S*im.height/(scale*im.width))
    if frontages[max(0,iy-height):iy+1,max(0,ix-half):ix+half+1].any():
        continue
    prop(code,x,y,w*flip)
props.sort(key=lambda p:p[2])
shade = (1.014+.044*cloud+.039*broad+.02*fine-.135*forest*(1-lane))*(1-ndimage.gaussian_filter(shadow,1.05))
shade *= 1-.32*sat(distance(deck)*.52)*(depth>0)
shade *= 1-.13*sat((.75-lane)*1.33)*sat(1-abs(depth)*.4)
layers = np.stack((coast,lane,paving),-1)
light = np.stack((shade/1.25,barley,bank),-1)


def meta(name,template='interiors/crypt.jpg'):
    target = out/(name+'.meta')
    if target.exists():
        return
    raw = (out.parent/(template+'.meta')).read_text('utf8')
    uid = str(uuid.uuid5(uuid.NAMESPACE_URL,'singularity/expedition/3/'+name))
    raw = raw.replace(json.loads(raw)['uuid'],uid).replace('"crypt"',json.dumps(Path(name).stem))
    data = json.loads(raw.replace('".jpg"',json.dumps(Path(name).suffix)))
    if name=='scenery.png':
        data['userData']['hasAlpha'] = True
        data['subMetas']['6c48a']['userData']['mipfilter'] = 'linear'
    target.write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')


def pack():
    # Fit the largest on-screen instance of each prop, leaving six texels
    # per edge for filtered mip levels. Avoid allocating a half-empty 4K square.
    limits = {'bells':1200,'manor':650,'crypt':650,'Q1':650,'stone':780,'timber':780,'rosette':338}
    tiles = {}
    for code in sorted({p[0] for p in props+spans}):
        tile = sprite(code).copy()
        if code not in limits:
            w = max(abs(p[-1]) for p in props if p[0]==code)
            limits[code] = min(340,max(120,round(w*80*max(tile.size)/tile.width)))
        tile.thumbnail((limits[code],)*2, Image.Resampling.LANCZOS)
        tiles[code] = tile
    result = Image.new('RGBA',(4096,2048))
    frames = {}
    heights = np.zeros(result.width,dtype=int)
    for code,tile in sorted(tiles.items(),key=lambda item:(item[1].height,item[1].width,item[0]),reverse=True):
        w,h = tile.size
        bands = np.lib.stride_tricks.sliding_window_view(heights,w+12).max(axis=1)
        x = int(bands.argmin())
        y = int(bands[x])
        heights[x:x+w+12] = y+h+12
        assert y+h+12<=result.height, (code,y,h)
        result.paste(tile,(x+6,y+6))
        frames[code]=[x+6,y+6,w,h]
    assert len(props)+len(spans)<16384
    print(len(props),'props,',len(spans),'spans,',len(frames),'frames, used',max(heights),'rows',flush=True)
    result.save(out/'scenery.png',compress_level=3)
    (out/'objects.json').write_text(json.dumps(dict(frames=frames,props=props,spans=spans),separators=(',',':'))+'\n')
    meta('objects.json','3/plan.json')
    meta('scenery.png')


def chart():
    # UV periods, tints and layer order are shared with riverbank.effect.
    z,x = np.indices(shape,dtype='f')
    x,z = (x/S-384)*scale,(z/S-256)*scale
    def sample(name,metres,tint):
        pic = Image.open(art/name).convert('RGB').resize((round(metres*S/scale),)*2, Image.Resampling.LANCZOS)
        return np.array(pic)[np.floor(z/metres*pic.height).astype(int)%pic.height,
                             np.floor(x/metres*pic.width).astype(int)%pic.width]*np.array(tint,'f')
    def blend(a,b,f):
        return a+(b-a)*sat(f)[:,:,None]
    grass = sample('stonebridge-green.jpg',6.4,[.95,.965,1.02])
    shore = sample('stonebridge-shore.jpg',4.6,[.92,.95,1])
    grass = blend(grass,shore,bank)
    grass = blend(grass,sample('stonebridge-barley.jpg',5,[.95,.93,.88]),barley)
    road = sample('stonebridge-lane-edge.jpg',4.2,[1.16,1.20,1.26])
    stone = sample('street-setts.jpg',3.85,[1.26,1.30,1.31])
    ground = blend(grass,blend(road,stone,paving),lane)
    flow = sample('water-v2.png',5.8,[.75,.89,.85])*(1-sat((coast-.5)*2)[:,:,None]*.32)
    ground = blend(ground,flow,(coast-.37)*7)
    image = Image.fromarray(np.clip(ground*shade[:,:,None],0,255).astype('uint8'))
    for code,*xy in spans:
        corners = np.array(xy).reshape(4,2)*S
        # The same UV corners as the in-game decks and stone medallion.
        x,y = np.floor(corners.min(axis=0)).astype(int)
        w,h = np.ceil(corners.max(axis=0)).astype(int)-(x,y)
        tile = sprite(code).resize((max(w,h),)*2,Image.Resampling.LANCZOS)
        design,uv = [],[]
        for (u,v),(a,b) in zip(corners-[x,y],[(0,0),(tile.width,0),(0,tile.height),tile.size]):
            design.extend([[u,v,1,0,0,0,-a*u,-a*v],[0,0,0,u,v,1,-b*u,-b*v]])
            uv.extend([a,b])
        warp = np.linalg.solve(design,uv)
        layer = tile.transform((w,h),Image.Transform.PERSPECTIVE,warp,Image.Resampling.BILINEAR)
        image.paste(layer,(x,y),layer)
    for code,x,y,width in props:
        tile = sprite(code)
        w = max(1,round(abs(width)*S/scale))
        h = max(1,round(w*tile.height/tile.width))
        tile = tile.resize((w,h),Image.Resampling.LANCZOS)
        if width<0:
            tile = tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        image.paste(tile,(round(x*S-w/2),round(y*S-h)),tile)
    image.save(out/'chart.jpg',quality=95,subsampling=0)
    meta('chart.jpg')


if __name__=='__main__':
    for name,weights in [('layers.png',layers),('light.png',light)]:
        Image.fromarray((sat(weights)*255+.5).astype('uint8')).save(out/name)
        meta(name)
    meta('riverbank.effect','walk-surface.effect')
    chart()
    pack()
    # A changed coast or prop must update both manual and automatic movement.
    subprocess.run([sys.executable, '-B', atlas/'bake-walk.py', '3'], check=True)

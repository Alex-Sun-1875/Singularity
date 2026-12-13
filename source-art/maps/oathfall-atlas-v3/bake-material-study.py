"""Legacy material studies only. No game resources are exported.
Run with Pillow, NumPy, SciPy and the installed Cocos project dependencies.
"""
from pathlib import Path
from functools import lru_cache
import json, math, random, subprocess, sys, uuid
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from districts import districts,coasts,inlets,frontages
from river_rooms import rooms
from settlements import dress
from shorelines import shore_mask,river_route,vault,grove_mask,crop_fields
from river_chart import render_chart, night_chart
import citadels

source = Path(__file__).resolve().parent
current = source.parent/'current'
river_art = current/'riverbend'
root = source.parents[2]
resources = root/'src/cocos/assets/resources'
art = resources/'flat2d/terrain-v1'
output = root/'src/.tmp/expedition-material-study'
output.mkdir(exist_ok=True,parents=True)
regions = json.loads((source/'regions.js').read_text(encoding='utf8').split('const regions = ')[1].strip().rstrip(';'))
regions['82'] = dict(title='葬日龙狱', img='../oathfall-atlas-v2/08-sunshackle.png', start='1',
    sites={str(i): dict(name=name, xy=[x,y], spots=[[None, name, hint]]) for i,(name,x,y,hint) in enumerate([
        ('悬街断口',247,500,'脚下是悬街。沿环道绕过心石，两侧都能走到龙首。'),
        ('西翼锁',166,274,'西翼铁索一直绷到下方的街区。'),
        ('厄兰图斯',346,175,'双翼撑住悬街，爪下的那一枚心石正在跳动。'),
        ('东翼锁',839,256,'东翼锁旁的踏步回到悬街断口。'),('东爪断台',659,177,'龙爪下方的金链绷得笔直。')],1)},
    roads=['1-310,399-218,360-2','2-245,203-3','4-718,183-5','4-750,351-588,395-316,399-1'])
settings = ['3',*citadels.fronts]
# Raised deck sections have a retaining wall, exposed ends and different flooring.
bridges = {'3':[4,5,6,7,8,9,10,11], '6':[0,6,9], '4':[2,8,12], '50':[3,9,15], '51':[5,8,10], '70':[1,6,7,11],
           '71':[0,1,3,4,5,6,7,8,10,11], '80':[0,3,4,5,7,9,10,11,13], '81':[1,2,3,5,6,7,8,9,11,12]}
kits = dict(E=('countryside-edges-v1',3,2), G=('gothic-landmarks',3,3), H=('highland-trades',3,3), V=('vault-buildings',3,3),
            R=('river-buildings',3,3), C=('crown-buildings',3,3), S=('../world/structures-natural-v3',3,3),
            W=('world-props-bright-v2',4,4), P=('../world/small-props-natural-v3',4,4), T=('terrain-props',4,3))
cache = {}
def cut(code):
    if code in cache: return cache[code]
    if code.startswith('X'):
        row,col=divmod(int(code[1:]),3)
        xs=(0,413,837,1254)
        ys=(0,(376,375,378)[col],(810,804,799)[col],1254)
        tile=Image.open(current/'nightlands/monuments.png').convert('RGBA').crop((xs[col],ys[row],xs[col+1],ys[row+1]))
        a=np.array(tile.getchannel('A'))
        if code=='X2':a[:36]=a[:36]*np.linspace(0,1,36)[:,None]
        if code=='X7':a[:10]=0
        tile.putalpha(Image.fromarray(a))
        cache[code]=tile.crop(tile.getchannel('A').point(lambda a:255 if a>36 else 0).getbbox())
        return cache[code]
    if code.startswith('N'):
        # The nine props have uneven headroom, especially the rigging and shrine.
        row,col=divmod(int(code[1:]),3)
        xs=(0,430,830,1254)
        ys=(0,402,(795,781,786)[col],1254)
        tile=Image.open(river_art/'03-harbour.png').convert('RGBA').crop((xs[col],ys[row],xs[col+1],ys[row+1]))
        cache[code]=tile.crop(tile.getchannel('A').point(lambda a:255 if a>30 else 0).getbbox())
        return cache[code]
    if code.startswith('B'):
        filename,frame={'B0':('shipwreck',None),'B1':('story-prop-watch-lamp-v1',1),
                        'B2':('story-prop-repair-bench-v1',0)}[code]
        sprite=Image.open(art/(filename+'.png')).convert('RGBA')
        if frame is not None:
            u=frame*sprite.width//2
            sprite=sprite.crop((u,0,u+sprite.width//2,sprite.height))
        cache[code]=sprite.crop(sprite.getbbox())
        return cache[code]
    if code.startswith('D'):
        if code in ('D1','D4'):
            tile=Image.open(river_art/('03-manor.png' if code=='D1' else '03-mausoleum.png')).convert('RGBA')
        else:
            sheet=Image.open(river_art/'03-homes.png').convert('RGBA')
            j,i=divmod(int(code[1]),2)
            tile=sheet.crop((627*i,627*j,627*(i+1),627*(j+1)))
        cache[code]=tile.crop(tile.getchannel('A').point(lambda a:255 if a>64 else 0).getbbox())
        return cache[code]
    if code in ('Q0','Q1','Q2','Q7'):
        # The taller roofs extend below the nominal middle of the sheet.
        sheet=Image.open(river_art/'03-gates.png').convert('RGBA')
        j,i=divmod(('Q0','Q1','Q2','Q7').index(code),2)
        tile=sheet.crop((627*i,674*j,627*(i+1),674 if not j else sheet.height))
        if code=='Q2':
            # Keep bright open sea from showing through the far end of the tunnel.
            lining=Image.new('RGBA',tile.size)
            ImageDraw.Draw(lining).rectangle((295,364,365,480),(25,15,12,255))
            tile=Image.alpha_composite(lining,tile)
        cache[code]=tile.crop(tile.getchannel('A').point(lambda a:255 if a>64 else 0).getbbox())
        return cache[code]
    if code[0]=='Q':
        sheet=Image.open(river_art/'03-tide-kit.png').convert('RGBA')
        j,i=divmod(int(code[1:]),3)
        tile=sheet.crop((418*i,418*j,418*i+418,418*j+418))
        # Ignore isolated translucent flecks in the gutters.
        cache[code]=tile.crop(tile.getchannel('A').point(lambda a:255 if a>64 else 0).getbbox())
        return cache[code]
    file,n,m = kits[code[0]]
    a=Image.open(art/(file+'.png')).convert('RGBA')
    j,i=divmod(int(code[1:]),n)
    x,y=a.width/n,a.height/m
    tile=a.crop((round(x*i)+2,round(y*j)+2,round(x*(i+1))-2,round(y*(j+1))-2))
    bounds=tile.getchannel('A').point(lambda a:255 if a>32 else 0).getbbox() if code.startswith('T') else tile.getbbox()
    cache[code]=tile.crop(bounds)
    return cache[code]

@lru_cache(None)
def river_cut(code):
    if code in ('W0','W1','W2'):
        # Use the valley trees from the campaign. Read from the master
        # instead of the already reduced sheet.
        left,right={'W0':(0,730),'W1':(730,1270),'W2':(1270,1774)}[code]
        sheet=Image.open(source.parent/'landscape-palette/tree-source.png').convert('RGBA')
        tree=sheet.crop((left,0,right,sheet.height))
        return tree.crop(tree.getchannel('A').point(lambda a:255 if a>18 else 0).getbbox())
    if not code.startswith('T'):return cut(code)
    # terrain-props has four columns but only THREE rows. Using 4x4
    # sliced the rock bases off and stamped them above the next row.
    sheet=Image.open(art/'terrain-props.png').convert('RGBA')
    row,col=divmod(int(code[1:]),4)
    x,y=sheet.width/4,sheet.height/3
    tile=sheet.crop((round(col*x),round(row*y),round((col+1)*x),round((row+1)*y)))
    return tile.crop(tile.getchannel('A').point(lambda a:255 if a>32 else 0).getbbox())

def meta(path,template):
    existing=path.with_name(path.name+'.meta')
    # Only the square material textures repeat. Map-space masks, chart and
    # sprite sheets clamp at the outermost texel.
    repeats=path.parent==output/'surfaces'
    if path.suffix in ('.jpg','.png') and (path.parent.name in frontages or repeats or path.name in ('river-details.png','river-banks.png','terrain.jpg','chart.jpg','region.jpg','blend.png','light.png') or path.parent.name=='interiors'):
        text=(existing if existing.exists() else Path(str(template)+'.meta')).read_text(encoding='utf8')
        if not existing.exists():
            text=text.replace(json.loads(text)['uuid'],str(uuid.uuid4())).replace('"displayName": "'+template.stem+'"','"displayName": "'+path.stem+'"')
        if repeats:
            text=text.replace('"clamp-to-edge"','"repeat"').replace('"mipfilter": "none"','"mipfilter": "linear"')
        else:
            text=text.replace('"repeat"','"clamp-to-edge"').replace('"mipfilter": "linear"','"mipfilter": "none"')
        if path.name=='river-banks.png':
            text=text.replace('"mipfilter": "none"','"mipfilter": "linear"')
        if path.name=='light.png':
            wet=path.parent.name in frontages and path.parent.name!='34'
            text=text.replace('"hasAlpha": '+str(not wet).lower(),'"hasAlpha": '+str(wet).lower())
        existing.write_text(text,encoding='utf8')
        return
    if existing.exists(): return
    text=Path(str(template)+'.meta').read_text(encoding='utf8')
    existing.write_text(text.replace(json.loads(text)['uuid'],str(uuid.uuid4())).replace('"displayName": "'+template.stem+'"','"displayName": "'+path.stem+'"'),encoding='utf8')
def folder(path):
    path.mkdir(exist_ok=True)
    meta(path,resources/'atlas')
folder(output)
def atlas(name,codes,stride):
    assert len(codes)<=64
    icons=Image.new('RGBA',(8*stride,8*stride))
    ratios={}
    for n,code in enumerate(codes):
        a=cut(code).copy()
        a.thumbnail((stride-6,stride-6),Image.Resampling.LANCZOS)
        x,y=n%8*stride+stride//2-a.width//2,n//8*stride+stride-3-a.height
        icons.alpha_composite(a,(x,y))
        ratios[code]=[x,y,a.width,a.height]
    icons.save(output/name,optimize=True)
    meta(output/name,art/'gothic-landmarks.png')
    return ratios

def bank_assets():
    # A small power-of-two sheet can carry mipmaps on mobile. Leave a gutter
    # on all sides of each sprite so the lower levels cannot pick up a neighbour.
    codes='T0 T1 T2 T3 T4 T5 T6 T7 T8 T10 T11 W0 W1 W2 E2 E4 E5 Q8 S7 E3'.split()
    sheet=Image.new('RGBA',(1024,1024))
    uv={}
    for i,code in enumerate(codes):
        tile=river_cut(code).copy()
        tile.thumbnail((168,224),Image.Resampling.LANCZOS)
        x,y=102+204*(i%5)-tile.width//2,128+256*(i//5)-tile.height//2
        sheet.paste(tile,(x,y))
        uv[code]=[x,y,*tile.size]
    path=output/'river-banks.png'
    sheet.save(path,optimize=True)
    meta(path,art/'gothic-landmarks.png')
    return uv

def river_assets(codes):
    # Keep native-sized entrances in the same draw atlas as the small props.
    # Pack by height, leaving 3 px around every rectangle for linear filtering.
    def fitted(code):
        sprite=river_cut(code).copy()
        # Lanterns are 57 cm wide. Reserve the atlas space for large entrances.
        limit={'P7':120,'P4':192,'P5':224,'P11':272,'H1':280,'B0':690,'W0':512,'W1':480,'W2':512}.get(code)
        if not limit and code[0]=='T':limit=210
        if not limit and code[0] in 'RCSVHGE':limit=362
        if code in ('S0','S1','S4','S6','S7','Q8','B1','B2','W10','W8','W14','E4','E5','E2'):limit=228
        if code.startswith('N'):limit=332 if code in ('N0','N3','N4','N6') else 224
        if code in ('D1','D4'):limit=768
        if limit:sprite.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        return sprite
    sprites=sorted(((c,fitted(c)) for c in codes),key=lambda item:-item[1].height)
    uv={}
    side=3584
    heights=np.zeros(side//8,dtype='i')
    icons=Image.new('RGBA',(side,side))
    for code,sprite in sprites:
        count=math.ceil((sprite.width+6)/8)
        slots=np.lib.stride_tricks.sliding_window_view(heights,count).max(axis=1)
        start=int(slots.argmin())
        x,y=start*8,int(slots[start])
        assert y+sprite.height+6<=4096,(code,y,sprite.size)
        heights[start:start+count]=y+sprite.height+6
        icons.paste(sprite,(x+3,y+3))
        uv[code]=[x+3,y+3,*sprite.size]
    icons=icons.crop((0,0,side,math.ceil(int(heights.max())/64)*64))
    icons.save(output/'river-details.png',optimize=True)
    meta(output/'river-details.png',art/'gothic-landmarks.png')
    folder(output/'interiors')
    for room in sorted({v[0] for sites in rooms.values() for v in sites.values()}):
        file=output/'interiors'/(room+'.jpg')
        Image.open(river_art/f'03-{room}.png').convert('RGB').save(file,quality=96,subsampling=0,optimize=True)
        meta(file,art/'earth-v3.jpg')
    return uv

def join_edges(rgb,period=None):
    # Quilt the two margins along a winding, low-contrast cut. A narrow
    # feather preserves grains and cracks. Roll the join inside the tile so
    # the repeat boundary itself falls on adjacent original texels.
    h,w,_=rgb.shape
    n=w-period if period else w//6
    left,right=rgb[:,-n:],rgb[:,:n]
    cost=np.mean((left-right)**2,axis=2)
    cost[:, :6]=cost[:, -6:]=np.inf
    # End at the starting column so the second pass preserves the first wrap.
    cost[0,:n//2]=cost[0,n//2+1:]=np.inf
    parent=np.zeros((h,n),dtype=np.int8)
    xs=np.arange(n)
    for y in range(1,h):
        prev=cost[y-1]
        neighbours=np.stack([np.roll(prev,1),prev,np.roll(prev,-1)])
        parent[y]=neighbours.argmin(axis=0)-1
        cost[y]+=neighbours.min(axis=0)
    cut=np.empty(h,dtype=int)
    cut[-1]=n//2
    for y in range(h-1,0,-1):
        cut[y-1]=cut[y]+parent[y,cut[y]]
    weight=ndimage.gaussian_filter((xs>=cut[:,None]).astype('f'),1.8,mode=('wrap','nearest'))[:,:,None]
    strip=left+(right-left)*weight
    return np.roll(np.concatenate((rgb[:,n:-n],strip),axis=1),n,axis=1)

def periodic_resize(tile,side):
    # Sample outside the box from the other side, including the filter kernel.
    if tile.size==(side,side):return tile
    pad=math.ceil(3*max(1,tile.width/side))
    padded=Image.fromarray(np.pad(np.asarray(tile),((pad,pad),(pad,pad),(0,0)),mode='wrap'))
    return padded.resize((side,side),Image.Resampling.LANCZOS,box=(pad,pad,pad+tile.width,pad+tile.height))

# Same metre units as MapArt and StonebridgeTown. Rounding is only for the
# offline chart raster. The walking renderer uses the exact native periods.
materials=json.loads((current/'surfaces.json').read_text(encoding='utf8'))
river_metres=materials['periodMetres']
water_tile=materials['water']

# Preserve the original campaign images. Only surfaces with a hard edge need
# chapter-local seamless versions, at exactly the original pixel dimensions.
quilted=set(materials['seamlessCopies'])
night_tiles={name:(sheet,i) for sheet,names in materials['sheets'].items() for i,name in enumerate(names)}

def night_tile(name):
    sheet,i=night_tiles[name]
    master=Image.open(current/'nightlands'/(sheet+'.png')).convert('RGB')
    # Keep whole repeats of the precision-laid inlays. A winding cut through
    # a gold line or the marble joints would visibly break the pattern.
    repeats={'moon-marble':(56,56,569,561),'gilt-porphyry':(678,54,1094,465)}
    if name in repeats:
        tile=master.crop(repeats[name])
        rgb=np.asarray(tile,dtype='f').copy()
        for _ in range(2):
            for j in range(5):
                diff=(rgb[:,j]-rgb[:,-1-j])*(.46-j*.09)
                rgb[:,j]-=diff
                rgb[:,-1-j]+=diff
            rgb=rgb.transpose(1,0,2)
    else:
        x,y=(i%2)*627,(i//2)*627
        rgb=np.asarray(master.crop((x+5,y+5,x+622,y+622)),dtype='f')
        periods={'court-damask':(422,404),'forge-setts':(511,568),
                 'sun-ivory':(569,551),'crown-fans':(566,513)}
        for period in periods.get(name,(None,None)):
            rgb=join_edges(rgb,period).transpose(1,0,2)
    if name=='ember-crust':
        # At the wide field view a hairline fissure falls below a pixel.
        # Extend only existing hot veins, filtering across both repeat seams.
        hot=np.clip((rgb[:,:,0]-rgb[:,:,2]-42)/95,0,1)
        core=ndimage.maximum_filter(hot,5,mode='wrap')
        bloom=ndimage.gaussian_filter(core,7,mode='wrap')
        rgb=np.minimum(255,rgb+core[:,:,None]*[187,49,0]+bloom[:,:,None]*[200,35,0])
    return periodic_resize(Image.fromarray(np.uint8(rgb+.5)),512)

@lru_cache(None)
def river_tile(name,side=None):
    if side is not None:
        return periodic_resize(river_tile(name),side)
    if name in night_tiles:return night_tile(name)
    src=Image.open(art/(name+('.png' if name==water_tile else '.jpg'))).convert('RGB')
    side=src.width
    if name in quilted:
        rgb=np.asarray(src,dtype='f')
        for _ in range(2):
            rgb=join_edges(rgb).transpose(1,0,2)
        src=Image.fromarray(np.uint8(rgb+.5))
    return periodic_resize(src,side)

def publish_surfaces(names):
    folder(output/'surfaces')
    for name in sorted(names):
        target=output/'surfaces'/(name+'.jpg')
        river_tile(name).save(target,quality=97,subsampling=0,optimize=True)
        meta(target,art/('earth-v3.jpg' if name in night_tiles else target.name))

def spec(name):
    prefix='expedition/surfaces/' if name in quilted or name in night_tiles else 'flat2d/terrain-v1/'
    return [prefix+name,river_metres[name]]

def surfaces(key,bed,track,court,deck):
    # Six independent full-colour samples and two map-space control images.
    # Use the original campaign resources directly where they already wrap.
    soil,variation=bed
    return dict(soil=spec(soil),variation=spec(variation),road=spec(track),
                court=spec(court),water=spec('basalt-flow' if key=='34' else water_tile),
                deck=spec(deck))

def layer(image,color,mask):
    mask=Image.fromarray(np.uint8(np.clip(mask*255,0,255)))
    image.paste(color,(0,0,image.width,image.height),mask)

def river_paving(mask,sites,ppm,key):
    # As in StonebridgeTown.marketPaving, join the steps to the street with
    # overlapping plots. Site-relative metres are independent of collision.
    pen=ImageDraw.Draw(mask)
    def plot(site,dx,dz,width,depth,yaw=0):
        x,z=sites[site]
        angle=math.radians(yaw)
        c,s=math.cos(angle),math.sin(angle)
        pen.polygon([(round(x+ppm*(dx+u*c+v*s)),round(z+ppm*(dz-u*s+v*c)))
                     for u,v in ((-width/2,-depth/2),(width/2,-depth/2),
                                 (width/2,depth/2),(-width/2,depth/2))],255)
    if key=='33':
        # Limestone steps and loading aprons lie under the surveyed fronts.
        # Keep the through road and the open yards in the original setts.
        for site in ('A','K','N','T'):plot(site,0,-2.3,12,5.7)
        for site in ('C','F','G','M'):plot(site,0,-1.8,10,5.2)
        plot('E',0,-1.6,11,5.1)
        plot('E',-5.5,-1.5,5,3.7)
        for site,dx,dz,width,depth,yaw in [('D',7,-8,32,19,8),('F',-4,-6,26,19,0),('I',1,-7,30,20,0),
                                           ('Q',-6,-10,34,16,5),('S',1,-6,32,18,-6),('G',0,3,33,24,-8),
                                           ('J',2,7,22,18,0),('P',-3,-7,24,16,0)]:
            plot(site,dx,dz,width,depth,yaw)
        return
    # Lighthouse steps, stall and the two approaches across the cape.
    plot('2',.7,-.6,15,7)
    plot('2',-6,-3.7,13,5.7,-28)
    plot('2',2.5,5.2,6.6,15,25)
    # Inn, market and alley. Leave the outlying fields and docks unpaved.
    plot('3',0,-.5,19,10)
    plot('3',-6,-12,41,12,-6)
    plot('3',11,-14,6,21,5)
    plot('4',-6,7,30,8,-4)
    plot('3',-11,-2,17,6.5,-9)
    plot('3',8,-6.5,22,6.5,36)
    plot('4',-2,0,14,6,15)
    plot('s2',2,-.6,14,7,-9)
    plot('s3',0,0,9,15,-10)
    # Estate, bell hall and the offset stair at the cemetery.
    plot('18',0,-1,13,10)
    plot('8',0,0,16,10)
    plot('s1',-4,-6,10,8)
    plot('s1',-2,-2,5.5,12,32)
    plot('s5',0,0,14,11)
    plot('s6',0,0,9,12)
    plot('s7',0,0,11,7)

def bake(key):
    rng=random.Random(int(key))
    coast=key in frontages
    branch=key in districts
    region=districts[key] if branch else regions[key]
    k=region.get('base',key)
    path=output/key
    folder(path)
    ratios=river_uv if coast else classic_uv
    symbols=frontages[key] if coast else citadels.fronts[key]
    assert len(symbols.split())==len(region['sites']),key
    arena=k=='82'
    width,depth=(360,240) if coast else (66,44) if arena else (240,160) if k in ('71','81') else (192,128)
    w,h=(2304,1536) if arena else (width*16,depth*16)
    ppm=w/width
    # Physical world is right handed. North is -Z with a fixed camera at +Z.
    scale=lambda x,y:(round(w*x/1000),round(w*y/1000))
    world=lambda x,y:[round((x-w/2)/ppm,3),round((y-h/2)/ppm,3)]
    sites={i:scale(*s['xy']) for i,s in region['sites'].items()}
    plan={'name':region['title'],'width':width,'depth':depth,'spawn':region['start'],'sites':{},'paths':[], 'props':[], 'uv':{},'blocked':[]}
    for i,s in region['sites'].items():
        plan['sites'][i]=[s['name'],*world(*sites[i]),s['spots'][0][2]]
    if coast:
        plan['rooms']=rooms[key]
        plan['fronts']={}
        plan['scatter']=[]
    else:
        palette=materials['paving'][key]
        bed,track,court_tile,deck_material=palette[:4]
        plan['paving']={role:spec(name) for role,name in zip(('soil','road','court','deck','accent'),palette)}
    if branch:
        plan['style']=k
    else:
        origin=Image.open(source/region['img']).convert('RGB')
        origin.thumbnail((1536,1024),Image.Resampling.LANCZOS)
        origin.save(path/'region.jpg',quality=91)
    def field(freq):
        a=np.random.default_rng(rng.randrange(999999)).normal(0,1,(round(h/freq),round(w/freq))).astype('f')
        return np.asarray(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC))
    def paving_tile(name):
        # Identical origin and repeat length for the chart and the field.
        side=round(river_metres[name]*ppm)
        sample=river_tile(name,side)
        sheet=Image.new('RGB',(w,h))
        for x in range(0,w,side):
            for y in range(0,h,side):
                sheet.paste(sample,(x,y))
        return sheet
    def channel(weight):
        return Image.fromarray(np.uint8(255*np.clip(weight,0,1))).resize((w//4,h//4),Image.Resampling.BILINEAR)
    # Two distance fields distinguish the centre of the tread and the walkable verge.
    # Wide, irregular indoor courts and open farmland contrast with the hanging decks.
    def blank():return Image.new('L',(w,h))
    tread,deck,plaza=blank(),blank(),blank()
    def line(a,b,n):
        pen=ImageDraw.Draw(a)
        pen.line(b,255,n,joint='curve')
        r=n//2
        for x,y in b:pen.ellipse((x-r,y-r,x+r,y+r),255)
    if arena:
        ImageDraw.Draw(tread).ellipse((w*.101,h*.173,w*.905,h*.658),255)
        ImageDraw.Draw(tread).ellipse((w*.248,h*.281,w*.721,h*.529),0)
        ImageDraw.Draw(tread).polygon([scale(378,0),scale(627,0),scale(596,270),scale(416,270)],0)
        line(tread,[scale(328,379),scale(173,635)],round(6.5*ppm))
    for index,route in enumerate(region['roads']):
        parts=route.split('@')[0].split('-')
        nodes=[sites[t] if ',' not in t else scale(*map(float,t.split(','))) for t in parts]
        plan['paths'].append([parts[0],parts[-1],*[world(*p) for p in nodes[1:-1]]])
        if arena:continue
        elevated=(not branch and index in bridges[k]) or route in region.get('sideDecks',[])
        lane=(rng.uniform(3.6,4.2) if elevated else rng.uniform(4,6.2))
        if coast:
            if not elevated:nodes=river_route(key,index,nodes)
            lane=rng.uniform(4.1,4.9) if elevated else rng.uniform(3.7,5.3)
            if key=='34':lane+=1.8
            # A route may cross several inlets. Only wet stretches become spans.
            line(tread,nodes,round(ppm*lane))
            if elevated:line(deck,nodes,round(ppm*lane))
            continue
        if k=='81' and index in [4,10]:lane=8
        if k=='71' and index in [5,7]:lane=2.9
        line(tread,nodes,round(ppm*lane))
        if elevated:line(deck,nodes,round(ppm*lane))
    for i,(x,y) in sites.items():
        if arena:continue
        a,b=[round(ppm*(rng.uniform(8.2,11.7) if coast else rng.uniform(5.2,8.7))) for _ in range(2)]
        if k=='50':a+=16;b+=14
        pen=ImageDraw.Draw(plaza)
        if key in ('33','34'):
            pen.rounded_rectangle((x-a,y-b,x+a,y+b),radius=round(1.35*ppm),fill=255)
        elif k=='81' and i in ('7','8','9','18','20'):
            a=b=round(ppm*(9.7 if i=='8' else 6.8))
            pen.ellipse((x-a,y-b,x+a,y+b),255)
        elif k in ('4','6','51','80','81'):
            c=round(min(a,b)*{'4':.09,'6':.17,'51':.58,'80':.27,'81':.11}[k])
            pen.polygon([(x-a+c,y-b),(x+a-c,y-b),(x+a,y-b+c),(x+a,y+b-c),(x+a-c,y+b),(x-a+c,y+b),(x-a,y+b-c),(x-a,y-b+c)],255)
        else:pen.ellipse((x-a,y-b,x+a,y+b),255)
    def signed(mask):
        # Sample the distance field more sparsely than the albedo, still at
        # four samples per collision cell on the large maps.
        step=2
        a=np.asarray(mask)[::step,::step]>0
        if not a.any():return np.full((h,w),-1000,dtype='f')
        dist=(ndimage.distance_transform_edt(a)-ndimage.distance_transform_edt(~a)).astype('f')
        if step==1:return dist
        return np.asarray(Image.fromarray(dist*step).resize((w,h),Image.Resampling.BILINEAR))
    rough=field(39)*3+field(8)*1.45+field(3)*.65
    road=signed(tread)
    span=signed(deck)
    court=signed(plaza)
    roughness={'50':2.6,'70':1.7,'71':.8,'81':.18,'82':0}.get(k,1.)
    apron={'3':1.7,'6':2.9,'4':1.7,'50':3.3,'51':2.7,'70':2.9,'71':1.25,'80':1.7,'81':1.3,'82':0}[k]*ppm
    if arena:solid=road.copy()
    elif coast:
        rng.randrange(999999)  # Preserve the coast noise sequence after the surveyed roads.
        shelf=blank()
        pen=ImageDraw.Draw(shelf)
        if key=='3':
            for outline in coasts:pen.polygon([scale(*p) for p in outline],255)
            for x,y,a,b in inlets:pen.ellipse((*scale(x-a,y-b),*scale(x+a,y+b)),0)
        elif key=='34':vault(shelf,sites,ppm)
        else:shore_mask(key,shelf,scale)
        pen.rectangle((0,0,w-1,h-1),outline=0,width=round(ppm*4))
        scarp=field(310)*39+field(111)*18+field(45)*8+rough
        coast_noise={'3':1.35,'31':1.8,'32':1.7,'33':.36,'34':.06}[key]
        bank=signed(shelf)+scarp*coast_noise
        # Keep doorsteps on level ground, without growing solid strips under bridges.
        solid=np.maximum(bank,court+rough*.35)
        if key=='34':
            # Ground galleries are wider than their worn path. Leave openings
            # under the raised walkways, including the route over the drowned well.
            solid=np.maximum(solid,np.minimum(road+ppm*3.6,-span))
            ring=blank()
            for site,rx,rz in [('I',37,28),('E',32,23),('D',16,16),('R',19,19)]:
                cx,cy=sites[site]
                ImageDraw.Draw(ring).ellipse((cx-rx*ppm,cy-rz*ppm,cx+rx*ppm,cy+rz*ppm),outline=255,width=round(5*ppm))
                ImageDraw.Draw(ring).line((cx-rx*ppm,cy,cx+rx*ppm,cy),fill=255,width=round(5*ppm))
            solid=np.maximum(solid,signed(ring))
            del ring
        span=np.minimum(road,ppm-solid)
        del scarp,bank,shelf
    else:
        shelf=blank()
        citadels.landforms(key,shelf,scale)
        weather=field(198)*ppm*2.8+field(57)*ppm*.96+rough
        noise={'4':1.2,'50':1.35,'51':1.1,'6':.12,'70':1.18,'71':.57,'80':.68,'81':.025}[k]
        bank=signed(shelf)+weather*noise
        land=np.minimum(road+apron+rough*roughness+field(128)*apron*.27,-span-ppm)
        solid=np.maximum.reduce([bank,land,court+rough*.22])
        span=np.minimum(road,ppm-solid)
        del bank,land,weather,shelf
    edge=np.maximum(solid,span)
    walk=edge>0
    # Only retain land reachable from the start, including the two sides of every court.
    regions_mask,_=ndimage.label(walk)
    sx,sy=sites[region['start']]
    walk=regions_mask==regions_mask[sy,sx]
    edge[~walk]=-np.abs(edge[~walk])
    del regions_mask
    # Local rock, dirt, worked street and roof surfaces repeat at metre scale.
    # The prison has a hand-aligned panorama. All other region paintings are reference only.
    if coast:
        bed,alternate,track,court_tile,deck_material=materials['river'][key]
        patches,tufts=field(153),field(36)
        verge=np.clip(1+road/(3.5*ppm),0,1)
        bank=np.clip(1-edge/(6*ppm),0,1)
        if key=='3':
            soil_mix=.18+.20*patches+.08*tufts+.27*verge+.31*bank
        elif key=='32':
            soil_mix=.16+.25*patches+.08*tufts+.51*bank+.18*verge
        elif key=='33':
            soil_mix=.34+.28*patches+.08*tufts+.44*bank-.18*verge
        else:soil_mix=.38+patches*.25+tufts*.14+bank*.24
        soil_mix=np.clip(soil_mix,0,1)
        del patches,tufts,verge,bank
        if key!='34':
            # Underlying depth crosses the bridge without following its silhouette.
            depth_noise=field(158)*.068+field(31)*.026
            bank_depth=channel(-solid/(15*ppm)+depth_noise*np.clip(-solid/(2*ppm),0,1))
            del depth_noise
        plan['surfaces']=surfaces(key,(bed,alternate),track,court_tile,deck_material)
        # Let the grey shelf show through the beach in patches, especially
        # near the fringes. Detail and colour follow the same irregular mask.
        paving=np.clip((court+rough*.42)/18,0,1)
        if key in ('3','33'):
            stone=blank()
            river_paving(stone,sites,ppm,key)
            paving=np.clip((signed(stone)+rough*.85-ppm*.4)/(ppm*1.7),0,1)
            paving=paving*paving*(3-2*paving)
            if key=='33':paving*=.77
            del stone
        elif key=='31':
            paving=np.clip(1-abs(edge+rough*1.5)/(ppm*7),0,1)*.87
        elif key=='32':
            paving=crop_fields(blank(),sites,ppm)*np.clip(edge/40,0,1)*np.clip(-road/20,0,1)
        elif key=='34':
            paving=np.clip((court+rough*.19-15)/6,0,1)*.52
        # A narrow lip of wet soil beneath the shoreline stones. Quays and
        # crypt floors keep a straight cut against the water or drop.
        water=np.clip((-edge-8-rough*.35)/6 if key not in ('33','34') else -edge/4,0,1)
        decking=np.clip((span+1)/2,0,1)*np.clip((12-solid)/12,0,1)
        approach=np.clip((span+rough*.4+8)/12,0,1)*np.clip(solid/12,0,1)*np.clip(-court/16,0,1)
        if key=='34':
            # Keep a continuous flagstone floor in each room. A network of
            # uniformly bright streaks between the objects reads as a diagram.
            street=np.clip((solid+rough*.6-ppm*1.5)/(3.1*ppm),0,1)*(.72+.11*field(175))
            street*=.76+.24*np.clip((road+ppm*6)/(ppm*7),0,1)
            paving=np.clip((court+rough*.28)/14,0,1)*.33
        else:
            street=np.maximum((road+rough*(.56 if key=='33' else 1.45)+14)/22,approach)*walk
            street*=.84 if key=='32' else .91
        blend=Image.merge('RGBA',(
            channel(street),
            channel(paving*.91),
            channel(soil_mix),
            channel((128+127*decking-127*water*(1-decking))/255)))
        del soil_mix,water,decking,approach,paving,street
        rim=np.clip(road*.35,0,1)*np.clip((8-road)/3,0,1)*np.clip(-solid/9,0,1)
        border=rim*np.where(road<4,-.92,.57).astype('f')
        if key=='33':
            # A damp cut-stone quay and narrow coping along open harbour walls.
            border+=np.clip(1-abs(solid-8)/6,0,1)*np.clip(-road/9,0,1)*.51
        elif key=='34':
            border-=np.clip(1-abs(edge-11)/10,0,1)*.65
        del rim
    else:
        buildings=citadels.buildings(k,sites,ppm,solid,road,span,walk,cut)
        under,blend,field_channel,lighting=citadels.paint(
            k,sites,ppm,edge,solid,road,span,court,rough,field,palette,paving_tile,blank,layer,channel,origin if arena else None,buildings)
        blend.save(path/'blend.png',optimize=True)
        meta(path/'blend.png',art/'gothic-landmarks.png')
        del blend
    if key=='34':
        # Honed stone frames around the enclosed halls and masonry along voids.
        trim=np.clip(3.2-np.abs(solid-ppm*1.7),0,1)
        for site,rx,rz in [('I',22,15),('C',16,24),('E',21,14),('R',11,10)]:
            x,y=sites[site]
            yy,xx=np.ogrid[:h,:w]
            d=np.hypot(((xx-x)/(rx*ppm)).astype('f'),((yy-y)/(rz*ppm)).astype('f'))
            trim+=np.clip(2.2-np.abs(d-1)*ppm*rz,0,1)*np.clip(edge/8,0,1)
        border=np.clip(border+trim*.61-np.clip(2-np.abs(edge-7),0,1)*.69,-1,1)
    if coast:
        # Storm clouds, tree canopies, wet edges and window light stay separate.
        mid={'3':.97,'31':.93,'32':.95,'33':.95,'34':.94}[key]
        canopy=grove_mask(key,blank(),sites,ppm).filter(ImageFilter.GaussianBlur(4*ppm))
        lighting=np.clip(mid+field(355)*.089+field(115)*.045+rough*.004,.61,1.13)
        lighting-=np.asarray(canopy,dtype='f')*(.16/255)
        lighting+=np.clip((road+32)/60,0,1)*(.022 if key=='34' else .045)
        lighting-=np.clip(1-abs(solid)/62,0,1)*.22
        del canopy
    lighting*=1-.38*np.exp(-np.abs(edge)/12)
    if not coast:
        exposure=lighting
        under=Image.fromarray(np.uint8(np.clip(np.asarray(under)*lighting[:,:,None],0,255)))
    reserve=np.maximum(road,span)
    if coast:
        # A bridge shades the water slightly. Do not project land lighting,
        # the foot of a boulder or the silhouette of a boat into the water.
        # No ground colour or fine grain is stored in its channels.
        exposure=lighting*np.where(edge<0,.63+.37*np.clip(-edge/23,0,1),1).astype('f')
        if key!='34':
            bridge_light=1.06-.24*np.clip(1+span/(ppm*1.8),0,1)
        trim_channel=channel(.5+.5*border)
        del border
    del lighting,tread,deck,plaza
    def scatter(code,x,y,size,light):
        flip=rng.random()<.5
        plan['scatter'].append([code,*world(x,y),round(-size if flip else size,3),round(light,3)])
    # Working gear is measured against the actor, never scaled like a house.
    sizes={'P4':.94,'P5':1.22,'P11':1.65,'W10':2.20,'H1':2.45,'W8':2.8}
    def prop(code,x,y,size,entry=False):
        if coast and code in sizes:size=sizes[code]
        plan['props'].append([code,*world(x,y),round(size,2)])
        plan['uv'][code]=ratios[code]
        if not coast or size<1.7 or code.startswith('E') or code in ('N0','H8','Q3'):return
        # Only the footprint is solid. Protect each authored trail and landing,
        # including approaches where the painted eave overhangs the road.
        r=round(size*ppm*(.39 if code[0] not in 'TW' or code=='W6' else .23))
        box=np.s_[max(0,y-round(r*.65)):y+round(r*.26),max(0,x-r):x+r]
        if entry or (code.startswith('Q') and size>=5):
            # The centre of each doorway is on the south lip of the footprint.
            walk[box]=False
        else:
            walk[box]&=(reserve[box]>-ppm*.65)|(court[box]>ppm)
    # Find a clear flank, including junctions in the middle of open country.
    lamps=[]
    for (i,(x,y)),code in (zip(sites.items(),symbols.split()) if coast else []):
        # Character-scale frontage, following AreaDefinitions' tower/house/gate sizes.
        size={'C0':13.4,'C1':7.8,'W6':6.2,'W14':2.2,'G3':5.8,'S0':3.3,'S1':7.2,
              'S2':5.9,'S3':6.3,'H0':8.5,'H1':5.8,'H6':8.4,'H8':6.7,'B0':5.8,'B1':1.16,'E4':3.2,'E5':3.6,'T8':4.5}.get(code,
               11.8 if code[0] in 'CGV' else 9.6 if code[0] in 'HRS' else 5.2)
        if code[0]=='Q':size=[8.75,5.45,9.75,8.9,8.05,8.5,7.4,8.9,3.9][int(code[1:])]
        entry=i in rooms[key]
        size={'N1':2.65,'N2':1.78,'N3':7.4,'N4':8.5,'N5':3.9,'N6':6.4,'N7':3.1,'N8':1.7,
                  'W0':5.5,'W1':5,'Q8':3.4,'W6':5.6,'T3':3.7,'S7':4.7,'S0':2.1,'S4':2.3,'G3':4.8}.get(code,size)
        if entry:
            size={'D0':7.2,'D1':8.2,'D2':6,'D3':7.3,'D4':8.9,'V1':6.1,'Q1':5.3}.get(code,min(size,7.7))
        options=[]
        # Hero-facing landmark stays on the north shoulder of its own court.
        for dx,dz in ((0,-4),(-5,-3),(5,-3),(-4,-5),(4,-5)):
            u,v=round(x+dx*ppm),round(y+dz*ppm)
            if solid[v,u]>(.51*size+.2)*ppm:
                options.append((road[v,u],u,v))
        if not options:options.append((0,x,y-round(2*ppm)))
        if options or entry:
            _,X,Y=min(options) if options else (0,x,y)
            if entry:
                # Place the steps ON the plaza. Account for perspective: the
                # front of the asymmetric crypt stair is left of its centre.
                dx={'D0':.04,'D1':.09,'D2':.06,'D3':.045,'D4':.155,'Q1':.12}.get(code,0)
                X,Y=x+round(size*ppm*dx),y-round(2.6*ppm)
                if key=='3' and i=='s1':
                    # The waterfront crypt keeps its own headland above the road.
                    X,Y=x-round(4*ppm),y-round(8.31*ppm)
                landing=world(X-round(size*ppm*dx),Y+round(1.8*ppm))
                plan.setdefault('doors',{})[i]=landing
                plan['sites'][i][1:3]=landing
            elif code in ('Q0','Q7','Q2'):
                # The aperture faces south. Keep its steps on the clear plaza,
                # adjacent to the landing instead of on the far side of a cliff.
                X,Y=x,y-round(2.75*ppm)
                plan.setdefault('doors',{})[i]=world(X,Y+round(ppm*1.25))
            elif code.startswith('Q'):
                X,Y=x-round(2.5*ppm),y-round(3.4*ppm)
            if i in plan.get('doors',{}):
                plan['fronts'][i]=len(plan['props'])
            prop(code,X,Y,size,entry)
            if code[0] in 'CDGHVR' or code in ('Q0','Q1','Q2','Q4','Q7','N4','N3'):
                lamps.append((X-round(.44*size*ppm),Y+15))
            if code in ('Q0','Q7','Q2','Q6'):
                lamps.append((X+round(.44*size*ppm),Y+15))
    if not coast:
        for code,x,y,size in buildings:
            prop(code,x,y,size)
            if code in ('N8','X6','X0','X2','X1','X5','G0','G6','H7','H2','V7','V5','W6','C7','N4','R1','R5','G7'):
                lamps.append((x,y))
    if coast:
        dress(key,sites,ppm,plan,rng,solid,road,walk,prop,scatter,lamps)
        # Keep small scuffs and scree in irregular patches outside the main streets.
        waiting={'3':['W0','W2','T2','T3'],'31':['E4','E5','E5','E2'],'32':['W0','Q8','W1','Q8'],
                    '33':['T4','T5','E3'],'34':['T1','T3','S7']}[key]
        for _ in range(145 if key in ('33','34') else 310):
            x=rng.randrange(64,w-64)
            y=rng.randrange(64,h-64)
            if edge[y,x]<4*ppm or not walk[y,x] or court[y,x]>-.3*ppm or reserve[y,x]>-6*ppm:continue
            code=rng.choice(waiting)
            for _ in range(rng.randint(2,6)):
                a,b=x+rng.randint(-65,65),y+rng.randint(-60,60)
                if 0<a<w and 0<b<h and walk[b,a] and reserve[b,a]<-2*ppm:
                    scatter(rng.choice(['T6','T8','T10','T7'] if key=='32' else ['T0','T4','T5']),
                            a,b,rng.uniform(.42,1.52),rng.uniform(.54,.92))
            if key=='31':
                prop(code,x,y,rng.uniform(1.2,1.85) if code=='E2' else rng.uniform(1.85,3.15))
            elif code in ('W0','W1','W2','T1','T2','T3','T8','Q8'):
                prop(code,x,y,rng.uniform(1.8,3.27))
    del road,solid
    cells=set()
    ys,xs=np.where((edge<-2)&(edge>-6)) if coast else ([],[])
    if len(xs):
        for n in rng.sample(range(len(xs)),min(8000,len(xs))):
            x,y=xs[n],ys[n]
            cell=(x//62,y//62)
            if cell in cells or span[y,x]>-16 or any(math.hypot(x-X,y-Y)<92 for X,Y in lamps):continue
            cells.add(cell)
            code=rng.choice(waiting)
            scatter(code,x,y,rng.uniform(1.6,3.6) if code in ('W0','W1','W2') else rng.uniform(1,2.8),rng.uniform(.43,.83))
    if key!='34' and coast:
        for n in rng.sample(range(len(xs)),min(620 if key=='33' else 1800,len(xs))):
            x,y=xs[n],ys[n]
            if span[y,x]>-14 or reserve[y,x]>-18:continue
            if key=='33':code=rng.choice(['E3','E4','E5','T4'])
            elif key=='32' and rng.random()<.46:code='Q8'
            else:code=rng.choice(['T4','T8','T10','T11'] if key=='32' else ['T0','T2','T3','T4'])
            scatter(code,x,y,rng.uniform(.7,2.35),rng.uniform(.64,1.0))
    for x,y in sorted(zip(xs[::40],ys[::40]),key=lambda p:p[1]):
        if rng.random()<.55:
            scatter(rng.choice(['T6','T8','T10','T7'] if k=='50' else ['T0','T4','T5']),x,y,rng.uniform(.45,1.65),rng.uniform(.51,.96))
    # Colour pools can spill over the edge, but never change the collision silhouette.
    luma=blank()
    for x,y in lamps:
        radius=(44 if key=='34' else 34) if coast else round(ppm*2.25)
        ImageDraw.Draw(luma).ellipse((x-radius,y-radius*.80,x+radius,y+radius*.80),255)
        if coast:prop('P7',x,y,.57)
    del court,reserve
    # Build stone foundations down the escarpment, then bring the coping up to
    # each facade's foot. The decks stop at the same shoulder as the player.
    if coast:
        face,cap=blank(),blank()
        side,top=ImageDraw.Draw(face),ImageDraw.Draw(cap)
        for code,x,z,size in plan['props']:
            if code.startswith('E') or code in ('Q3','H8','B0','N0','N6','Q8'):continue
            if code[0] in 'TP' or code in ('W0','W1','W2','W14','S5','S6') or size<1.7:continue
            x,y=round(w/2+x*ppm),round(h/2+z*ppm)
            r=size*ppm*.58
            drop=r*(.72 if k=='80' else .37)
            for j in range(5):
                t=1-j*.18
                side.polygon([(x+dx*r,y+dy*r+drop*t) for dx,dy in ((-.98,-.16),(-.78,-.45),(.68,-.45),(1,-.1),(.8,.2),(-.67,.2))],254)
            top.polygon([(x+dx*r,y+dy*r) for dx,dy in ((-.98,-.16),(-.78,-.45),(.68,-.45),(1,-.1),(.8,.2),(-.67,.2))],255)
        outside=np.clip((3-edge)/5,0,1)
        # Keep stone footings under the handful of buildings overhanging a bank.
        foot=np.maximum(np.asarray(face),np.asarray(cap))/np.float32(255)*outside
        foundation=channel(foot)
        if foundation.getbbox():
            r,g,b,a=blend.split()
            a.paste(128,mask=foundation)
            g.paste(255,mask=foundation)
            blend=Image.merge('RGBA',(r,g,b,a))
        blend.save(path/'blend.png',optimize=True)
        meta(path/'blend.png',art/'gothic-landmarks.png')
        del foot,foundation,blend,face,cap,outside
    shadow=blank()
    for code,x,z,size in plan['props']:
        x,y=round(w/2+x*ppm),round(h/2+z*ppm)
        r=size*ppm
        if code.startswith('E') or code in ('Q3','B0','H8','N0'):
            ImageDraw.Draw(shadow).ellipse((x-r*.46,y-r*.13,x+r*.46,y+r*.035),125)
        else:
            if coast:
                ImageDraw.Draw(shadow).ellipse((x-r*.58,y-r*.24,x+r*.55,y+r*.14),160)
            else:
                # A shallow contact shadow beneath the sill. Keep the back
                # of a tall facade and the tree canopy out of its footprint.
                pen=ImageDraw.Draw(shadow)
                spread=r*(.29 if code in ('W0','W1','W2','X8','N6') else .46)
                pen.ellipse((x-spread*1.25,y-r*.22,x+spread*.87,y+r*.055),96)
                pen.ellipse((x-spread,y-r*.105,x+spread,y+r*.031),147)
    occlusion=np.asarray(shadow.filter(ImageFilter.GaussianBlur(6 if coast else ppm*.195)),dtype='f')/255
    glow=np.asarray(luma.filter(ImageFilter.GaussianBlur(34 if coast else 26)),dtype='f')/255
    if coast:
        ambient=exposure*(1-occlusion)
        if key!='34':
            ambient=np.where(edge<0,bridge_light,ambient)
            del bridge_light
        light_map=Image.merge('RGB',(channel(ambient*.8),channel(glow),trim_channel))
        if key!='34':
            light_map.putalpha(bank_depth)
            del bank_depth
        del ambient
        light_map.save(path/'light.png',optimize=True)
        meta(path/'light.png',art/'gothic-landmarks.png')
        del exposure,light_map
    else:
        layer(under,(6,4,9),occlusion)
        glow*=1-occlusion
        light={'80':[16,120,93],'71':[38,101,119],'81':[168,72,28],'51':[216,62,6],'82':[171,35,6]}.get(k,[165,93,32])
        under=Image.fromarray(np.uint8(np.clip(np.asarray(under)+glow[:,:,None]*light,0,255)))
        plan['lamp']=light
        light_map=Image.merge('RGB',(channel(exposure*(1-occlusion)*.5),channel(glow),field_channel))
        light_map.save(path/'light.png',optimize=True)
        meta(path/'light.png',art/'gothic-landmarks.png')
    # 0.5 m cells. The .32 m hero radius is checked against merged closed runs.

    cw,ch=width*2,depth*2
    mask=np.array(Image.fromarray(np.uint8(walk)*255).resize((cw,ch),Image.Resampling.BOX))>=128
    open_runs={}
    for j,row in enumerate(mask):
        diff=np.diff(np.r_[0,~row,0].astype('i'))
        runs={}
        for a,b in zip(np.where(diff==1)[0],np.where(diff==-1)[0]):
            a,b=int(a),int(b)
            if (a,b) in open_runs:
                item=open_runs[(a,b)]
                item[3]+=1
            else:
                item=[a,j,b-a,1]
                plan['blocked'].append(item)
            runs[(a,b)]=item
        open_runs=runs
    for i,(name,x,z,_) in plan['sites'].items():
        assert mask[round(z*2+depth),round(x*2+width)],(k,i)
    if coast:
        plan['scatter'].sort(key=lambda p:p[2])
        plan['bankUv']={code:bank_uv[code] for code in sorted({p[0] for p in plan['scatter']})}
        chart=render_chart(path,plan,river_styles[key],river_cut)
        chart.save(path/'chart.jpg',quality=92,subsampling=0,optimize=True)
        meta(path/'chart.jpg',art/'earth-v3.jpg')
    else:
        under.save(path/'terrain.jpg',quality=93,subsampling=0,optimize=True)
        night_chart(under,plan,cut).save(path/'chart.jpg',quality=93,subsampling=0,optimize=True)
        meta(path/'chart.jpg',art/'earth-v3.jpg')
    (path/'plan.json').write_text(json.dumps(plan,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    for name in ['plan.json']+([] if coast else ['terrain.jpg'])+([] if branch else ['region.jpg']):
        meta(path/name,art/('earth-v3.jpg' if name.endswith('jpg') else 'manifest.json'))
    print(key,len(plan['props']),len(plan['blocked']),round(mask.mean()*100,1),flush=True)
if __name__=='__main__':
    from concurrent.futures import ThreadPoolExecutor
    keys=sys.argv[1:] or [*settings,*districts]
    if any(k not in frontages for k in keys):
        classic_uv=atlas('details.png',citadels.codes,320)
        publish_surfaces(night_tiles)
    if any(k in frontages for k in keys):
        river_codes=sorted(set(' '.join(frontages.values()).split())|set(
            'S2 H8 W14 R2 R3 T3 T8 W0 S7 S0 T1 T2 P7 H1 W1 W2 V1 S1 P5 W10 W8 P4 P11 E2 E3 E4 E5 B0 B1 B2 T0 T4 T5 T6 T7 T10 T11 N0 N1 N2 N3 N4 N5 N6 N7 N8 C6 Q3 R6 H7 G3 G8 S6 S5 W6 P11 R1 R7 S4 W10 S0 R4 G4'.split()))
        river_uv=river_assets(river_codes)
        bank_uv=bank_assets()
        styles="const {riverGroundStyle}=require('./assets/scripts/world/data/MapArt');"+\
               "console.log(JSON.stringify(Object.fromEntries(process.argv.slice(1).map(k=>[k,riverGroundStyle(k)]))))"
        river_styles=json.loads(subprocess.check_output(['node','--require','tsx/cjs','-e',styles,*frontages],cwd=root/'src/cocos'))
        # A single changed prop can repack the common sheet. Preserve the UVs
        # for sibling maps even when only one field was requested.
        for sibling in frontages.keys()-set(keys):
            file=output/sibling/'plan.json'
            if not file.exists():continue
            plan=json.loads(file.read_text(encoding='utf8'))
            uv={code:river_uv[code] for code in plan['uv']}
            banks={code:bank_uv[code] for code in sorted({p[0] for p in plan['scatter']})}
            if uv!=plan['uv'] or banks!=plan.get('bankUv'):
                plan['bankUv']=banks
                plan['scatter'].sort(key=lambda p:p[2])
                plan['uv']=uv
                file.write_text(json.dumps(plan,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
        publish_surfaces(quilted)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(bake,keys))

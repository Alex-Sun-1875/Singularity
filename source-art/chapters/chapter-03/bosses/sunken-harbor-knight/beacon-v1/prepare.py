"""Register Gareth's original mounted paintings, relight them, and bake the runtime pages."""
import json
from pathlib import Path
import runpy
import sys
import tempfile

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[6] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
COCOS = ROOT / 'src/cocos'
OUT = COCOS / 'assets/resources/chapters/chapter-03/bosses/sunken-harbor-knight/appearance'
SOURCE = ROOT / 'source-art/characters/boss-atlas-sources-v1/sunken-harbor-knight'
VIEWS = ['down','downleft','left','upleft','up','upright','right','downright']
REGISTERED = HERE.parent/'directional-2d-v2'
sys.path.insert(0,str(ROOT/'tools/design'))
sys.path.insert(0,str(REGISTERED))
from boss_palette import match_palette
from prepare_directions import RETURN_TIPS, SABRE_VERTICAL_SCALE, FLOOR

# 0..15 keep the directional paintings' indices. 16 is the new rearing key.
# 17..22 preserve the extra charge, aiming and cutting keys in the southeast.
COLS = 23
EXTRA = [4,5,6,5,1,9]
SE = [
    ('sabre',0),('rider',1),('rider',7),('rider',10),
    ('charge',2),('charge',5),('charge',9),('charge',14),
    ('sabre',2),('sabre',3),('sabre',5),('sabre',6),
    ('guard',1),('guard',3),('guard',5),('guard',7),
    None,('charge',4),('charge',7),('charge',10),('charge',11),('rider',3),('sabre',4),
]
GEOMETRY = {
    'rider':(433,433,4,224,378),'sabre':(510,494,4,264,417),
    'charge':(440,445,4,230,370),'guard':(510,494,3,264,417),
}


def relight(frame):
    """Use the original painted contours and pigment, including the tattered hem."""
    rgba = np.array(frame)
    rgb = rgba[:,:,:3].astype(np.float32)
    light = rgb @ np.array([.25,.60,.15], dtype=np.float32)
    alpha = rgba[:,:,3].astype(np.float32)/255
    # Preserve coverage along individual strands. Keep transparent neighbours out
    # of the local mean to avoid a false bright contour on the cutout.
    def mean(sigma):
        return ndimage.gaussian_filter(light*alpha,sigma)/np.maximum(.001,ndimage.gaussian_filter(alpha,sigma))
    strokes = mean(.82)
    facets = mean(3.5)
    # A broad warm key across raised planes and a cool fill within the folds.
    key = np.clip((strokes-facets)*.48+(light-strokes)*.12,-15,28)
    value = np.interp(light+key, [0,24,46,70,101,142,190,255],[2,13,30,64,111,164,211,255])
    shade = np.clip((94-value)/64,0,1)
    sun = np.clip((value-70)/80,0,1)
    cool = np.clip((rgb[:,:,2]-rgb[:,:,0]-4)/18,0,1)
    colour = (rgb-light[:,:,None])*(1.34+.16*cool)[:,:,None]
    colour += shade[:,:,None]*[.3,1,4]+(sun*(1-.88*cool))[:,:,None]*[12,4,-6]
    rgba[:,:,:3] = np.clip(value[:,:,None]+colour,0,255).round().astype(np.uint8)
    rgba[alpha==0] = 0
    return Image.fromarray(rgba)


def poses(direction, rear):
    if direction == 'downright':
        art = {name:Image.open(SOURCE/(name+'.png')).convert('RGBA') for name in GEOMETRY}
        for col,item in enumerate(SE):
            if not item:
                yield rear, {}
                continue
            name,index = item
            w,h,cols,ox,oy = GEOMETRY[name]
            x,y = index%cols*w,index//cols*h
            scale = .00846/.012
            cell = art[name].crop((x,y,x+w,y+h))
            cell = cell.resize((round(w*scale),round(h*scale)),Image.Resampling.LANCZOS)
            points = {1:('spearGrip',261.72,62.85),21:('spearGrip',235.61,58.84),
                      2:('spearRelease',337.27,74.33),8:('sabreReturnTip',167,71),
                      10:('sabreTip',380,266),13:('guardBlade',299,129),14:('guardBlade',293,129)}
            sockets = {}
            if col in points:
                key,px,py = points[col]
                sockets[key] = (px*scale,py*scale)
            yield (cell,ox*scale,oy*scale), sockets
        return
    im = Image.open(SOURCE/f'view-{direction}.png').convert('RGBA')
    marks = json.loads((REGISTERED/'sockets.json').read_text())[direction]
    for name in ('sabreTip','guardBlade','guardBrace'):
        px,py = marks[name]
        marks[name] = (px,round(FLOOR+(py-FLOOR)*SABRE_VERTICAL_SCALE.get(direction,1)))
    marks['sabreReturnTip'] = RETURN_TIPS[direction]
    for col in range(16):
        # Preserve v16 corrections to the left backswing and two rear parries.
        index = 12 if direction=='left' and col==9 else 8 if direction in ('up','upleft') and col in (13,14) else col
        x,y = index%4*320,index//4*312
        cell = im.crop((x,y,x+320,y+312))
        key = {1:'spearGrip',2:'spearRelease',8:'sabreReturnTip',10:'sabreTip',13:'guardBlade',14:'guardBrace'}.get(col)
        sockets = {('guardBlade' if key=='guardBrace' else key):marks[key]} if key else {}
        yield (cell,160,279), sockets
    yield rear, {}


def rearing():
    # The eight figures are separated by clear gutters, including the lance tips.
    im = Image.open(HERE/'rear.png').convert('RGBA')
    for d,direction in enumerate(VIEWS):
        x,y = d%4,d//4
        tile = im.crop((x*im.width//4,y*im.height//2,(x+1)*im.width//4,(y+1)*im.height//2))
        ink = tile.getchannel('A').point(lambda a:255 if a>=48 else 0)
        tile = tile.crop(ink.getbbox())
        h = (291,296,293,295,289,293,291,296)[d]
        tile = tile.resize((round(h*tile.width/tile.height),h),Image.Resampling.LANCZOS)
        # The shoulders lift. Keep the saddle over the approach line.
        saddle = np.where(np.asarray(tile)[int(.36*h):int(.63*h),:,3]>100)[1].mean()
        yield tile,float(saddle),h-20


def sheet():
    page = Image.new('RGBA',(16*360,10*344))
    rects,origins,bounds = [],[],[]
    sockets = {k:[] for k in ('sabreTip','sabreReturnTip','spearGrip','spearRelease','guardBlade')}
    slot = 0
    for direction,rear in zip(VIEWS,rearing()):
        cells = list(poses(direction,rear))
        for col,((cell,ox,oy),marks) in enumerate(cells):
            if col==16:
                cell = match_palette(cell,[cells[0][0][0]],limits=(20,10,10),strength=.95)
            x0,y0,x1,y1 = cell.getchannel('A').getbbox()
            tile = relight(cell.crop((x0,y0,x1,y1)))
            w,h = tile.size
            assert w+12<=360 and h+12<=344,(direction,col,w,h)
            x,y = slot%16*360,slot//16*344
            page.paste(tile,(x+6,y+6))
            rects.append([x,y,w+12,h+12])
            origins.append([round(6+ox-x0,2),round(6+oy-y0,2)])
            bounds.append([6,6,6+w,6+h])
            for key,points in sockets.items():
                if key not in marks:
                    points.append(None)
                    continue
                px,py = marks[key]
                point = [round(6+px-x0,2),round(6+py-y0,2)]
                assert 0<=point[0]<=w+12 and 0<=point[1]<=h+12,(direction,key,point)
                points.append(point)
            slot += 1
        if direction!='downright':
            for seq in [rects,origins,bounds,*sockets.values()]:
                seq.extend([seq[-17+n] for n in EXTRA])
    assert len(rects)==COLS*8
    return page.crop((0,0,page.width,344*((slot+15)//16))),dict(
        perFrameRects=rects,perFrameOrigins=origins,alphaBounds=bounds,frameSockets=sockets)


def actions():
    def stroke(frames,starts):
        return dict(frameIndices=frames,phaseStarts=starts,bossPhaseAnchors=[.5,.78],
                    bossHoldFacingOnRecovery=True,loop=False)

    def signal(start):
        return stroke([start,1,21,2,3,0],[0,.08,.29,.5,.665,.86])

    # Continuations start with the very pose held at the previous .78 anchor.
    return dict(
        idle=dict(frameIndices=[0],fps=1),
        idle_outbound=dict(frameIndices=[3],fps=1),
        walk=dict(frameIndices=[17,5,18,6,19,20,4],loop=True,strideMetres=3.1,nominalSpeedMetresPerSecond=5.6),
        hit=dict(frameIndices=[4,0],fps=10),
        death=dict(frameIndices=[4,7,4,4],fps=6),
        spell=signal(0),gareth_javelin_reload=signal(3),gareth_cross_current=signal(3),
        gareth_charge_throw=signal(7),gareth_parry_throw=signal(13),
        attack_sword=stroke([0,4,17,5,18,6,19,20,7,0],[0,.09,.31,.5,.545,.59,.64,.688,.738,.85]),
        gareth_short_charge=stroke([0,4,5,6,7,0],[0,.095,.5,.605,.706,.84]),
        attack_sword_step0=stroke([0,8,9,22,10,11,0],[0,.07,.23,.414,.5,.668,.87]),
        gareth_sabre_return=stroke([11,10,9,8,12,0],[0,.11,.30,.5,.844,.912]),
        attack_sword_step2=stroke([7,8,9,22,10,11,0],[0,.10,.23,.41,.5,.665,.87]),
        gareth_hoof=stroke([7,16,4,7,0],[0,.085,.5,.682,.84]),
        gareth_hoof_after_cut=stroke([8,16,4,7,0],[0,.095,.5,.682,.84]),
        attack_sword_step1=stroke([0,12,13,13,14,14,13,13,15,0],[0,.08,.25,.5,.54,.58,.66,.78,.83,.91]),
        gareth_parry_cut=stroke([13,9,22,10,11,0],[0,.14,.39,.5,.67,.87]),
    )


def effects():
    original = Image.open(HERE/'vfx.png').convert('RGBA')
    folder = OUT.parent/'vfx'

    def strip(n,w,h):
        y = original.height*n//4
        part = original.crop((0,y,original.width,original.height*(n+1)//4))
        box = part.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox()
        return part.crop(box).resize((w,h),Image.Resampling.LANCZOS)

    def foam(part):
        silver = ImageOps.colorize(part.convert('L'), black='#162438', mid='#8099b4', white='#ffffff')
        silver.putalpha(part.getchannel('A'))
        return silver

    # Keep the original steel paintings intact. Only the water uses the new sheet.
    waves = Image.new('RGBA',(384,672))
    waves.paste(Image.open(HERE.parent/'skill-effects-v2/sabre-wave.png').convert('RGBA'),(4,4))
    waves.paste(foam(strip(0,376,88)),(4,388))
    def wind(part, height):
        streak = ImageOps.colorize(part.convert('L'),black='#6686a3',mid='#b5d4f2',white='#f8fcff')
        streak.putalpha(part.getchannel('A'))
        return streak.resize((376,height),Image.Resampling.LANCZOS)

    # The second study has a sharp crest at (937,820). Feather the cropped tail.
    air = Image.open(HERE/'spear-air.png').convert('RGBA').crop((272,660,972,980))
    fade = np.clip(np.arange(air.width)/(air.width*.18),0,1)
    alpha = np.asarray(air.getchannel('A'))*fade**2*(3-2*fade)
    air.putalpha(Image.fromarray(alpha.round().astype(np.uint8)))
    waves.paste(wind(air,120),(4,484))
    ribbon = Image.open(COCOS/'assets/resources/vfx/production/melee-material-v3/steel-ribbon.png')
    waves.paste(wind(ribbon.convert('RGBA'),48),(4,612))
    waves.save(folder/'sabre-wave.png')
    (folder/'long-spear.png').write_bytes((HERE.parent/'javelin-action-v1/long-spear.png').read_bytes())
    foam(strip(3,256,88)).save(folder/'charge-dust.png')
    relight(Image.open(HERE/'fallen.png').convert('RGBA')).save(OUT/'fallen.png')


def install():
    atlas,layout = sheet()
    bake = runpy.run_path(str(ROOT/'source-art/encounters/enemy-relief/bake.py'))['bake']
    surface = bake(atlas)
    padded = Image.new('RGB',(surface.width+4,surface.height+4),(128,128,0))
    padded.paste(surface,(2,2))
    manifest = dict(revision='gareth-harbour-v1',image='beacon.png',frameWidth=360,frameHeight=344,
                    origin=layout['perFrameOrigins'][0],columns=COLS,directions=VIEWS,
                    steadyFrames=True,alphaThreshold=.04,camera=dict(worldUnitsPerPixel=.012,projectedFootprint=True),
                    fallen=dict(image='fallen.png',width=4.5415,duration=.96,impact=.72,roll=.67,tuck=.41),
                    relief=dict(image='surface-relief.png',regions=dict(beacon=[2,2,*surface.size]),sheen=.72),
                    **layout,actions=actions())
    pack = runpy.run_path(str(COCOS/'tools/pack-boss-atlases.py'))['pack']
    with tempfile.TemporaryDirectory(dir=ART_OUT) as scratch:
        folder = Path(scratch)
        atlas.save(folder/'beacon.png')
        lines = ['  '+json.dumps(k)+': '+json.dumps(v,separators=(',',':')) for k,v in manifest.items()]
        (folder/'manifest.json').write_text('{\n'+',\n'.join(lines)+'\n}\n')
        result = pack(folder,True,False,True)
        print(result)
        assert len(result['packedPages'])==3
        for name in ['manifest.json','packed-01.png','packed-02.png','packed-03.png']:
            (OUT/name).write_bytes((folder/name).read_bytes())
    padded.quantize(256,dither=Image.Dither.NONE).save(OUT/'surface-relief.png',optimize=True)
    effects()


if __name__=='__main__':
    install()

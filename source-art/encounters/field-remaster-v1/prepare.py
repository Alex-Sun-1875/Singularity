"""Install the approved sprite sheets without changing gameplay or action timing."""
import json
import runpy
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, find_objects, label, minimum_filter

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
ART=ROOT/'src/cocos/assets/resources'
bake=runpy.run_path(str(HERE.parent/'enemy-relief/bake.py'))['bake']
ACTORS=json.loads((HERE/'actors.json').read_text('utf8'))
FALLEN=json.loads((HERE/'fallen.json').read_text('utf8'))
BEASTS={'thorn-hound','marsh-spitter','bramble-boar','cave-spider','rock-scorpion'}
LOW=BEASTS|{'mine-crawler','u1-2','u2-1','ridgebreaker'}
DIRECTIONS=['down','right','up','left']
MULTI={'ridgebreaker':210,'roadblock-warlord':188,'cargo-reclaimer':212,'oath-sentinel':200}
RANGED=['raider-archer','r2-2','r4-2','riftwind-hunter']
FLIP=Image.Transpose.FLIP_LEFT_RIGHT


def cut(path,cols,rows):
    """Group by silhouette, not by fixed cell boundaries that could cut a tail or boot."""
    data=np.array(Image.open(path).convert('RGBA'))
    if path.name=='raider-shield-fall.png':
        # Remove the translucent neutral matte around this set of reactions.
        coverage=np.clip((data[:,:,3].astype(float)-168)/54,0,1)
        shade=np.clip((224-data[:,:,:3].min(axis=2).astype(float))/32,0,1)
        data[:,:,3]=(255*coverage*shade).astype(np.uint8)
    elif np.median(data[0,:,3])>90 and np.median(data[0,:,:3])>210:
        rgb=data[:,:,:3].astype(np.float32)
        low=rgb.min(axis=2)
        assert np.median(low[0])>215,path
        alpha=np.clip((215-low)/np.maximum(1,215-minimum_filter(low,5)),0,1)
        alpha[low>211]=0
        alpha[low<160]=1
        color=252+(rgb-252)/np.maximum(.01,alpha[:,:,None])
        data=np.dstack([np.clip(color,0,255),255*alpha]).astype(np.uint8)
    data=np.pad(data,((5,5),(5,5),(0,0)))
    ids,n=label(data[:,:,3]>116,structure=np.ones((3,3)))
    size=data.shape[0]*data.shape[1]/(rows*cols)
    poses=[]
    for idx,(y,x) in enumerate(find_objects(ids),1):
        if (y.stop-y.start)*(x.stop-x.start)<.08*size:continue
        box=(slice(y.start-4,y.stop+4),slice(x.start-4,x.stop+4))
        pixels=data[box].copy()
        pixels[~binary_dilation(ids[box]==idx,iterations=3)]=0
        a=pixels[:,:,3]
        pixels[a<24]=0
        poses.append(((y.start+y.stop)/2,(x.start+x.stop)/2,Image.fromarray(pixels)))
    assert len(poses)==rows*cols,(path.name,len(poses),'expected',rows*cols)
    poses.sort(key=lambda p:p[0])
    return [[s for _,_,s in sorted(poses[i:i+cols],key=lambda p:p[1])] for i in range(0,len(poses),cols)]


def rows_for(key):
    if key in MULTI:
        front,near,side,far,back=cut(HERE/(key+'.png'),4 if key=='cargo-reclaimer' else 6,5)
        rows=dict(down=front,downright=near,right=side,upright=far,up=back)
        for direction in ('downright','right','upright'):
            rows[direction.replace('right','left')]=[p.transpose(FLIP) for p in rows[direction]]
        return rows
    if key in BEASTS or key.startswith('raider'):
        front,side,back=cut(HERE/(key+'.png'),6,3)
        rows=dict(down=front,right=side,up=back,left=[p.transpose(FLIP) for p in side])
    else:
        rows=dict(zip(DIRECTIONS,cut(HERE/(key+'.png'),4,4)))
    if key in RANGED:
        # Foreshortened north/south poses keep the shot on the facing axis.
        pair=cut(HERE/'ranged.png',2,4)[RANGED.index(key)]
        for pose,direction in zip(pair,('down','up')):
            row=rows[direction]
            ratio=(row[0].height-8)/(pose.height-8)
            row[4 if len(row)==6 else 3]=pose.resize((round(pose.width*ratio),round(pose.height*ratio)),Image.Resampling.LANCZOS)
    return rows


def reactions(key):
    front,side,back=cut(HERE/(key+'-fall.png'),4,3)
    return dict(down=front,right=side,up=back,left=[p.transpose(FLIP) for p in side])


@lru_cache(None)
def rest_sheet(index):
    return cut(HERE/f'rests-{index}.png',2,4 if index else 5)


def resting_pose(key):
    if key.startswith('raider'):
        return reactions(key)['down'][-1]
    if key in ('r1-4','r3-2'):
        return cut(HERE/'rest-mage.png',1,2)[int(key=='r3-2')][0]
    page=next(i for i,group in enumerate(FALLEN) if key in group)
    row,col=divmod(FALLEN[page].index(key),2)
    return rest_sheet(page)[row][col]


def wildlife_fall(key,path,action):
    # Keep the existing two-frame playback and mirrored directional indices.
    first,last=rest_sheet(0)[FALLEN[0].index(key)]
    w,h=action['frameWidth'],action['frameHeight']
    sheet=Image.new('RGBA',(w*4,h))
    bounds=[]
    for i,pose in enumerate([first,last,first.transpose(FLIP),last.transpose(FLIP)]):
        image=pose.copy()
        image.thumbnail((w-12,h-20),Image.Resampling.LANCZOS)
        x=(w-image.width)//2
        y=action['perFrameOrigins'][i][1]-image.height+2
        sheet.paste(image,(i*w+x,y))
        bounds.append([x,y,x+image.width,y+image.height])
    action.update(alphaBounds=bounds,worldUnitsPerPixel=ACTORS[key]['unit'],
                  perFrameRects=[[i*w,0,w,h] for i in range(4)])
    sheet.save(path/action['image'],optimize=True)


def pivot(im,key,direction):
    # Centre the torso independently of gestures and extended tails.
    a=np.array(im.getchannel('A'))
    h,w=a.shape
    core=a[int(.30*h):int(.73*h)]
    weights=(core>110).sum(axis=0).astype(float)
    x=np.average(np.arange(w),weights=weights**2)
    if key in LOW:x=.5*x+.25*w
    y=h-4-(h-8)*(.066 if key in LOW and direction in ('down','up') else .012)
    return x,y


def layout(key,rows,m,sequence=None):
    # A single scale within each direction preserves crouch, windup and recoil.
    cols=m['columns']
    sprites=[]
    standing=MULTI.get(key,min(280,round(np.median([r[0].height-8 for r in rows.values()]))) if key not in LOW else 234)
    for direction in m['directions']:
        row=rows[direction]
        order=sequence or range(cols)
        assert len(order)==cols
        scale=standing/(max(row[0].size)-8 if key in LOW else row[0].height-8)
        for col in order:
            im=row[col]
            x,y=pivot(im,key,direction)
            if key in ('thorn-hound','bramble-boar') and col==4:y+=im.height*.07
            w,h=round(im.width*scale),round(im.height*scale)
            sprites.append((im.resize((w,h),Image.Resampling.LANCZOS),[round(x*scale,2),round(y*scale,2)]))
    rects=[];origins=[];bounds=[]
    # Shelf pack into one ASTC-compatible sheet, retaining frame indices.
    limit=min(2048,max(768,int(sum((s.width+6)*(s.height+6) for s,_ in sprites)**.5*1.12)))
    x=y=3
    extent=bottom=0
    for im,origin in sprites:
        if x+im.width+3>limit:x=3;y=bottom+6
        rects.append([x,y,*im.size]);origins.append(origin)
        bounds.append(list(im.getchannel('A').point(lambda x:255 if x>56 else 0).getbbox()))
        x+=im.width+6;extent=max(extent,x);bottom=max(bottom,y+im.height)
    atlas=Image.new('RGBA',((extent+3)//4*4,(bottom+6)//4*4))
    assert max(atlas.size)<=2048,(key,atlas.size)
    for (im,_),rect in zip(sprites,rects):atlas.paste(im,tuple(rect[:2]))
    unit=ACTORS[key]['height']/standing
    return atlas,dict(perFrameOrigins=origins,alphaBounds=bounds,perFrameRects=rects),unit


def install(key):
    spec=ACTORS[key]
    path=ART/spec['target']
    manifest=path/'manifest.json'
    m=json.loads(manifest.read_text('utf8'))
    rows=rows_for(key)
    raider=key.startswith('raider')
    if key=='roadblock-warlord':
        extra=reactions(key)
        for direction in m['directions']:
            # Use the closest front, side or rear reaction for the diagonal rows.
            poses=extra[direction if direction in extra else ('up' if direction.startswith('up') else 'down')]
            factor=(rows[direction][0].height-8)/(poses[0].height-8)
            for pose in poses:
                rows[direction].append(pose.resize((round(pose.width*factor),round(pose.height*factor)),Image.Resampling.LANCZOS))
    atlas,geo,unit=layout(key,rows,m,[0,1,0,2] if raider else None)
    sheets={m['image']:atlas}
    if raider:
        sheets['attack.png'],attack_geo,_=layout(key,rows,m,[0,3,4,5])
        sheets['hurt.png'],hurt_geo,hurt_unit=layout(key,reactions(key),m)
    if 'fallen' in m:
        fallen=resting_pose(key).copy()
        fallen.thumbnail((320,270),Image.Resampling.LANCZOS)
        fallen.save(path/m['fallen']['image'],optimize=True)
    m.update(geo)
    for k in ['runtimeAtlasResample','frameScaleFactors','limitations','sourceArtifacts']:m.pop(k,None)
    m['origin']=geo['perFrameOrigins'][0]
    m['sourceDesign']=(HERE/(key+'.png')).relative_to(ROOT).as_posix()
    m['revision']='field-remaster-v1-'+key
    m['camera']['worldUnitsPerPixel']=unit
    m['alphaThreshold']=.035
    for name,action in m['actions'].items():
        if action.get('image',m['image'])==m['image']:
            for k in ['perFrameOrigins','alphaBounds','worldUnitsPerPixel']:action.pop(k,None)
        elif action['image']=='death-poses.png':
            wildlife_fall(key,path,action)
        elif raider and action['image']=='attack.png':
            action.update(attack_geo,worldUnitsPerPixel=unit)
        elif raider and action['image']=='hurt.png':
            action.update(hurt_geo,worldUnitsPerPixel=hurt_unit)
    tiles={k:bake(v) for k,v in sheets.items()}
    surface=Image.new('RGB',(max(t.width for t in tiles.values())+4,sum(t.height+4 for t in tiles.values())),(128,128,0))
    m['relief']['regions']={}
    y=2
    for file,tile in tiles.items():
        surface.paste(tile,(2,y))
        m['relief']['regions'][Path(file).stem]=[2,y,*tile.size]
        y+=tile.height+4
        sheets[file].save(path/file,optimize=True)
    surface.quantize(256,dither=Image.Dither.NONE).save(path/m['relief']['image'],optimize=True)
    lines=['  '+json.dumps(k)+': '+json.dumps(v,separators=(',',':'),ensure_ascii=False) for k,v in m.items()]
    manifest.write_bytes(('{\n'+',\n'.join(lines)+'\n}\n').encode())
    print(key,atlas.size,len(geo['perFrameRects']),round(unit,5))


if __name__=='__main__':
    for key in sys.argv[1:] or ACTORS:install(key)

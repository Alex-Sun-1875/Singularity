"""Crop approved transparent plates, retain aspect, and install each next to its live art."""
from pathlib import Path
import json
import uuid
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

from reference import GROUPS, HERE, RES, directory, reference

# Durations, contact time (normalized), angle before impact, vertical compression.
HUMAN = (.60, .69, .98, .34)
HEAVY = (.80, .73, .92, .31)
MACHINE = (.76, .67, 1.12, .23)
BEAST = (.63, .62, .45, .38)
STILTS = (.72, .64, .78, .48)
PROFILES = {
    'grey-captain': HEAVY, 'bridge-warden': HEAVY, 'hrag': BEAST,
    'tide-gargoyle': (.90,.71,.55,.42), 'sunken-harbor-knight': (.96,.72,.67,.41),
    'black-crown-adrian': (.77,.73,1.04,.32), 'cargo-reclaimer': MACHINE,
    'chainwell-warden': MACHINE, 'boss/ridgebreaker': (.89,.67,.42,.39),
    'furnace-colossus': (.94,.73,1.06,.24), 'oath-sentinel': HEAVY,
    'ash-tide-commander': HEAVY, 'salvage-king': HEAVY, 'deepgate-keeper': MACHINE,
    'runic-custodian': STILTS, 'ironthorn-jailer': HEAVY, 'roadblock-warlord': HEAVY,
    'captain': HEAVY, 'mine-crawler': BEAST, 'r3-3': MACHINE,
    'u1-1': MACHINE, 'u1-2': BEAST, 'u1-4': MACHINE, 'u2-1': BEAST,
    'u2-2': MACHINE, 'u2-3': (.67,.64,.72,.32), 'u2-4': MACHINE,
    'flat/ridgebreaker': BEAST, 'elite-06': MACHINE,
}
# Long equipment, quadruped backs and a horse and rider extend beyond standing height.
LENGTH = {'tide-gargoyle':1.43,'hrag':1.22,'sunken-harbor-knight':1.49,
          'flat/ridgebreaker':1.30,'boss/ridgebreaker':1.30,'r4-4':1.30,
          'r2-4':1.27,'riftwind-hunter':1.15,'oath-sentinel':1.22,
          'u1-2':1.28,'u2-1':1.24,'mine-crawler':1.19,'u2-3':1.0}
META = RES/'flat2d/characters/thorn-hound/death-poses.png.meta'
template = META.read_text(encoding='utf8')
GUID = json.loads(template)['uuid']

def cut(plate, index):
    col,row=index%2,index//2
    rect=(round(plate.width*col/2),round(plate.height*row/3),
          round(plate.width*(col+1)/2),round(plate.height*(row+1)/3))
    cell=plate.crop(rect)
    bounds=cell.getchannel('A').point(lambda x: 255 if x>=30 else 0).getbbox()
    if not bounds:
        raise ValueError(f'Empty sprite at {index}')
    cell=cell.crop(bounds)
    cell.thumbnail((288,244),Image.Resampling.LANCZOS)
    rgba=np.array(cell)
    rgba[rgba[:,:,3]<7]=0
    # Narrow occlusion beneath the actual points of support, including detached
    # axes and bow tips. The larger soft body shadow follows terrain in Cocos.
    cutout=Image.new('RGBA',(cell.width+8,cell.height+10))
    cutout.paste(Image.fromarray(rgba),(4,2))
    alpha=np.asarray(cutout.getchannel('A'),dtype=float)/255
    edge=np.maximum(0,alpha[:-1]-alpha[1:])
    weight=np.clip((np.arange(edge.shape[0])[:,None]/cell.height-.33)/.36,0,1)
    support=np.zeros_like(alpha)
    for delta,opacity in [(1,.85),(2,.65),(3,.35)]:
        support[delta:]=np.maximum(support[delta:],(edge*weight)[:alpha.shape[0]-delta]*opacity)
    shadow=Image.new('RGBA',cutout.size,(40,32,24,0))
    shadow.putalpha(Image.fromarray(np.uint8(support*255)).filter(ImageFilter.GaussianBlur(1.25)))
    return Image.alpha_composite(shadow,cutout)

def write_style(folder,style):
    path=folder/'manifest.json'
    raw=path.read_bytes()
    newline='\r\n' if b'\r\n' in raw else '\n'
    contents=raw.decode('utf8').replace('\r\n','\n')
    lines = [line for line in contents.splitlines(keepends=True) if not line.startswith('  "fallen":')]
    lines.insert(1,'  "fallen": '+json.dumps(style,ensure_ascii=False,separators=(',',': '))+',\n')
    path.write_bytes(''.join(lines).replace('\n',newline).encode('utf8'))

if __name__ == '__main__':
    proof=Image.new('RGB',(900,8*92),(105,109,102))
    draw=ImageDraw.Draw(proof)
    for n,keys in enumerate(GROUPS,1):
        plate=Image.open(HERE/f'paint-{n}.png').convert('RGBA')
        for i,key in enumerate(keys):
            folder=directory(key)
            sprite=cut(plate,i)
            target=folder/'fallen.png'
            sprite.save(target,optimize=True)
            guid=str(uuid.uuid5(uuid.NAMESPACE_URL,'sword-and-fire/'+target.relative_to(RES).as_posix()))
            (folder/'fallen.png.meta').write_text(template.replace(GUID,guid).replace('death-poses','fallen'),encoding='utf8')
            upright,unit=reference(key)
            width=round(max(upright.size)*unit*LENGTH.get(key,1.08),4)
            duration,impact,roll,tuck=PROFILES.get(key,HUMAN)
            write_style(folder,dict(image=target.name,width=width,duration=duration,impact=impact,roll=roll,tuck=tuck))
            sprite.thumbnail((140,65),Image.Resampling.LANCZOS)
            x,y=150*i,(n-1)*92
            proof.paste(sprite,(x+(150-sprite.width)//2,y+65-sprite.height),sprite)
            draw.text((x+5,y+69),key,fill=(251,248,231))
    proof.save(ART_OUT/'contact.jpg',quality=91)

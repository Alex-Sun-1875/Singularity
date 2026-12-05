"""Prepare the equipment UI atlas. Run from the repository root with Pillow and Node/tsx installed."""
import json, math, subprocess, uuid
from pathlib import Path
from PIL import Image, ImageFilter
here=Path(__file__).resolve().parent
root=Path('src/cocos/assets/resources')
dest=root/'equipment/v3'
data=json.loads((dest/'manifest.json').read_text(encoding='utf-8-sig'))
campaign=json.loads((root/'equipment/campaign-v1/index.json').read_text(encoding='utf-8-sig'))['icons']
cmd="import {EQUIPMENT} from './assets/scripts/equipment/data/Equipment';process.stdout.write(JSON.stringify(Object.values(EQUIPMENT).filter(i=>i.quality==='神器'||(i.quality==='传奇'&&i.slot==='weapon'))))"
items=json.loads(subprocess.check_output(['node','node_modules/tsx/dist/cli.mjs','-e',cmd],cwd='src/cocos',encoding='utf8'))
def cell(im,n,cols,rows):
 x,y=n%cols,n//cols;w,h=im.size
 return trimmed(im.crop((round(x*w/cols),round(y*h/rows),round((x+1)*w/cols),round((y+1)*h/rows))))
def texture_meta(path,template):
 meta=Path(str(path)+'.meta')
 if meta.exists():return
 text=template.read_text(encoding='utf-8-sig');u=json.loads(text)['uuid']
 text=text.replace(u,str(uuid.uuid5(uuid.NAMESPACE_URL,'sword-and-fire/'+path.name))).replace('homeward-ring-v4',path.stem)
 meta.write_text(text,encoding='utf-8')
new=['W01','A06','A09','W07','A13','J03']
src=Image.open(here/'generated-sheet.png').convert('RGBA')
def rect(im,r):
 x,y,w,h=r;return im.crop((x,y,x+w,y+h))
def opened(resource):return Image.open(root/(resource+'.png')).convert('RGBA')
def trimmed(im):
 box=im.getchannel('A').point(lambda a:255 if a>14 else 0).getbbox();assert box
 return im.crop(box)
tiles={}
for n,id in enumerate(new):
 w,h=src.size;x=n%3;y=n//3
 tiles[id]=trimmed(src.crop((x*w//3,y*h//2,(x+1)*w//3,(y+1)*h//2)))
court=['DG_A01','DG_A03','DG_A04','DG_A05']
court_sheet=Image.open(here/'artifact-refinement.png').convert('RGBA')
named_sheet=Image.open(here.parent/'veiled-armaments'/'icon-sheet.png').convert('RGBA')
named=['L01','DG_A03','DG_A04','DG_A05']
for i in items:
 id,slot,q=i['id'],i['slot'],i['quality'];vk=id if id in ['DG_L01','SQ_HIGHLAND_PATROL_RING',*court] else i.get('artSource',id)
 key='/'.join([q,slot,vk])
 if key in tiles:continue
 if id in named:im=cell(named_sheet,named.index(id),2,2)
 elif id in court:im=cell(court_sheet,court.index(id),2,2)
 elif id=='DG_L01':im=opened('ui/quiet-bronze/last-watch-sword-v2')
 elif id=='SQ_HIGHLAND_PATROL_RING':im=opened('equipment/v3/homeward-ring-v4')
 else:
  art=next((a for a in data['items'].values() if vk in a.get('existingIds',[])),None)
  if vk=='W05' and not art:art=data['items']['ART_SWORD_4']  # Chapter greatswords use the authored fourth-grade blade.
  if art:im=rect(opened(data['images'][art['image']]['resource']),art.get('slotRects',{}).get(slot,art['rect']))
  else:
   entry=campaign[vk];pose=entry.get('slotIcon') if slot=='weapon' else None
   im=rect(opened(entry['resource']),(pose or entry)['rect']);im=im.rotate(pose['tilt'],Image.Resampling.BICUBIC,expand=True) if pose else im
 im=trimmed(im)
 if slot=='weapon' and im.height>im.width*1.6:im=trimmed(im.rotate(-42,Image.Resampling.BICUBIC,expand=True))
 tiles[key]=im
keys=new+sorted(set(tiles)-set(new));side=256;cols=4;rows=math.ceil(len(keys)/cols)
out=Image.new('RGBA',(cols*side,rows*side))
for n,k in enumerate(keys):
 im=tiles[k];edge=231 if k in new else 237;scale=edge/max(im.size)
 im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.LANCZOS)
 # Sharpen existing surface reflections only; neither extend nor blur the silhouette.
 alpha=im.getchannel('A');im=im.convert('RGB').filter(ImageFilter.UnsharpMask(1.1,72,4)).convert('RGBA');im.putalpha(alpha)
 tile=Image.new('RGBA',(side,side));tile.alpha_composite(im,((side-im.width)//2,(side-im.height)//2))
 out.alpha_composite(tile,(n%cols*side,n//cols*side))
out.save(dest/'field-kit-icons.png',optimize=True)
# Loose gems keep level colors independently of the effect stat.
gem_sheet=Image.open(here.parent/'veiled-armaments'/'gem-masters.png').convert('RGBA')
gemdest=root/'equipment/gem-jewels-v1';gemdest.mkdir(exist_ok=True)
foldermeta=Path(str(gemdest)+'.meta')
if not foldermeta.exists():
 text=(root/'equipment/gem-orbs-v5.meta').read_text(encoding='utf-8-sig')
 foldermeta.write_text(text.replace(json.loads(text)['uuid'],str(uuid.uuid4())),encoding='utf-8')
for n in range(1,6):
 # Strip residual near-transparent pixels from the matte, preserve antialiased bezel edges.
 w,h=gem_sheet.size;x=(n-1)%3;y=(n-1)//3
 im=gem_sheet.crop((x*w//3,y*h//2,(x+1)*w//3,(y+1)*h//2))
 im.putalpha(im.getchannel('A').point(lambda a:0 if a<18 else a))
 im=trimmed(im);im.thumbnail((226,226),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(256,256));canvas.alpha_composite(im,((256-im.width)//2,(256-im.height)//2))
 path=gemdest/f'tier-{n}.png';canvas.save(path,optimize=True);texture_meta(path,dest/'homeward-ring-v4.png.meta')
mapping={k:n for n,k in enumerate(keys)}
idx=Path('src/cocos/assets/scripts/equipment/data/EquipmentDisplayIcons.ts')
idx.write_text("// Generated by source-art/equipment/field-kit-icons/build.py. Inventory artwork; selected named drops also use these cells.\nexport const EQUIPMENT_DISPLAY_GRID={cell:256,columns:4};\nexport const EQUIPMENT_DISPLAY_CELLS:Readonly<Record<string,number>>="+json.dumps(mapping,ensure_ascii=False,indent=1)+";\n",encoding='utf-8')
meta=Path(str(idx)+'.meta')
if not meta.exists():
 template=idx.with_name('EquipmentCatalog.ts.meta').read_text(encoding='utf-8-sig');meta.write_text(template.replace(json.loads(template)['uuid'],str(uuid.uuid4())),encoding='utf-8')
print(f'{len(keys)} visual variants, {len(items)} qualifying items. Atlas {out.size}.')

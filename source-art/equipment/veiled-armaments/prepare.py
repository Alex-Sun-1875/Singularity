"""Prepare the four selected paintings for the existing native prop and inventory pipelines."""
from pathlib import Path
import json
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw
from matplotlib.path import Path as PolyPath
import contourpy
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
TMP=art_work.directory('veiled-armaments')
DEST=ROOT/'src/cocos/assets/resources/actors/props-native/textures'
SOURCES={'L01':'original-grip-study/sword.png','DG_A03':'starseeker-feather-shoulders/starseeker.png','DG_A04':'court-staff-infill/ember.png','DG_A05':'court-staff-infill/thunder.png'}
# Artist's outer metal edges in the half-scale reference. The external decorative
# VFX must not turn into solid surfaces. The pixel alpha still cuts internal voids.
STAFF_OUTLINES={
 'DG_A04':[(68,126),(112,85),(144,104),(155,102),(158,106),(277,106),(279,100),(290,99),(293,105),(636,105),(640,99),(686,98),(689,107),(716,106),(747,91),(770,84),(789,83),(815,89),(830,100),(858,100),(884,95),(896,87),(902,78),(916,82),(928,85),(943,79),(951,69),(953,58),(946,54),(930,57),(941,46),(962,37),(986,34),(1007,37),(1028,45),(1049,59),(1060,75),(1045,69),(1033,68),(1046,78),(1067,85),(1084,88),(1086,78),(1095,82),(1102,93),(1110,91),(1114,78),(1120,85),(1119,105),(1109,119),(1091,129),(1068,139),(1049,151),(1038,169),(1020,181),(994,188),(966,185),(942,178),(959,175),(966,169),(960,162),(949,158),(931,158),(914,161),(903,146),(889,139),(863,138),(838,151),(818,160),(791,157),(761,145),(725,140),(688,140),(685,152),(640,152),(636,147),(289,147),(286,153),(278,152),(275,147),(157,147),(153,151),(144,150),(113,165)],
 'DG_A05':[(70,343),(114,303),(151,331),(154,321),(165,320),(167,324),(276,324),(278,319),(290,319),(292,323),(625,323),(631,316),(640,312),(650,318),(665,318),(676,312),(682,319),(693,324),(731,325),(768,318),(802,307),(833,307),(857,318),(876,317),(897,310),(910,299),(917,282),(930,286),(950,299),(952,291),(941,279),(976,278),(1009,278),(1021,288),(1011,289),(1091,333),(1051,337),(1029,352),(1058,357),(1027,367),(1004,379),(985,395),(976,384),(946,380),(929,390),(916,370),(892,356),(869,349),(846,359),(823,368),(803,371),(778,368),(746,355),(706,350),(688,355),(680,366),(675,372),(660,369),(645,367),(638,374),(628,371),(626,361),(294,362),(288,368),(278,368),(275,363),(169,363),(164,369),(154,368),(151,358),(115,384)]}

# The four visible seats, clockwise from the upper tip on each source painting.
# Coordinates use the same half-size artist's view as STAFF_OUTLINES.
STAFF_DETAILS={
 'DG_A04':dict(off=74,headSeam=641,tailSeam=150,headStone=[(985,103),(1027,122),(985,140),(942,122)],tailStone=[(112,109),(133,126),(112,145),(91,126)]),
 'DG_A05':dict(off=-146,headSeam=630,tailSeam=154,headStone=[(940,321),(962,334),(943,355),(919,338)],tailStone=[(115,327),(132,343),(115,360),(98,343)])}

def largest(m):
 lab,n=nd.label(m); return lab==(1+np.bincount(lab.ravel())[1:].argmax())

def bow(im):
 rgb=np.asarray(im.convert('RGB'),dtype=np.int16);r,g,b=rgb.transpose(2,0,1)
 # Gold edges and silver vanes under neutral light; exclude the cyan wind and
 # restore the enclosed blue enamel. The string has its own native morph mesh.
 seed=(r>49)&((r>=g-1)|((r>=g*.90)&(b>=g*.987)&(r>66)))
 seed[:,554:]=np.where((np.indices(seed[:,554:].shape)[0]>145)&(np.indices(seed[:,554:].shape)[0]<1950),False,seed[:,554:])
 solid=nd.binary_fill_holes(largest(nd.binary_closing(seed,iterations=2)))
 solid=nd.binary_opening(solid,iterations=1)
 # The dark leather between cross-straps belongs to the grip even where it
 # matches the charcoal background. The outer shoulders and large gem stay intact.
 solid[844:1220,192:245]=True
 for y in range(145,1950):
  ix=np.flatnonzero(solid[y])
  if len(ix):solid[y,ix[0]:ix[-1]+1]=True
 art=im.convert('RGBA');art.putalpha(Image.fromarray(np.uint8(solid)*255))
 icon=art.copy()
 # Keep the single painted string for the inventory icon.
 pix=np.array(icon);pix[122:1979,564:572,3]=np.maximum(pix[122:1979,564:572,3],np.uint8(np.clip((r[122:1979,564:572]-35)*1.6,0,255)))
 # Recover the translucent mint wind for UI only. Its pale green separates
 # it from the dark backdrop, gold body and silver string in the original.
 wind=(~solid)&(g>r+2)&(g>b-5)&(g>26)
 alpha=np.clip((g.astype(float)-19)/225,0,1)
 for i,bg in enumerate((18,18,25)):
  pix[:,:,i][wind]=np.clip((rgb[:,:,i][wind]-bg)/np.maximum(alpha[wind],.015)+bg,0,255).astype('uint8')
 pix[:,:,3][wind]=np.maximum(pix[:,:,3][wind],(255*alpha[wind]).astype('uint8'))
 return art,Image.fromarray(pix)
def staff(im,id):
 clip=Image.new('L',im.size); off=74 if id=='DG_A04' else -146
 ImageDraw.Draw(clip).polygon([(x*2,(y+off)*2) for x,y in STAFF_OUTLINES[id]],fill=255)
 out=im.copy();a=np.minimum(np.asarray(im.getchannel('A')),np.asarray(clip));out.putalpha(Image.fromarray(a));return out

def staff_flow(im,body,box,gx,gy,w,h,name):
 # Separate the exterior painted strands from the solid colour texture. Register
 # the transparent quad to the very same +Y origin and scale as the native mesh.
 src=im.transpose(Image.Transpose.ROTATE_90)
 solid=np.asarray(body.transpose(Image.Transpose.ROTATE_90).getchannel('A'))>64
 ext=~nd.binary_dilation(solid,iterations=3)
 rgba=np.array(src);rgba[:,:,3]=np.where(ext,rgba[:,:,3],0)
 ppm=(box[3]-box[1])/1.68
 ox=box[0]+gx*(box[2]-box[0])/w;oy=box[1]+gy*(box[3]-box[1])/h
 warp=(.60*ppm/256,0,ox-.30*ppm,0,1.848*ppm/1024,oy-1.5204*ppm)
 Image.fromarray(rgba).transform((256,1024),Image.Transform.AFFINE,warp,Image.Resampling.BICUBIC).save(DEST/(name+'-wrap.png'),optimize=True)
def rings(mask):
 contours=contourpy.contour_generator(z=np.pad(mask.astype(float),1)).lines(.5);out=[]
 for r in contours:
  if len(r)<8 or abs(np.sum(r[:-1,0]*r[1:,1]-r[1:,0]*r[:-1,1]))<28:continue
  p=PolyPath(r-1);p.simplify_threshold=.85;v=p.cleaned(simplify=True).vertices[:-1]
  if len(v)>3:out.append(v.tolist())
 return out
def prepared():
 TMP.mkdir(exist_ok=True,parents=True);rows=[];sheet=Image.new('RGBA',(1024,1024))
 for i,(id,rel) in enumerate(SOURCES.items()):
  im=Image.open(HERE.parent/rel).convert('RGBA');kind={'L01':'sword','DG_A03':'bow'}.get(id,'staff')
  if kind=='bow':art,icon=bow(im)
  else:
   body=staff(im,id) if kind=='staff' else im
   art=body.transpose(Image.Transpose.ROTATE_90);icon=im.transpose(Image.Transpose.ROTATE_90) if kind=='staff' else art
  icon=icon.rotate(-42,Image.Resampling.BICUBIC,expand=True);icon=icon.crop(icon.getbbox());icon.thumbnail((484,484),Image.Resampling.LANCZOS)
  sheet.alpha_composite(icon,((i%2)*512+(512-icon.width)//2,(i//2)*512+(512-icon.height)//2))
  box=art.getchannel('A').point(lambda a:255*(a>95)).getbbox();art=art.crop(box)
  # All transforms are uniform in model space. Re-sample only for contour triangulation.
  art.thumbnail((1280,1024),Image.Resampling.LANCZOS);w,h=art.size;a=np.asarray(art)
  mask=largest(nd.binary_closing(a[:,:,3]>124,iterations=1));length={'bow':1.35,'sword':1.25,'staff':1.68}[kind]
  gy=h*{'bow':.49,'sword':.836,'staff':.855}[kind];gx=float(np.median(np.where(mask[int(gy)])[0]))
  nearest=nd.distance_transform_edt(~mask,return_distances=False,return_indices=True);tex=Image.fromarray(a[:,:,:3][tuple(nearest)])
  name='veil-'+id.lower().replace('_','-');tex.resize((256,1024),Image.Resampling.LANCZOS).save(DEST/(name+'-albedo.png'),optimize=True)
  ycut=round(h*.424);head=mask.copy();head[ycut+2:,:]=False
  row=dict(id=id,source='source-art/equipment/'+rel,name=name,kind=kind,modelKind=kind,width=w,height=h,length=length,xScale=length/h,metresPerPixel=length/h,grip=[gx,gy],mirrorX=kind=='bow',guardY=round(h*.713),contours=rings(head if kind=='staff' else mask),profile=[])
  if kind=='staff':
   staff_flow(im,body,box,gx,gy,w,h,name)
   detail=STAFF_DETAILS[id]
   def artpt(x,y):return [((y+detail['off'])*2-box[0])*w/(box[2]-box[0]),(im.width-1-x*2-box[1])*h/(box[3]-box[1])]
   top=round(artpt(detail['headSeam'],0)[1]);bottom=round(artpt(detail['tailSeam'],0)[1])
   crown=mask.copy();crown[top+1:]=False
   pommel=mask.copy();pommel[:bottom]=False
   row['contours']=rings(crown);row['pommelContours']=rings(pommel)
   row['gemFaces']={k:[artpt(x,y) for x,y in detail[k]] for k in ('headStone','tailStone')}
   # Preserve the thin collars and the carved diamond pommel as drawn.
   # A turned shaft is appropriate only between the two metal fittings.
   for y in range(top,bottom+1):
    xs=np.flatnonzero(mask[y]);
    if len(xs):row['profile'].append([int(y),int(xs[0]),int(xs[-1])])
   # Retain silhouette changes over one pixel, including single-row steps at collars.
   full=np.array(row['profile']);keep={0,len(full)-1};stack=[(0,len(full)-1)]
   while stack:
    a0,b0=stack.pop()
    if b0<=a0+1:continue
    seg=full[a0+1:b0];t=(seg[:,0]-full[a0,0])/(full[b0,0]-full[a0,0])
    err=np.abs(seg[:,1:]-(full[a0,1:]+t[:,None]*(full[b0,1:]-full[a0,1:]))).max(axis=1)
    if err.max()>.88 or b0-a0>14:
     j=a0+1+int(err.argmax()) if err.max()>.88 else (a0+b0)//2
     keep.add(j);stack.extend([(a0,j),(j,b0)])
   row['profile']=full[sorted(keep)].tolist()
  rows.append(row)
 sheet.save(HERE/'icon-sheet.png',optimize=True)
 (TMP/'profiles.json').write_text(json.dumps(rows,separators=(',',':')),encoding='utf-8')
if __name__=='__main__':prepared()

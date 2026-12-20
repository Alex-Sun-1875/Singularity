"""Bake the opening screen costume and facial features into actor-space UVs.
Offline only. Keep existing image dimensions, material slots and UV sets."""
from pathlib import Path
import json,struct
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

HERE=Path(__file__).resolve().parent
TEMP=HERE.parents[3]/'Singularity-asset-archive/work/hero-refinement'
TEMP.mkdir(parents=True,exist_ok=True)
root=HERE.parents[2]/'src/cocos/assets/resources/actors'
out=root/'appearance-v3/textures'
art=np.array(Image.open(HERE.parents[1]/'ui/character-panels-bg3-v2/sources/hero-cutout-generated.png').convert('RGB'),float)
assert art.shape[:2]==(1996,788)
def read(file):
 global glb,arr
 raw=file.read_bytes(); n=struct.unpack_from('<I',raw,12)[0]; glb=json.loads(raw[20:20+n]); arr=[]
 for a in glb['accessors']:
  view=glb['bufferViews'][a['bufferView']]
  dt={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
  arr.append(np.frombuffer(raw,dt,offset=28+n+view['byteOffset'],count=view['byteLength']//np.dtype(dt).itemsize).reshape(a['count'],-1))

def attr(i,part=0):
 p=glb['meshes'][i]['primitives'][part]
 return [arr[p['attributes'][a]] for a in ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0']]+[arr[p['indices']].reshape(-1,3)]

read(HERE.parent/'hero-refinement-v1/original.glb')

def sample(pic,x,y):
    return np.stack([map_coordinates(c,[y,x],order=1,mode='nearest') for c in pic.transpose(2,0,1)],2)
def save(a,path):
    Image.fromarray(np.uint8(np.clip(a,0,255))).save(path,optimize=True)

# The swatches come from the high-resolution approved full figure. Flatten
# lighting gradients, keep natural folds & grain, then recover relief for PBR.
y,x=np.indices((256,256))/255.
def patch(a,b,c,d):
    return sample(art,a+(c-a)*x,b+(d-b)*y)
def diamond():
    # Keep the actual tooled flowers, replacing only the baked highlight.
    u=362+128*x-18*(1-y)
    v=810+y*(119-37*x)
    return sample(art,u,v)
def collar():
    return sample(art,406+77*x,305-36*x+42*y)
# swatch, target colour, gain, roughness, metalness, relief
samples=[
 (patch(400,369,501,486),(82,29,37),.90,180,0,.15),
 (diamond(),(87,50,34),.69,164,12,.32),
 (patch(648,681,694,702),(76,41,28),1.3,158,0,.20),
 (patch(609,416,661,442),(82,74,71),.77,125,138,.08),
 (patch(190,1425,226,1476),(98,58,35),.94,149,6,.19),
 (patch(637,410,666,440),(169,125,80),.87,127,156,.085),
 (patch(632,415,667,444),(110,80,53),.85,136,133,.10),
 (patch(597,533,637,596),(46,37,39),.88,211,0,.18),
 (patch(219,1022,310,1330),(45,37,37),1.15,217,0,.18),
 (collar(),(78,28,31),.94,160,0,.19),
 (patch(358,313,371,345),(192,157,118),.6,200,0,.10),
 (patch(225,1230,299,1280),(38,21,20),.83,188,0,.12),
 (patch(328,135,365,145),(60,45,40),.75,204,0,.07),
 (patch(592,961,614,999),(146,100,81),.5,201,0,.06),
 (patch(289,389,318,410),(65,22,31),.9,190,0,.12),
 (patch(198,1583,224,1631),(82,49,35),1.15,163,0,.19),
]
albedo=np.zeros((1024,1024,3))
orm=np.zeros_like(albedo)
normal=np.zeros_like(albedo)
rng=np.random.default_rng(214)
for i,(pic,base,gain,rough,metal,relief) in enumerate(samples):
    # Chestnut harness, blackened steel and brushed, worn brass. Keep leather
    # separate from the crimson wool even when the silhouette is small.
    base=[(63,22,29),(63,37,24),(47,26,19),(48,45,45),(68,39,25),
          (124,85,47),(86,60,36),(32,27,30),(33,27,27),(58,21,27),
          (135,113,88),(26,17,14),(42,30,25),(118,79,62),(45,13,19),(58,34,24)][i]
    if i in (5,6):rough=159;metal=142
    if i==3: rough=150;metal=165
    g=pic.mean(2)
    broad=gaussian_filter(g,20)
    grain=rng.normal(0,1.9,g.shape)
    signal=(g-broad)*gain+.52*(broad-broad.mean())+grain
    if i==1:
        # Diamond quilting at the scale of the reference leather panels.
        d=np.minimum(abs(np.sin((x*3+y*2.2)*np.pi)),abs(np.sin((x*3-y*2.2)*np.pi)))
        signal+=7-19*np.exp(-d**2/.035)-9*np.exp(-d**2/.0035)
    if i in [2,4,15]:
        grain2=gaussian_filter(rng.standard_normal(g.shape),1)
        signal+=grain2*10
    if i==9:
        signal=(g-np.median(g))*1.0
    signal=np.clip(signal,-42,100 if i in [1,9] else 45)
    if i==0:
        # Actor-aligned brocade with a piped placket and soft compression folds.
        a=abs(x-.5)
        placket=abs(a-.022)
        signal=signal*.65+6*np.sin(25*x+3*np.sin(8*y))*np.exp(-((y-.71)/.18)**2)
        signal+=5*np.cos(117*(y-.41+.16*a+.1*np.sin(12*x))) * np.exp(-((y-.41)/.14)**2)
        signal+=9*np.exp(-(placket/.006)**2)-17*np.exp(-((placket-.012)/.007)**2)
        signal-=19*np.exp(-(a/.007)**2)
        signal-=17*np.exp(-((y-.08)/.091)**2)
        signal+=(np.sin(220*x+6*np.sin(58*y))*np.sin(180*y-25*x))*2
        signal+=5*np.sin(76*x+3*np.sin(55*y))*np.sin(49*y+1.2*np.sin(77*x))
    if i in (1,9):
        # Inked acanthus leaves and thread borders at two different scales.
        u=(x-.065)/.87
        a=2*np.pi*(u*4.5)
        b=(y-.5)*2
        if i==1:
            a=2*np.pi*((x+y*.3)*5)
            b=np.sin(y*4*np.pi)*1.42
        vein=b-.36*np.sin(a)
        leaf=(np.sin(a+vein*1.4)**2/.48+(abs(vein)-.25)**2/.09)
        thread=np.exp(-((abs(b)-.79)/.036)**2)
        stem=np.exp(-(vein/.043)**2)
        petal=np.exp(-leaf**2)
        line=np.clip(stem+thread+.95*petal,0,1)
        if i==9:
            # Paired leaflets on the raised collar vine.
            vine=.20*np.cos(2*a)
            vineDist=b-vine
            line=np.maximum(.62*thread,.5*np.exp(-(vineDist/.035)**2))
            for sign in (-1,1):
                d=sign*vineDist
                phase=np.mod(7.4*u+.5*(sign+1)*.49-.32*d,1)-.5
                leaf=np.maximum(0,1-(phase/.19)**2-((d-.28)/.27)**2)
                line=np.maximum(line,np.sqrt(leaf)*(.56+.44*np.sin(phase*12+1)**2))
        signal=signal*(.50 if i==1 else .14)+line*(12 if i==1 else 58)
    if i in (2,4,7,8,15):signal*=.72
    if i==3:
        signal=1.36*signal+7*np.sin(x*17)*np.cos(y*8)
        signal+=gaussian_filter(rng.normal(0,13,x.shape),.7)
    if i in (1,2,4,15):
        signal+=np.clip(gaussian_filter(rng.normal(0,10,x.shape),.55),-11,11)
    if i in (5,6):signal*=.7
    rgb=base+signal[:,:,None]*np.array([1.12,.94,.8])
    if i==9:
        rgb+=np.clip((signal-10)/46,0,1)[:,:,None]*[14,5,-9]
    if i in (4,15):
        # Hand-stitched belt edge.
        stitch=np.minimum(abs(x-.09),abs(x-.91))
        rgb+=((stitch<.009)*(np.sin(y*94)>-.1))[:,:,None]*[46,36,29]
        rgb-=(stitch<.021)[:,:,None]*[17,13,11]
    dy,dx=np.gradient(gaussian_filter(signal,1.3))
    norm=np.stack((-dx*relief,dy*relief,np.full_like(dx,5)),2)
    norm=norm/np.linalg.norm(norm,axis=2)[:,:,None]
    tile=np.s_[i//4*256:i//4*256+256,i%4*256:i%4*256+256]
    albedo[tile]=rgb
    normal[tile]=(1+norm)*127.5
    orm[tile]=np.stack([np.clip(247+signal*.32,196,255),rough-.45*signal,np.full_like(g,metal)],2)
save(albedo,out/'cloth-burgundy.png')
for a,name in [(orm,'orm'),(normal,'normal')]:
    Image.fromarray(np.uint8(np.clip(a,0,255))).resize((512,512),Image.Resampling.LANCZOS).save(out/('brocade-'+name+'.png'),optimize=True)

# Keep original seams. Find contiguous UV islands using the indexed topology.
metalmap=np.array(Image.open(root/'native-shared/textures/0f2a3d621ce0b76a-T_Ranger_ORM.png'))[:,:,2]
def islands(uv,t):
    unique,remap=np.unique(uv.round(5),axis=0,return_inverse=True)
    remap=remap.ravel()
    a=remap[t].flatten()
    b=remap[t[:,[1,2,0]]].flatten()
    num,cls=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(unique),len(unique))),directed=False)
    return sorted([np.where(cls[remap]==j)[0] for j in range(num)],key=len,reverse=True)

remaps={}
for i in (0,1,2,3,4,5,7,10,11):
    v,n,uv,J,W,t=attr(i)
    result=np.zeros_like(uv)
    for k,d in enumerate(islands(uv,t)):
        q=uv[d]
        center=q.mean(0)
        coord=(q-center)/np.maximum(np.ptp(q,0),.0001)
        coord=coord-(coord.min(0)+coord.max(0))*.5+.5
        cx,cy=(center*1024).round().astype(int)
        shape=np.ptp(v[d],0)
        xc,h,yc=v[d].mean(0)
        metal=np.median(metalmap[tuple(np.clip((q*512).astype(int),0,511).T[::-1])])>85
        tile=5 if metal else 2
        if i==0:
            tile=13 if k in [1,2] else 7
        elif i==1:
            if k==0:tile=15
            elif 6<=k<=13:tile=4 if k in (6,7,8) else 2
            elif k==5:tile=3
            elif h>1.50 and abs(yc+.067)<.024 and shape[0]>1.44:tile=3
            elif k in (1,2,3,4):tile=6
        elif i==2:
            if k in (0,1,2):
                tile=0
                coord[:,0]=.5+v[d,0]/.50
                coord[:,1]=(1.602-v[d,1])/.517
            elif k in (3,4,5,6,15):tile=1
            elif k in (8,9,16,17,24,40,44,47):tile=14
            elif k in (7,10,14,26,27,32,33):tile=14
            elif k in (11,12,13,30,52):tile=2
            elif k in (19,20,22,23,34,35,36,37,43,45,46,48):tile=4
            elif h>1.43 and abs(xc)<.07:tile=6 if metal else 4
            elif h>1.4:tile=14
            if k in (3,5,6):
                # Rectify turned pattern pieces in the UV layout.
                x,z,y=v[d].T
                coord[:,0]=(abs(x)-.005)/.18 if k!=3 else x/.38+.5
                coord[:,1]=(1.113-z)/.183
        elif i in (3,4):
            if k==0:tile=4
            elif k in (1,2,3):tile=2
            elif k in (4,5,6,7):tile=6
            elif not metal:tile=4
        elif i==5:tile=12 if h>1.745 else 11
        elif i==7:
            if k==0:tile=15
            elif k in (1,2,3,10,11):tile=15 if h<.36 else 4
            elif k in (4,5,6,7,8,9):tile=6
            elif h>.42 and not metal:tile=4
            elif h<.035:tile=11
            elif not metal:tile=2
        elif i==10:tile=8
        elif i==11:tile=3 if k in [0,1,4,7,9,10,12,13] else 6
        result[d]=([tile%4,tile//4]+(.058+.884*np.clip(coord,0,1)))/4
    remaps[str(i)]=result
np.savez(TEMP/'panel-uv.npz',**remaps)


# Bake the existing high-resolution face onto the skinned head in UV space.
# Exclude eyeballs, ear, hairline and mouth cavity. The profile uses the
# original topology so the independent eyes & brow strands retain occlusion.
v,n,uv,J,W,t=attr(8)
head=np.array(Image.open(HERE/'original/skin-head.png').convert('RGB'),float)
h,w=head.shape[:2]
pmap=np.zeros((h,w,3),float)
for tri in t:
    a,b,c=uv[tri]*[w,h]-.5
    A=np.stack([b-a,c-a],axis=1)
    if abs(np.linalg.det(A))<1e-5:continue
    x0,y0=np.floor(np.min([a,b,c],0)).astype(int)
    x1,y1=np.ceil(np.max([a,b,c],0)).astype(int)
    yy,xx=np.mgrid[y0:y1+1,x0:x1+1]
    b1,b2=np.linalg.inv(A)@np.stack([xx.ravel()-a[0],yy.ravel()-a[1]])
    ok=(b1>=0)&(b2>=0)&(b1+b2<=1)
    pmap[yy.ravel()[ok],xx.ravel()[ok]]=np.stack([1-b1-b2,b1,b2],1)[ok]@v[tri]
ok=pmap[:,:,1]>0
near=distance_transform_edt(~ok,return_distances=False,return_indices=True)
pmap=pmap[tuple(near)]
X,Z,F=pmap.transpose(2,0,1)*1000
# The figure looks slightly left. Unwrap along the nose and lip landmarks.
xp=[1619,1637,1663,1686,1694,1714,1734,1754,1784,1810]
yp=[262,248,217,198,191,174,157,141,109,87]
u0=[380,378,377,374,374,376,377,377,378,378]
scale=np.interp(Z,xp,[.96,1.06,1.1,1.04,1,1,1,1.01,1.02,1.04])
u=np.interp(Z,xp,u0)+scale*X*np.where(X<0,.98,1.045)
v=np.interp(Z,xp,yp)-.052*X
paint=sample(art,u,v)
# The portrait is in three-quarter view. Recover the foreshortened cheek
# from the visible side so the hairline does not get stamped into the skin.
opp=sample(art,np.interp(Z,xp,u0)+scale*abs(X)*1.03,np.interp(Z,xp,yp)-.052*abs(X))
mix=(np.clip((-X-14)/20,0,1)*.97)[:,:,None]
paint=paint*(1-mix)+opp*mix
def smooth(t):
    t=t.clip(0,1)
    return t*t*(3-2*t)
fade=smooth((F-51)/27)*smooth((62-abs(X))/24)*smooth((Z-1619)/17)*smooth((1780-Z)/20)
ocular=np.exp(-((abs(X)-34)/22)**4-((Z-1734)/8)**2)
brows=np.exp(-((abs(X)-32)/28)**4-((Z-1753)/7)**2)
fade*=(1-.91*ocular)*(1-.75*brows)
paint=paint*.624+[13,13,15]
head=head*[.657,.662,.68]
a=(.87*fade)[:,:,None]
face=head*(1-a)+paint*a
# Warm the cheek plane, deepen upper eyelids and retain a soft bounce under the eyes.
eye=np.exp(-((abs(X)-33)/23)**4-((Z-1742)/10)**2)
under=np.exp(-((abs(X)-39)/25)**2-((Z-1714)/12)**2)
face+=((under*.45-eye)*smooth((F-38)/30))[:,:,None]*[19,18,15]
face*=1-.22*smooth((Z-1758)/43)[:,:,None]
save(face,out/'skin-head.png')
save(np.array(Image.open(HERE/'original/skin-hands.png').convert('RGB'))*[.672,.672,.685],out/'skin-hands.png')
# The scalp keeps its source cutout. The extra UV strip carries four
# longitudinal streak patterns sampled by tapered, overlapping hair meshes.
for path in (HERE/'original').glob('redesigned-*.png'):
    hair=np.array(Image.open(path),float)
    h,w=hair.shape[:2]
    tone=hair[:,:,:3].mean(2)
    mid=132 if 'curly' in path.name else 147
    col=(75+(tone-mid)*.63).clip(26,139)
    hair[:,:,:3]=col[:,:,None]*[1.06,.972,.91]
    if path.stem.split('-')[1] in ('curly','dante'):
        n=round(h*.70)
        hair[:n]=np.array(Image.fromarray(np.uint8(hair)).resize((w,n),Image.Resampling.LANCZOS))
        Y,X=np.mgrid[n:h,:w]
        u=(X/w*4)%1
        v=(Y/h-.712)/.274
        flow=u+.019*np.sin(8*v+u*4)+.018*np.cos(4*v+X//(w//4))
        tone=75+23*np.cos((u-.48)*5)+13*np.sin(8*v+u*2+X//(w//4))
        tone+=15*np.sin(74*flow)+10*np.sin(163*flow)+13*np.sin(39*flow+2*v)+8*np.sin(284*flow+3)
        tone+=13*np.sin(np.pi*v)-29*np.exp(-(v/.21)**2)
        hair[n:,:,:3]=tone[:,:,None]*[1.052,.982,.938]
        hair[n:,:,3]=255
    save(hair,root/'hairstyles-v3/textures'/path.name)

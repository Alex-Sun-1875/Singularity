"""Deterministic surface maps. Material IDs share the same dye and metal palette."""
from mesh import *
from PIL import Image
from scipy.ndimage import gaussian_filter

def write(path,data):
    path.parent.mkdir(exist_ok=True,parents=True)
    Image.fromarray(np.clip(data,0,255).astype('uint8')).save(path,optimize=True)

def bake():
    dst=ACTORS/'appearance-v3/textures'
    rng=np.random.default_rng(1157)
    swatches=[
      (19,56,62),(23,69,74),(80,39,22),(45,56,67),
      (159,135,102),(137,98,60),(127,47,21),(31,43,50),
      (36,38,49),(24,74,78),(14,110,110),(14,9,13),
      (32,19,20),(153,112,94),(45,24,18),(112,65,31)]
    rough=[184,177,165,102,195,107,190,192,202,179,76,200,194,184,159,119]
    metal=[0,0,0,160,0,175,0,0,0,0,72,0,0,0,0,148]
    cloth=np.zeros((1024,1024,3));orm=np.zeros_like(cloth);normal=np.zeros_like(cloth)
    v,u=np.mgrid[0:256,0:256]/255
    def noise(d):
        a=gaussian_filter(rng.normal(size=u.shape),d)
        return a/max(1e-7,a.std())
    for i,base in enumerate(swatches):
        detail=noise(.6)*1.7+noise(3)*1.6+noise(18)*2.7
        if i in [3,5,10,15]:detail+=noise(1.1)*3+10*np.cos(4*pi*u+2*v)+4*np.sin(32*v)
        if i in [2,14]:detail+=noise(1)*3+noise(6)*2
        if i in [0,1,4,6,7,8,9]:
            detail+=np.sin(452*v+u*27)*1.2+np.cos(u*338)*1.2+np.sin(45*u+11*v)*3+np.cos(32*u-19*v)*1.8
        if i==6:detail+=5*np.sin(u*13+v*32)+7*np.cos(v*21+2*np.cos(19*u))
        if i==12:detail+=3.5*np.cos(u*310+12*v)
        if i in [11,12]:detail*=.54
        rgb=base+detail[:,:,None]*[1.02,.96,.86]
        if i in (0,1):
            # Tone-on-tone woven diamond lattice on the cut panels.
            diamond=np.maximum(0,np.cos(24*pi*u+13*pi*v))**16+np.maximum(0,np.cos(24*pi*u-13*pi*v))**16
            rgb+=diamond[:,:,None]*[3,5,4]
        if i==9:
            border=np.minimum(abs(v-.16),abs(v-.84))<.026
            pattern=(abs(abs(np.sin(16*pi*u))*.47-abs(v-.5))<.026)&(abs(v-.5)<.30)
            rgb[border|pattern]=[160,101,44]
        if i==14:
            stitch=(abs(abs(u-.5)-.31)<.013)&(np.cos(v*64*pi)>-.22)
            rgb[stitch]=[139,93,55]
        tile=np.s_[i//4*256:i//4*256+256,i%4*256:i%4*256+256]
        cloth[tile]=rgb
        orm[tile]=np.stack([np.full_like(u,250),rough[i]-.55*detail,np.full_like(u,metal[i])],2)
        y,x=np.gradient(gaussian_filter(detail,1.2))
        normal[tile]=127.5+127.5*unit(np.stack([-x,y,np.full_like(u,13.)],2))
    write(dst/'cloth-burgundy.png',cloth)
    for name,a in [('orm',orm),('normal',normal)]:
        write(dst/('brocade-'+name+'.png'),a.reshape(512,2,512,2,3).mean(axis=(1,3)))
    # Porcelain skin with pink ears, cheek colour and cool shadow planes.
    v,u=np.mgrid[0:1024,0:1024]/1024
    x=(u-.5)*214;y=1856-(v-.024)*266/.67;a=abs(x)
    skin=np.full((*x.shape,3),[151.,118.,107.])
    def tone(w,r,g,b):skin[:]+=w[:,:,None]*[r,g,b]
    def spot(ax,h,rx,ry):return np.exp(-((a-ax)/rx)**2-((y-h)/ry)**2)
    tone(spot(44,1711,21,15),10,-7,-5)
    tone(spot(10,1698,16,11),6,-7,-6)
    tone(spot(0,1743,56,55),4,5,6)
    tone(spot(32,1735,24,11),-38,-39,-38)
    tone(spot(30,1724,18,4),-7,-9,-7)
    tone(spot(8,1693,4,1.6),-43,-40,-38)
    tone(spot(15,1710,7,19),-15,-16,-17)
    tone(spot(13,1694,3,4),-7,-8,-7)
    tone(spot(28,1669,5,5),-25,-24,-23)
    tone(spot(0,1646,24,9),-8,-8,-7)
    tone(spot(40,1664,15,18),-11,-12,-12)
    tone(spot(0,1699,5,4),12,8,5)
    tone(spot(33,1726,13,3),-13,-12,-10)
    tone(spot(51,1736,8,4),-26,-24,-23)
    tone(spot(18,1733,8,4),-21,-18,-16)
    tone(spot(0,1689,14,3.4),-13,-12,-12)
    tone(spot(35,1749,24,4),-22,-22,-20)
    tone(spot(60,1670,21,34),-10,-9,-5)
    tone(spot(0,1659,19,4),-17,-12,-8)
    tone(spot(0,1643,23,10),5,4,5)
    tone(spot(5,1810,98,31),-30,-29,-24)
    lip=y-(1669+.9*np.exp(-((a-7)/4.8)**2)+1.8*(np.minimum(a,26)/26)**3)
    tone(np.exp(-(a/23)**4-(lip/5.8)**4),-10,-36,-28)
    tone(np.exp(-(a/20)**4-((lip-3)/3.8)**2),-19,-14,-13)
    tone(np.exp(-(a/23)**4-(lip/1.3)**2),-49,-47,-42)
    tone(noise(.58),2.5,1.95,1.9)
    tone(noise(3.5),1.2,.98,.85)
    tone(noise(12),1.8,1.4,1.3)
    # Common head sheet also contains the eye white, radial iris and limbal ring.
    X=(u-.5)*72;Y=(.826-v)*72
    r=np.hypot(X,Y);theta=np.arctan2(Y,X)
    eye=np.full_like(skin,[145.,135.,130.])
    eye-=np.clip(abs(X)/17,0,1)[:,:,None]*[22,29,28]
    eye-=np.clip((Y+2)/7,0,1)[:,:,None]*[58,57,54]
    iris=(68+14*np.cos(45*theta+r)+9*np.sin(17*theta)+10*np.sin(8*theta)-5.1*Y)[:,:,None]*[.51,.87,.83]
    iris+=np.exp(-((r-3.35)/.8)**2)[:,:,None]*[52,24,1]
    eye[r<6.36]=[13,14,16];eye[r<5.72]=iris[r<5.72];eye[r<2.94]=[9,7,10]
    eye[(X+2.36)**2+(Y-2.18)**2<.91]=[225,213,185]
    eye[(X-2.66)**2+(Y+2.82)**2<.28]=[149,178,177]
    skin[v>.716]=eye[v>.716]
    write(dst/'skin-head.png',skin)
    write(dst/'skin-hands.png',skin[29:489,262:722].mean((0,1))+rng.normal(size=(512,512,1))*1.5+[1,3,4])
    v,u=np.mgrid[0:512,0:512]/512
    for k,style in enumerate(['dante','curly','nero','vergil']):
        p=u+.019*np.sin(7*v+u*5)
        fleck=5*np.sin(490*p)+5.7*np.sin(259*p+4*np.cos(v*3))+2*np.sin(127*p)
        hue=(.4+.60*np.sin(pi*np.clip(u,0,1))**1.4)
        shine=np.exp(-((v-.24+.037*np.cos(u*7))/.071)**2)
        amber=np.clip((v-.045)*1.8,0,.67)
        a=(hue*(44+fleck+shine*15+8*amber))[:,:,None]*[1.12,.75,.64]
        a[v>.45]=(24+fleck[v>.45,None]) * np.array([1.12,.76,.68])
        a+=[(0,0,0),(6,1,0),(-8,-4,-1),(-4,-3,0)][k]
        write(ACTORS/'hairstyles-v3/textures'/('redesigned-'+style+'-color.png'),a)

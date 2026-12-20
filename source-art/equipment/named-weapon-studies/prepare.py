"""Extract the three review sprites and a thin round staff for the back-carry study.
Only writes intermediate geometry to the chosen review directory; no runtime assets are replaced.
"""
import argparse, json, math
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from PIL import Image
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

def largest(m):
    labels,n=nd.label(m)
    return labels==(1+np.bincount(labels.ravel())[1:].argmax())

def cut(im):
    a=np.asarray(im).astype(float)
    distance=np.max(abs(a-np.median(a[:10],axis=(0,1))),axis=2)
    seed=largest(nd.binary_closing(distance>8,iterations=2))
    # Fill small interior fissures without filling the open space inside the bowstring.
    holes,n=nd.label(~seed)
    seed |= (np.bincount(holes.ravel())[holes]<1500)&(holes>0)
    inside=nd.binary_erosion(seed)
    alpha=np.where(inside,1,np.clip((distance-4)/14,0,1)*nd.binary_dilation(seed))
    out=im.convert('RGBA');out.putalpha(Image.fromarray(np.uint8(255*alpha)))
    return out.crop(out.getbbox())

def staff_mesh(staff,dest):
    # Align the actual diagonal staff to its long axis. Preserve the knotwood's curvature.
    a=np.asarray(staff)[:,:,3]>125; yy,xx=np.where(a)
    axis=np.linalg.eigh(np.cov(np.stack((xx,yy))))[1][:,-1];axis=axis if axis[0]>0 else -axis
    art=staff.rotate(math.degrees(math.atan2(axis[0],-axis[1])),Image.Resampling.BICUBIC,expand=True)
    art=art.crop(art.getbbox());rgba=np.asarray(art);h,w=rgba.shape[:2];mask=rgba[:,:,3]>128
    nearest=nd.distance_transform_edt(~mask,return_distances=False,return_indices=True)
    Image.fromarray(rgba[:,:,:3][tuple(nearest)]).resize((128,512),Image.Resampling.LANCZOS).save(dest/'staff-surface.png')
    ys=np.linspace(1,h-2,100);rows=[]
    for y in ys:
        xs=np.flatnonzero(mask[int(y)])
        if len(xs):rows.append((y,xs[0],xs[-1]))
    length=1.68;grip_y=.57*h;grip_x=np.interp(grip_y,[r[0]for r in rows],[(l+r)/2 for _,l,r in rows])
    fac=length/h;verts=[];normals=[];uv=[];indices=[];N=16
    for j,(y,l,r) in enumerate(rows):
        cx=((l+r)*.5-grip_x)*fac*.8
        # Retain a palm-sized shaft and compact jewel, at physical player scale.
        radius=np.clip((r-l+1)*fac*.35,.002,.030)
        for s in range(N):
            c=math.cos(s*2*math.pi/N);z=math.sin(s*2*math.pi/N)
            verts.extend([cx+radius*c,(grip_y-y)*fac,radius*.82*z]);normals.extend([c,0,z]);uv.extend([((l+r)/2+(r-l)*.48*c)/w,y/h])
            if j:
                a=(j-1)*N+s;b=(j-1)*N+(s+1)%N;indices.extend([a,b,a+N,b,b+N,a+N])
    (dest/'staff-mesh.json').write_text(json.dumps(dict(positions=verts,normals=normals,uvs=uv,indices=indices),separators=(',',':')))
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('output',type=Path,nargs='?',default='named-weapon-review');dest=art_work.path(ap.parse_args().output);dest.mkdir(parents=True,exist_ok=True)
    root=Path(__file__).resolve().parent;im=Image.open(root/'concepts.png').convert('RGB');w,h=im.size
    for i,name in enumerate(['sword','bow','staff']):
        art=cut(im.crop((i*w//3,0,(i+1)*w//3,h)))
        if name=='staff':staff_mesh(art,dest)
        # Lift midtones in small slots so the charcoal horn and ash wood separate from the HUD leather.
        pix=np.array(art);pix[:,:,:3]=np.rint(255*(pix[:,:,:3]/255.)**.82).astype(np.uint8);art=Image.fromarray(pix)
        art.thumbnail((237,237),Image.Resampling.LANCZOS);tile=Image.new('RGBA',(256,256));tile.alpha_composite(art,((256-art.width)//2,(256-art.height)//2));tile.save(dest/(name+'.png'))

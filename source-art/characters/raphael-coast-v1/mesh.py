"""Parametric meshes in the production rig's rest space (mm, Y up, Z forward)."""
import json, struct
from math import sin,cos,pi,sqrt,exp,atan2
from pathlib import Path
import numpy as np

HERE=Path(__file__).resolve().parent
ACTORS=HERE.parents[2]/'src/cocos/assets/resources/actors'
DEST=ACTORS/'raphael'
LOOK='coast-v1'
def clamp(v):return max(0.,min(1.,v))
def smooth(v):
    t=clamp(v)
    return t*t*(3-2*t)
def gauss(v):return exp(-v*v)
def lerp(a,b,t):return a*(1-t)+b*t
def unit(a):return a/np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def mix(a,b,v):return {a:1} if a==b else {a:1-clamp(v),b:clamp(v)}
def by_height(h,keys):
    for (x,a),(y,b) in zip(keys,keys[1:]):
        if h<=y:return mix(a,b,(h-x)/(y-x))
    return keys[-1][1]

def read(path):
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+n])
    arrays=[]
    for a in g['accessors']:
        v=g['bufferViews'][a['bufferView']]
        assert not v.get('byteStride') and not a.get('byteOffset')
        dt={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']]
        arrays.append(np.frombuffer(raw,dt,offset=28+n+v['byteOffset'],count=v['byteLength']//np.dtype(dt).itemsize).reshape(a['count'],-1).copy())
    return g,arrays

def save(path,g,arrays):
    buf=bytearray()
    for a,t in zip(g['accessors'],arrays):
        assert np.isfinite(t).all()
        view=g['bufferViews'][a['bufferView']]
        buf.extend(bytes(-len(buf)%4))
        view.update(byteOffset=len(buf),byteLength=t.nbytes)
        a['count']=len(t)
        for key in ('min','max'):
            if key in a:a[key]=getattr(t,key)(axis=0).tolist()
        buf.extend(t.tobytes())
    g['buffers'][0]['byteLength']=len(buf)
    buf.extend(bytes(-len(buf)%4))
    info=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode('utf8')
    info+=b' '*(-len(info)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(info)+len(buf),len(info),b'JSON')+info+struct.pack('<I4s',len(buf),b'BIN\0')+buf)

def atlas(tile,u,v):
    return ((tile%4+.038+.924*u)*.25,(tile//4+.038+.924*(1-v))*.25)

class Model:
    """Keep the imported skeleton, animation channels, equipment sockets and slot IDs."""
    def __init__(self,path):
        self.path=path
        self.g,self.arr=read(path)
        self.names=[self.g['nodes'][i]['name'] for i in self.g['skins'][0]['joints']]
        self.bones=np.linalg.inv(self.arr[self.g['skins'][0]['inverseBindMatrices']].reshape(-1,4,4).transpose(0,2,1))[:,:3,3]*1000
        self.items={}
        for m in self.g['meshes']:
            for p in m['primitives']:
                self.items[len(self.items)]=Piece(self)
    def __getitem__(self,idx):return self.items[idx]
    def write(self):
        count=0;slot=0
        for m in self.g['meshes']:
            for p in m['primitives']:
                piece=self[slot];slot+=1
                pos,nor,uv,w,indices=piece.data()
                values={'POSITION':pos*.001,'NORMAL':nor,'JOINTS_0':w[:,:4],'WEIGHTS_0':w[:,4:]}
                for k,i in p['attributes'].items():
                    self.arr[i]=np.asarray(uv if k.startswith('TEXCOORD_') else values[k],dtype=self.arr[i].dtype)
                i=p['indices']
                assert indices.max()<len(pos)<65535 and (abs(w[:,4:].sum(axis=1)-1)<1e-5).all()
                self.arr[i]=indices.reshape(-1,1).astype(self.arr[i].dtype)
                count+=len(indices)
        save(self.path,self.g,self.arr)
        return count

class Piece:
    def __init__(self,model):
        self.model=model
        self.surfaces=[]
        self.total=0
    def grid(self,nu,nv,point,weight,tile,loop=False,flip=False,coords=None):
        pts=[];uv=[];weights=[]
        for j in range(nv+1):
            v=j/nv
            for i in range(nu+1):
                u=i/nu
                p=point(u,v,i,j)
                pts.append(p)
                st=coords(u,v,p) if coords else (u,v)
                uv.append(atlas(tile,*st) if tile!=None else st)
                d=weight(*p) if callable(weight) else weight
                if isinstance(d,(int,str)):d={d:1}
                ids=[(self.model.names.index(k) if isinstance(k,str) else k,w) for k,w in d.items() if w>1e-8]
                assert 0<len(ids)<=4
                ids+=[(0,0)]*(4-len(ids))
                weights.append([k for k,w in ids]+[w for k,w in ids])
        xyz=np.asarray(pts,float).reshape(nv+1,nu+1,3)
        dv,du=np.gradient(xyz,axis=(0,1))
        if loop:du[:,0]=du[:,-1]=xyz[:,1]-xyz[:,-2]
        norm=unit(np.cross(du,dv)).reshape(-1,3)
        idx=np.arange(len(pts)).reshape(nv+1,nu+1)[:-1,:-1].reshape(-1,1)
        idx=(idx+np.array([0,1,nu+2,0,nu+2,nu+1])).reshape(-1,3)
        if flip:norm=-norm; idx=idx[:,::-1]
        self.surfaces.append((np.array(pts),norm,np.array(uv),np.array(weights),idx+self.total))
        self.total+=len(pts)
    def data(self):
        p,n,u,w,i=[np.concatenate(a) for a in zip(*self.surfaces)]
        assert np.linalg.norm(n,axis=1).min()>.98
        return p,n,u,w,i
    def lathe(self,rows,wt,tile,N=20,shape=None,profile=None,coords=None):
        # Each section is (height, lateral radius, front depth, center Z, center X).
        def point(u,v,i,j):
            h,r,d,z,x=rows[j];a=2*pi*(u-.5)
            q=(x+r*sin(a),h,z+d*cos(a))
            return shape(q,a,v) if shape else q
        self.grid(N,len(rows)-1,point,wt,tile,True,coords=coords)
    def oval(self,center,radii,wt,tile,N=12,K=7,rot=None,coords=None):
        x,y,z=center;rx,ry,rz=radii
        def point(u,v,i,j):
            a=2*pi*(u-.5);t=(v-.5)*3.117
            p=(rx*sin(a)*cos(t),ry*sin(t),rz*cos(a)*cos(t))
            if rot is not None:p=rot@p
            return (x+p[0],y+p[1],z+p[2])
        self.grid(N,K,point,wt,tile,True,coords=coords)
    def tube(self,line,width,wt,tile,N=8,front=(0,0,1),depth=None,coords=None):
        points=np.asarray(line,float)
        tangents=unit(np.gradient(points,axis=0))
        basis=np.broadcast_to(np.array(front,float),points.shape).copy()
        basis[np.abs((tangents*basis).sum(1))>.98]=(0,1,0)
        right=unit(np.cross(tangents,basis));faces=unit(np.cross(right,tangents))
        for k in range(1,len(right)):
            if right[k]@right[k-1]<0:right[k]*=-1;faces[k]*=-1
        w=np.broadcast_to(width,len(points))
        d=np.broadcast_to(depth if depth is not None else w,len(points))
        def point(u,v,i,j):
            a=2*pi*(u-.5)
            return points[j]+w[j]*sin(a)*right[j]+d[j]*cos(a)*faces[j]
        self.grid(N,len(line)-1,point,wt,tile,True,coords=coords)

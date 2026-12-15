"""Shared periodic texture processing for the material study and field bakes."""
import math
import numpy as np
from PIL import Image
from scipy import ndimage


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

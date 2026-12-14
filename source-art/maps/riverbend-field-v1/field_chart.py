from PIL import Image
import numpy as np


def render_chart(art,out,sprite,spans,props,coast,lane,paving,barley,bank,shade,vault=False):
    shape = coast.shape
    S = shape[1] / 768
    scale = 360 / 768
    def sat(a):
        return np.clip(a,0,1)

    # UV periods, tints and layer order are shared with riverbank.effect.
    z,x = np.indices(shape,dtype='f')
    x,z = (x/S-384)*scale,(z/S-256)*scale
    def sample(name,metres,tint):
        pic = Image.open(art/name).convert('RGB').resize((round(metres*S/scale),)*2, Image.Resampling.LANCZOS)
        return np.array(pic)[np.floor(z/metres*pic.height).astype(int)%pic.height,
                             np.floor(x/metres*pic.width).astype(int)%pic.width]*np.array(tint,'f')
    def blend(a,b,f):
        return a+(b-a)*sat(f)[:,:,None]
    grass = sample('stonebridge-green.jpg',6.4,[.95,.965,1.02])
    shore = sample('stonebridge-shore.jpg',4.6,[.92,.95,1])
    grass = blend(grass,shore,bank)
    grass = blend(grass,sample('stonebridge-barley.jpg',5,[.95,.93,.88]),barley)
    road = sample('crypt-fractured-bed.jpg' if vault else 'stonebridge-lane-edge.jpg',4.2,[1.16,1.20,1.26])
    stone = sample('crypt-salvaged-flags.jpg' if vault else 'street-setts.jpg',3.85,[1.26,1.30,1.31])
    ground = blend(grass,blend(road,stone,paving),lane)
    flow = sample('crypt-midnight-bed.jpg' if vault else 'water-v2.png',5.8,[.75,.89,.85])*(1-sat((coast-.5)*2)[:,:,None]*.32)
    ground = blend(ground,flow,(coast-.37)*7)
    image = Image.fromarray(np.clip(ground*shade[:,:,None],0,255).astype('uint8'))
    for code,*xy in spans:
        corners = np.array(xy).reshape(4,2)*S
        # The same UV corners as the in-game decks and stone medallion.
        x,y = np.floor(corners.min(axis=0)).astype(int)
        w,h = np.ceil(corners.max(axis=0)).astype(int)-(x,y)
        tile = sprite(code).resize((max(w,h),)*2,Image.Resampling.LANCZOS)
        design,uv = [],[]
        for (u,v),(a,b) in zip(corners-[x,y],[(0,0),(tile.width,0),(0,tile.height),tile.size]):
            design.extend([[u,v,1,0,0,0,-a*u,-a*v],[0,0,0,u,v,1,-b*u,-b*v]])
            uv.extend([a,b])
        warp = np.linalg.solve(design,uv)
        layer = tile.transform((w,h),Image.Transform.PERSPECTIVE,warp,Image.Resampling.BILINEAR)
        image.paste(layer,(x,y),layer)
    for code,x,y,width in props:
        tile = sprite(code)
        w = max(1,round(abs(width)*S/scale))
        h = max(1,round(w*tile.height/tile.width))
        tile = tile.resize((w,h),Image.Resampling.LANCZOS)
        if width<0:
            tile = tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        image.paste(tile,(round(x*S-w/2),round(y*S-h)),tile)
    image.save(out/'chart.jpg',quality=95,subsampling=0)

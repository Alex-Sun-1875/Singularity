"""Static north-up survey of river-ground.effect for both navigation views."""
import numpy as np
from PIL import Image, ImageColor, ImageOps
from scipy.ndimage import map_coordinates


def mix(a,b,weight):
    return a+(b-a)*weight[...,None]


def display_color(rgb):
    # Cocos 3.8.8 legacy/output-standard: the 3D camera applies ACES after
    # SRGBToLinear. The UI sprite bypasses that pass, so bake its output here.
    linear=np.square(np.clip(rgb,0,1))
    mapped=linear*(2.51*linear+.03)/(linear*(2.43*linear+.59)+.14)
    return np.uint8(np.sqrt(mapped)*255+.5)


def render_chart(path,plan,style,sprite):
    # Read the published textures, including their real metre periods. The
    # channels in a control image are independent data, never premultiplied.
    key=path.name
    width,height=1920,1280
    ppm=width/plan['width']
    def channels(name):
        with Image.open(path/(name+'.png')) as image:
            return [np.asarray(c.resize((width,height),Image.Resampling.BILINEAR),dtype='f')/255
                    for c in image.split()]
    road,court,coverage,bank=channels('blend')
    light,glow,trim,*depth=channels('light')
    tiles={}
    for role,(name,period) in plan['surfaces'].items():
        side=round(period*ppm)
        file=(path.parent.parent/name).with_suffix('.jpg')
        if not file.exists():file=file.with_suffix('.png')
        with Image.open(file) as image:
            sample=image.convert('RGB').resize((side,side),Image.Resampling.LANCZOS)
            tiles[role]=np.asarray(sample,dtype='f')/255,period

    def sample(role,u,v,offset=(0,0)):
        pixels,period=tiles[role]
        size=pixels.shape[0]
        coords=np.broadcast_arrays((v/period+offset[1])*size-.5,(u/period+offset[0])*size-.5)
        return np.stack([map_coordinates(c,coords,order=1,mode='grid-wrap')
                         for c in pixels.transpose(2,0,1)],axis=2)

    # Match the walking shader down to the mask transitions and reflected light.
    # Render strips so temporary RGB arrays stay small during a multi-map bake.
    vec=lambda *v:np.array(v,dtype='f')
    tint=lambda role:vec(*ImageColor.getrgb(style[role]))/255
    drift,rotate,lane,bend=style['drift']
    gain,bounce,town,surf=style['light']
    x=(np.arange(width,dtype='f')[None,:]+.5-width/2)/ppm
    result=np.empty((height,width,3),dtype='uint8')
    for start in range(0,height,128):
        rows=slice(start,min(start+128,height))
        z=(np.arange(start,rows.stop,dtype='f')[:,None]+.5-height/2)/ppm
        dx,dz=np.sin(z*.24+x*.11),np.sin(x*.19-z*.10)
        u,v=(-z,x) if rotate else (x,z)
        soil=sample('soil',x+dx*drift,z+dz*drift)*tint('soil')
        alt=sample('variation',u-.6*dx,v-.6*dz,(.37,.23))*tint('variation')
        grain=(alt-soil)@vec(.24,.60,.16)
        w=coverage[rows]
        land=mix(soil,alt,np.clip(w+(grain*.70+dx*.045)*4*w*(1-w),0,1))
        w=road[rows]
        land=mix(land,sample('road',x+dz*lane,z+dx*lane)*tint('road'),w*w*(3-2*w))
        u,v=(.76822*x+.64018*z,-.64018*x+.76822*z) if town else (x,z)
        floor=sample('court',u-dx*bend,v-dz*bend)
        if town:floor*=vec(.88,.87,.80)
        land=mix(land,floor,court[rows])
        shore=(bank[rows]*255-128)/127
        land=mix(land,sample('deck',x,z)*vec(.68,.73,.79),np.maximum(0,shore))
        water=sample('water',x,z)
        if key=='34':
            land=land*.44+(land@vec(.2126,.7152,.0722))[...,None]*.56
            land=land*vec(1.13,1.26,1.25)+vec(.006,.042,.045)
            water*=vec(.16,.28,.29)
            lamp=vec(.61,.35,.115)
        else:
            land=land*gain+(1-land)*bounce
            crest=water[:,:,1]-.65
            d=np.clip(depth[0][rows]-crest*.77,0,1)
            foam=np.clip((.16-d)/.148,0,1)
            water=mix(tint('shallow'),tint('deep'),d*d*(3-2*d))
            water+=crest[...,None]*vec(.56,.78,.89)+(foam*foam*(3-2*foam)*surf)[...,None]*vec(.17,.2,.19)
            lamp=vec(.62,.33,.10)
        ground=mix(land,water,np.clip(-shore,0,1))
        border=2*trim[rows]-1
        ground=mix(ground,vec(.19,.14,.13),np.maximum(-border,0))
        ground=mix(ground,vec(.81,.65,.43),np.maximum(border,0))
        lit=ground*light[rows,:,None]*1.25+glow[rows,:,None]*lamp
        result[rows]=display_color(lit)
    chart=Image.fromarray(result)

    return landmarks(chart,plan,sprite,ppm)


def night_chart(base,plan,sprite):
    chart=base.resize((1440,960),Image.Resampling.LANCZOS)
    chart=Image.fromarray(display_color(np.asarray(chart,dtype='f')/255))
    return landmarks(chart,plan,sprite,chart.width/plan['width'])


def landmarks(chart,plan,sprite,ppm):
    width,height=chart.size
    def stamp(code,x,z,size,shade=1):
        tile=sprite(code)
        w=max(1,round(abs(size)*ppm))
        h=max(1,round(w*tile.height/tile.width))
        tile=tile.resize((w,h),Image.Resampling.LANCZOS)
        if size<0:tile=ImageOps.mirror(tile)
        rgb=np.asarray(tile.convert('RGB'))*np.asarray([222,213,207],dtype='f')*(shade/(255*255))
        chart.paste(Image.fromarray(display_color(rgb)),
                    (round(width/2+x*ppm-w/2),round(height/2+z*ppm)-h),tile.getchannel('A'))

    for item in plan.get('scatter',[]):stamp(*item)
    for item in sorted(plan['props'],key=lambda p:p[2]):
        if item[3]>=1.7:stamp(*item)
    return chart

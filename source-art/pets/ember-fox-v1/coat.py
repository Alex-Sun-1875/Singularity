"""Bake the original 2D study and four cutout swatches into matched base-colour and tangent-space maps."""
import bpy
import numpy as np

SIZE = 512  # UV layout units, also the normal resolution
RES = 2*SIZE  # Colour + cutout coverage are sampled directly at twice the density.
CUTOFF = .43
# (swatch, cross-section / arc on the skin, final tuft displacement)
# The same landmarks drive the 3D groom and its colour bake.
GROOM={
    'cheek':(0,[(21,9),(20,9),(19,9),(18,9)],(.059,-.118,.016)),
    'breast':(3,[(16,14),(15,14),(14,14),(13,14)],(.013,.071,-.074)),
    'temple':(1,[(19,7),(18,7),(17,7),(16,7)],(.034,-.127,.021)),
    'mane':(2,[(16,6),(15,6),(14,6),(13,6)],(.023,-.066,-.019)),
    'bib':(0,[(16,15),(15,15),(14,15),(13,15)],(.0,.038,-.057)),
    'ruff':(3,[(16,13),(15,13),(14,13),(13,13)],(.046,.043,-.055)),
    'collar':(0,[(17,12),(16,12),(15,12),(14,12)],(.042,.017,-.037)),
    'crest':(1,[(15,1),(14,1),(13,1),(12,1)],(.007,-.024,.004)),
    'whisker':(3,[(21,10),(20,10),(19,10),(18,10)],(.054,-.118,-.045)),
    'tippet':(0,[(16,11),(15,11),(14,11),(13,11)],(.053,.035,-.066)),
    'throat':(3,[(18,15),(17,15),(16,15),(15,15)],(.015,.024,-.041)),
    'sideburn':(0,[(21,8),(20,8),(19,8),(18,8)],(.042,-.124,.026)),
}


# Starting azimuth, root and tip along the brush, angular sweep, half
# spread, lift in metres, swatch. Both sides use the same colour bake.
# Stagger groups round the top, sides and underside so the edge reads
# at the game's steep camera angle as well as in a profile study.
TAIL_GROOM=(
    (.33,.133,.382,-.155,.48,.029,1),
    (.46,.234,.456,-.28,.50,.039,2),
    (2.66,.273,.548,.31,.49,.039,2),
    (2.72,.208,.457,.15,.43,.027,2),
    (.29,.278,.576,-.16,.42,.049,1),
    (1.09,.349,.594,-.32,.45,.056,1),
    (.39,.552,.807,-.23,.56,.041,1),
    (2.68,.377,.651,.21,.42,.034,2),
    (.36,.439,.716,-.13,.46,.04,1),
    (2.67,.57,.84,.23,.55,.045,1),
    (2.55,.508,.792,.23,.45,.034,2),
    (.29,.623,.89,-.09,.45,.03,3),
    (1.13,.684,.898,-.18,.43,.041,3),
    (1.89,.646,.883,.23,.43,.046,0),
    (2.61,.691,.928,.21,.42,.033,0),
    (.31,.787,.998,-.23,.57,.036,3),
)


def sweep(tuft,side,v):
    """Sample both geometry and colour on one swept, tapering strip."""
    angle,root,end,turn,width,_,_=tuft
    t=root+(end-root)*v*(1-.105*side*side)
    edge=angle<.8 or angle>2.35
    spread=.38 if edge else .82
    a=angle+turn*(v*v-.11*np.sin(2*np.pi*v))+side*width*spread*(.86+.18*np.sin(np.pi*v)-.19*v*v)
    return t,a


def fibre_detail(coat,u,t):
    """A baked two-scale nap carried along the colour study's brush strokes."""
    # A smooth flow field keeps small neighbouring fibres in one lock.
    # Each octave has its own length, so details do not line up in rings.
    q=u+.060*np.sin(7*t+3.8*u)+.022*np.sin(11*t+6*u)
    q+=.012*np.sin(16*t-19*q)+.008*np.sin(12*t+37*q)
    rng=np.random.default_rng(447)
    def grain(count,span):
        seeds=rng.standard_normal((span+2,count+2,1))
        return sample(seeds,(.13+.74*q)*count,t*span)[...,0]
    strands=.124*grain(134,8)+.081*grain(197,19)+.066*grain(74,6)+.079*grain(309,22)
    strands=np.clip(strands,-.27,.266)
    pale=fade(.61,.84,t)
    c=coat*(1+strands[...,None]*(1-.23*pale[...,None]))
    return np.clip(c,0,1)


def color(value):
    return np.array(list(bytes.fromhex(value)), dtype=float)/255


def mix(a,b,t):
    return a+(b-a)*np.clip(t,0,1)[...,None]


def fade(start,end,v):
    t=np.clip((v-start)/(end-start),0,1)
    return t*t*(3-2*t)


def load(path):
    # Read the stored sRGB and straight coverage values without a lighting transform.
    image=bpy.data.images.load(str(path),check_existing=False)
    image.colorspace_settings.name='Non-Color'
    image.alpha_mode='CHANNEL_PACKED'
    w,h=image.size
    pixels=np.empty((h,w,4),dtype='f')
    image.pixels.foreach_get(pixels.ravel())
    bpy.data.images.remove(image)
    return pixels[::-1]


def sample(image,x,y):
    # Bilinear lookup in source coordinates, top left origin.
    x=np.clip(x,0,image.shape[1]-1.001)
    y=np.clip(y,0,image.shape[0]-1.001)
    i,j=x.astype(int),y.astype(int)
    return mix(mix(image[j,i],image[j,i+1],x-i),
               mix(image[j+1,i],image[j+1,i+1],x-i),y-j)


# The side study stays continuous from cheek to flank to paw. Piecewise
# sampling spends more texels on the face, where a one-pixel shift shows.
X=(145,310,460,740,995)
Y=(101,190,241,298,450,665)
U=(5.5,104,175,286,378.5)
V=(5.5,43,74,113,179,250.5)


def side_uv(x,y):
    return float(np.interp(x,X,U))/SIZE,float(np.interp(y,Y,V))/SIZE


def study(image,name,u,v):
    def paint(x,y):
        return sample(image,x,y)[...,:3]
    def guide(points):
        return np.interp(v,np.linspace(0,1,len(points)),points)
    if name=='side':
        x=np.interp(u,U,X)
        y=np.interp(v,V,Y)
        # Under the ears and the animated eyelids we need the adjacent
        # forehead, not a second, stationary copy of either feature.
        cap=np.interp(x,[145,177,205,222,242,269,308,338,411,455,490,556,640,720,779,845,907,947,995],
                     [246,239,226,180,161,144,128,134,191,207,220,239,235,216,199,207,232,256,258])
        yy=np.maximum(y,cap)
        c=paint(x,yy)
        # Carry dorsal locks over the arch of the spine.
        c=mix(c,paint(x,cap+np.clip(cap-y,0,36)*.67),fade(7,-22,y-cap)*fade(522,641,x))
        ear=fade(306,334,x)*fade(461,411,x)*fade(205,180,yy)
        c=mix(c,paint(274+.4*(x-317),148+.57*(yy-133)),ear)
        # Carry the raised nape over the crown without clamping the same
        # row of pixels all the way across the dorsal silhouette.
        ridge=paint(795+1.05*(x-415),748+.66*(y-168)+6*np.sin(.038*x))
        c=mix(c,ridge,.77*fade(379,454,x)*fade(655,556,x)*fade(265,201,y))
        # Replace the painted eye with warm temple fur and white cheek.
        lid=fade(218,232,x)*fade(321,297,x)*fade(184,201,yy)*fade(241,226,yy)
        over=paint(np.clip(303+.5*(x-256),277,344),np.clip(yy-30,163,198))
        under=paint(318+.45*(x-256),np.clip(yy+14,233,263))
        c=mix(c,mix(over,under,fade(225,239,yy+.17*(x-275))),lid)
        # Clear the original line so a single crease follows the jaw precisely.
        q=np.interp(x,[146,158,171,182,200,215,232,249,259],[254,268,276,279,280,279,275,269,267])
        muzzle=fade(267,249,x)*fade(245,264,yy)
        c=mix(c,paint(np.clip(x,182,273),np.clip(yy-15,258,265)),
              muzzle*fade(6,1,abs(yy-q)))
        c=mix(c,paint(187+np.clip(x-155,-4,22),258+.33*(yy-257)),
              fade(185,169,x)*fade(268,252,yy))
        # A dark tapered smile on the cheek, lighter lip and shaded chin.
        line=fade(261,249,x)*fade(149,159,x)
        width=.93+.51*fade(226,252,x)
        c=mix(c,color('522a22'),line*fade(width+.75,width-.73,abs(yy-q)))
        c=mix(c,color('f6d6b1'),.65*fade(q+1,q+9,yy)*fade(298,226,x))
        c=mix(c,color('ffe1bf'),.91*fade(179,155,x)*fade(q+1,q+8,yy))
        c=mix(c,paint(np.clip(x,188,228),260+.19*(yy-260)),.74*fade(249,198,x)*fade(235,255,yy)*fade(q-1,q-6,yy))
        c=mix(c,color('603127'),.68*line*fade(width+.52,width-.46,abs(yy-q)))
        # A small corner shadow and warm light below the smile hold its
        # shape at the normal gameplay mip, without a second mouth line.
        corner=((x-251)/6)**2+((yy-268)/2.55)**2
        c=mix(c,color('331918'),.79*np.exp(-corner))
        c=mix(c,color('ffe1be'),.57*fade(213,248,x)*fade(305,267,x)*fade(q+1,q+4,yy)*fade(305,282,yy))
        c=mix(c,color('ffe5c9'),.51*fade(251,227,x)*fade(q+2,q+6,yy)*fade(295,286,yy))
        # The throat faces the camera from the front. Borrow its light
        # locks from the portrait where the lateral view would foreshorten.
        # Vary the width and wave of the pale undercoat across the
        # shoulder instead of stretching a vertical lock around its side.
        bibx=272+.84*(x-315)+3.5*np.sin(.028*yy+.018*x)
        biby=895+.47*(yy-295)-.05*(x-316)
        bib=paint(bibx,biby)
        white=fade(287,322,yy)*fade(492,453,yy)*fade(267,303,x)*fade(468,414,x)
        c=mix(c,bib,.97*white)
        ripple=x+4*np.sin(.033*yy+.028*x)+6*np.sin(.017*yy-.035*x)
        strand=paint(708+.75*(ripple-338),771+.7*(yy-312))
        blur=paint(710+.75*(ripple-338),771+.7*(yy-312))
        c+=np.clip((strand-blur).mean(axis=-1),-.087,.087)[...,None]*white[...,None]
        # Keep paw and wrist in the same dark fur, away from the floor
        # and pale paper between the legs in the side illustration.
        dark=paint(487+7*np.sin(.073*x+.038*yy)+.30*(550-np.clip(yy,538,585)),
                   np.clip(yy,538,585)+1.5*np.sin(.31*x))
        c=mix(c,dark,fade(476,537,yy))
        # Preserve the finer strokes from the enlarged studies. Separate
        # directional detail from their lighting before folding it into the
        # small atlas. Reduce it on the nose and around the fine lip line.
        cheek=fade(213,251,yy)
        ax=808+1.03*(x-435)+11*np.sin(.037*yy)
        ay=741+.92*(yy-218)+11*np.sin(.013*x)
        ax=np.clip(ax,718,1374)
        ay=np.clip(ay,718,987)
        sx=330-.41*(x-212)+.16*(yy-160)
        sy=727+.59*(yy-120)-.14*(x-258)
        face=fade(431,335,x)*fade(329,281,yy)
        sx=np.where(cheek>.6,302-.5*(x-259),np.clip(sx,244,352))
        sy=np.where(cheek>.6,829+.53*(yy-225),np.clip(sy,741,784))
        def details(x0,y0,dx,dy):
            base=paint(x0,y0)
            blur=.5*(paint(x0+dx,y0+dy)+paint(x0-dx,y0-dy))
            return np.clip((base-blur).mean(axis=-1),-.076,.076)
        flank=details(ax,ay,1,3.5)
        fur=details(sx,sy,3,3)
        # Fine directional grain bends around the brow into the temples.
        ridge=yy+.18*(x-269)+6*np.sin(.037*x+.027*yy)
        locks=details(766+.73*(x-220),785+.64*(ridge-176),.5,2.5)
        c+=locks[...,None]*(.51*fade(165,216,x)*fade(442,384,x)*fade(286,246,yy))[...,None]
        # Break the mirrored forehead strokes with short fibres pointing from nose to crown.
        brow=fade(124,160,yy)*fade(229,193,yy)*fade(187,216,x)*fade(326,274,x)
        quill=details(762+.34*(x-221)+.68*(yy-167),801-.68*(x-262)+.25*(yy-167),.5,2.2)
        down=paint(276-.62*(yy-148)+.36*(x-256),156+.37*(x-250)+.18*(yy-181))
        c=mix(c,down,.47*brow*fade(181,143,yy))
        c+=quill[...,None]*(.55*brow)[...,None]
        detail=flank*fade(453,527,x)*fade(482,413,yy)+fur*face*.39
        c+=detail[...,None]*(.78*fade(522,428,yy)*np.maximum(fade(219,277,x),fade(257,212,yy)))[...,None]
        # Match the long, curving ivory locks under the portrait's near eye.
        sweep=fade(251,291,x)*fade(419,371,x)*fade(215,237,yy)*fade(292,266,yy)
        ivory=paint(309-.74*(x-281),840+.72*(yy-233)+8*np.sin(.035*(x-298)))
        c=mix(c,ivory,.24*sweep)
        cheekgrain=details(289-.78*(x-295),813+.72*(yy-233)+5*np.sin(.047*x),0,3)
        c+=cheekgrain[...,None]*(.97*sweep)[...,None]
        warm=fade(352,249,yy)*fade(442,362,x)*fade(117,159,yy)
        c*=1-warm[...,None]*np.array([.035,.111,.199])
        # Soft pad divisions, on the skin itself, no separate toe objects.
        toe=fade(601,633,yy)
        ix=np.where(x<700,x-459,x-960)
        groove=np.cos(.336*ix)
        c*=1+toe[...,None]*(.146*groove-.218*fade(-.6,-.93,groove))[...,None]
    elif name=='ear':
        # Front and curled rim from the near pinna. The root warms into
        # the same colour as the crown, even on the rear of the ear.
        y=guide([188,177,155,125,94,68,49,42])
        x=guide([367,365,365,374,386,396,402,405])
        half=guide([44,46,49,42,31,19,10,3])
        t=(u-.5)*2
        lining=paint(x+half*np.clip(t*2.26,-1,1),y)
        base=paint(418+52*abs(t),206+40*v+12*t)
        back=mix(base,color('351619'),.28+.63*v)
        c=mix(back,lining,fade(.53,.38,abs(t)))
        c=mix(c,color('301b19'),.93*np.maximum(fade(.333,.46,abs(t))*fade(.69,.5,abs(t)),fade(.76,.98,v)))
        c=mix(base,c,fade(.005,.27,v+.035*np.sin(27*t)))
    elif name=='brush':
        x=guide([896,945,996,1051,1118,1186,1250,1309,1376,1422,1450])
        top=guide([237,230,209,169,138,111,101,89,83,66,48])
        bottom=guide([344,357,382,392,386,358,329,283,203,133,79])
        c=paint(x,top+(bottom-top)*u)
        c=mix(c,paint(1368+29*u,139+40*u),fade(.84,.99,v)*.53)
    else:
        raise ValueError(name)
    # Local unsharp mask, with replicated borders instead of wraparound.
    pad=np.pad(c,((4,4),(4,4),(0,0)),mode='edge')
    avg=(pad[8:,4:-4]+pad[:-8,4:-4]+pad[4:-4,8:]+pad[4:-4,:-8])*.25
    return np.clip((c+.46*(c-avg))*.996+.009,0,1)


def fibre_normals(atlas):
    """Keep the short relief of the coat. Suppress painted shadows, eyelids and UV borders."""
    coarse=atlas.reshape(SIZE,2,SIZE,2,4).mean(axis=(1,3))
    value=coarse[...,:3] @ np.array([.28,.56,.16])
    def blur(h):
        p=np.pad(h,1,mode='edge')
        return (4*h+p[2:,1:-1]+p[:-2,1:-1]+p[1:-1,2:]+p[1:-1,:-2])/8
    dy,dx=np.gradient(value-blur(blur(blur(value))))
    y,x=np.mgrid[:SIZE,:SIZE]
    # Keep the lip line and nose, iris, footpads and bare leather smooth.
    side=fade(0,6,np.minimum.reduce([x,383-x,y,255-y]))
    side*=1-fade(132,90,x)*fade(124,98,y)*fade(51,71,y)
    side*=fade(5,48,y)
    ears=fade(1,6,np.minimum.reduce([x-384,511-x,y,193-y]))
    brush=fade(1,6,np.minimum.reduce([x,383-x,y-256,383-y]))
    cards=fade(384,389,y)*fade(.48,.97,blur(coarse[...,3]))
    strength=3.7*side+2.1*ears+3.25*brush+1.95*cards
    # Both arrays and Blender UVs start at bottom left (+Y tangent).
    slope=np.stack((-dx,-dy),axis=-1)*strength[...,None]
    normal=np.ones_like(coarse)
    normal[...,:2]=.225*np.tanh(slope/.225)
    n=normal[...,:3]
    n[:]=.5+.5*n/np.linalg.norm(n,axis=2,keepdims=True)
    return normal


def bake(directory,name,filename,pixels,colour):
    h,w=pixels.shape[:2]
    image=bpy.data.images.new(name,w,h,alpha=colour)
    if colour:
        image.alpha_mode='STRAIGHT'
    else:
        image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw=str(directory/filename)
    image.file_format='PNG'
    image.save()
    image.pack()
    return image


def build(directory):
    from surface import sockets,trunk_point
    source=load(directory/'coat-concept.png')
    strands=load(directory/'coat-fringes.png')
    assert source.shape[:2]==(1024,1536) and strands.shape[:2]==(1254,1254)
    atlas=np.ones((RES,RES,4),dtype='f')
    islands={}
    v,u=np.mgrid[:512,:768]
    side=study(source,'side',u*.5+.25,v*.5+.25)
    atlas[:512,:768,:3]=side
    for name,x,y,w,h in [('brush',0,256,384,128),('ear',384,0,128,194)]:
        v,u=np.mgrid[:h*2,:w*2]
        u=np.clip((u*.5-5.25)/(w-11),0,1)
        v=np.clip((v*.5-5.25)/(h-11),0,1)
        if name=='brush':
            # Long axis along the tail.
            pixels=fibre_detail(study(source,name,v,u),v,u)
            # The first loop is shared by the tail and the rump. Blend
            # through that loop, preserving colour even as the tail wags.
            coords=np.array([trunk_point(0,j)[2] for j in range(17)])
            xx,yy=(np.interp(v*16,np.arange(17),ch*RES-.5) for ch in coords.T)
            pixels=mix(sample(atlas,xx,yy)[...,:3],pixels,fade(.12,.217,u+.009*np.sin(29*v)))
            islands[name]=(x+5.5,y+5.5,w-11,h-11)
        else:
            pixels=study(source,name,u,v)
            islands[name]=(x+5.5,y+5.5,w-11,h-11)
            # Duplicate the exact colours of the forehead socket in the
            # ear's UV gutter. Match the rim ordering in Skin.socket().
            a,b,c,d=sockets['ear']
            rim=([(b,k) for k in range(c,d)]+[(i,d) for i in range(b,a,-1)]
                +[(a,k) for k in range(d,c,-1)]+[(i,c) for i in range(a,b)])
            offset=(d-c)//2
            ids=np.arange(-len(rim)//2,len(rim)//2+1)
            uv=np.array([trunk_point(*rim[(k+offset)%len(rim)])[2] for k in ids])
            xx,yy=(np.interp(u,.5+ids/len(rim),ch*RES-.5) for ch in uv.T)
            roots=sample(atlas,xx,yy)[...,:3]
            pixels=mix(roots,pixels,fade(.018,.34,v))
        atlas[2*y:2*(y+h),2*x:2*(x+w),:3]=pixels
    # A small crop follows a curved eyelid surface and still blinks with
    # the Eye bones. The outline clips against the surrounding short coat.
    v,u=np.mgrid[:160,:256]*.5-.25
    u,v=(u-5)/117,(v-5)/69
    eye=sample(source,227+78*u,238-47*v)
    top=np.interp(u,[0,.10,.17,.27,.37,.49,.59,.77,.95,1],[233,223,214,204,200,199,202,209,212,213])
    bottom=np.interp(u,[0,.065,.19,.37,.49,.63,.76,.94,1],[231,232,229,230,228,224,217,214,213])
    # Outside the lid use local fur luminance to soften the two corners.
    y=238-47*v
    alpha=fade(-1,1,y-top)*fade(1,-1,y-bottom)*fade(.055,.14,u)*fade(.95,.81,u)
    eye[...,3]=alpha
    atlas[388:548,768:]=eye
    islands['eyes']=(389.5,199.5,117,69)
    # Nose leather. The bridge and chin run into one closed end loop.
    v,u=np.mgrid[:220,:256]*.5-.25
    u,v=np.clip((u-5)/117,0,1),np.clip((v-5)/99,0,1)
    nose=sample(source,159+12*v,240+15*u)
    atlas[548:768,768:,:3]=mix(color('20161a'),nose[...,:3],.55*fade(.89,.42,u))
    islands['nose']=(389.5,279.5,117,99)
    # Each connected ribbon gets its own local colours. The translucent
    # fringe supplies *coverage* and fine fibre contrast, never the light
    # background colour of its swatch. Leave RGB in the transparent gutter
    # to keep bilinear filtering and mip transitions free of white halos.
    patches=[]
    for i,(name,(index,rows,offset)) in enumerate(GROOM.items()):
        patches.append((name,index,i%6*48,384+i//6*64,48,64,rows,None))
    for i,tuft in enumerate(TAIL_GROOM):
        patches.append(('brush'+str(i),tuft[-1],288+i%8*28,384+i//8*64,28,64,None,tuft))
    for i,(name,index,x,y,w,h,rows,tuft) in enumerate(patches):
        islands[name]=(x+3.5,y+3.5,w-7,h-7)
        v,u=np.mgrid[:h*4,:w*4]
        u=(u*.25-3.125)/(w-7)
        v=(v*.25-3.125)/(h-7)
        a,b=np.clip(u,0,1),np.clip(v,0,1)
        if rows:
            pts=np.array([[trunk_point(k,j+side)[2] for side in (-1,0,1)] for k,j in rows])
            tex=sample(pts,a*2,b*3)*RES-.5
            ground=sample(atlas,tex[...,0],tex[...,1])[...,:3]
        else:
            t,angle=sweep(tuft,a*2-1,b)
            around=np.arccos(np.cos(angle))/np.pi
            ground=sample(atlas,10.5+746*t,522.5+234*around)[...,:3]
        # Bend the swatch around the centre of the tuft. Its rounded
        # shoulders and wispy end are less regular than a geometric spike.
        skew=.08*np.sin(i*2.4+4*b)+.075*np.cos(i*3.1)*b
        s=(a-.5+skew*b)*(.94+.23*b)+.5
        if i%2:s=1-s
        t=b*.973+.071*(2*a-1)**2+.033*np.sin(13*s+i)*b
        patch=sample(strands,index%2*627+np.clip(s,0,1)*619+4,index//2*627+np.clip(t,0,1)*598+19)
        edge=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))
        roots=.092+.077*np.cos(22*u+1.7*np.sin(21*u))+.052*np.cos(58*u)
        alpha=patch[...,3]*fade(.006,.069,edge)*fade(roots,roots+.18,v)
        # Staggered guard hairs split each broad swatch progressively,
        # exposing the underlying painted coat between long outer fibres.
        rng=np.random.default_rng(781+i)
        # Stagger the ends of small bundles of guard hairs. Combine
        # overlapping curved tapers with the larger study silhouettes.
        strands_mask=np.zeros_like(a)
        count=8 if tuft else 12
        phase=2*np.pi*rng.random()
        wave=.042*np.sin(phase+5*b)+.037*np.cos(phase+8*b)
        for k in range(count):
            q=(k+.5)/count
            length=.57+.38*rng.random()+.05*np.cos(10*q+phase)
            line=q+wave*b+.108*b*b*np.sin(phase+q*4)
            radius=(.12 if tuft else .093)*rng.uniform(.82,1.21)
            extent=radius*fade(length+.065,length-.51,b)**.65
            blade=fade(extent+.012,extent-.012,abs(a-line))
            strands_mask=np.maximum(strands_mask,blade)
        if tuft:
            alpha=fade(.008,.059,edge)*fade(.09,.35,b)*strands_mask
        else:
            alpha=fade(.08,.9,alpha)*np.maximum(strands_mask,fade(.68,.42,b))
            if name in ('cheek','whisker','sideburn','temple'):
                # Only narrow hair ends reach the silhouette.
                splay=.09*np.sin(5*b+phase)+.05*np.cos(7*b+phase)
                alpha*=fade(.57,.37,abs(a-.5+splay)+.22*b*b+.027*np.sin(13*b+phase))
                alpha*=fade(.04,.28,b+.104*np.sin(44*a+5*b))
            if name=='breast':
                alpha*=fade(.55,.31,abs(a-.5)+.38*b*b)
        tone=patch[...,:3].mean(axis=2)
        high=tone-.5*(np.roll(tone,5,axis=1)+np.roll(tone,-5,axis=1))
        if rows:
            tint=[.98,.74,.72,.94][index]
            swatch=patch[...,:3]*tint
            amount=.46 if name in ("cheek","whisker","sideburn") else .96 if index in (0,3) else .62
            layer=mix(ground,swatch,fade(.18,.72,b)*amount*fade(.05,.36,patch[...,3]))
        else:
            # Local colour survives even on the underside of the moving brush.
            layer=ground*(1+(.057*np.sin(4*s+3*b+i)+.024)*b)[...,None]
        layer*=1+(.90*np.clip(high,-.18,.15)*fade(.18,.44,b)*fade(.1,.6,patch[...,3]))[...,None]
        def down(value):
            return value.reshape(2*h,2,2*w,2,-1).mean(axis=(1,3))
        cover=down(alpha)
        rgb=down(layer*alpha[...,None])/np.maximum(cover,1e-6)
        atlas[2*y:2*(y+h),2*x:2*(x+w),:3]=np.clip(np.where(cover>.02,rgb,down(ground)),0,1)
        atlas[2*y:2*(y+h),2*x:2*(x+w),3]=cover[:,:,0]
    image=bake(directory,'EmberCoat','coat.png',atlas,True)
    relief=bake(directory,'EmberFibreNormal','coat-normal.png',fibre_normals(atlas),False)
    mat=bpy.data.materials.new("EmberCoat")
    nodes=mat.node_tree.nodes
    node=nodes.new('ShaderNodeTexImage')
    node.image=image
    node.location=(-720,290)
    threshold=nodes.new('ShaderNodeMath')
    threshold.operation='GREATER_THAN'
    threshold.inputs[1].default_value=CUTOFF
    threshold.location=(-422,84)
    bsdf=nodes.get('Principled BSDF')
    # A glTF default of 1 is omitted on export. Write an explicit matte value
    # so Creator does not substitute its standard material roughness.
    bsdf.inputs['Roughness'].default_value=.98
    links=mat.node_tree.links
    links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    links.new(node.outputs['Alpha'],threshold.inputs[0])
    links.new(threshold.outputs[0],bsdf.inputs['Alpha'])
    texture=nodes.new('ShaderNodeTexImage')
    texture.image=relief
    texture.location=(-720,-215)
    tangent=nodes.new('ShaderNodeNormalMap')
    tangent.location=(-375,-215)
    links.new(texture.outputs['Color'],tangent.inputs['Color'])
    links.new(tangent.outputs['Normal'],bsdf.inputs['Normal'])
    return mat,islands

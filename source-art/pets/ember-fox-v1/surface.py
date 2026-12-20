"""Connected fox skin. Each socket replaces a patch of the trunk with a limb.
The coordinates next to each cross section are landmarks in coat-concept.png.
"""
from math import sin, cos, pi, tau, sqrt, acos
from mathutils import Vector
from canid import P
from coat import side_uv, SIZE

body,neck,head,pelvis='Ribcage','Neck','Head','Pelvis'


def clamp(x):
    return min(1,max(0,x))


def weight(a,b,t):
    return {a:1-t,b:t}


def blend(a,b,t):
    a={a:1} if isinstance(a,str) else a
    b={b:1} if isinstance(b,str) else b
    return {k:(1-t)*a.get(k,0)+t*b.get(k,0) for k in a.keys()|b.keys()}


# Back, underside (distance forward and height), width, skin,
# then corresponding dorsal and ventral points in the study.
rows=[
 (-.502,.642,-.502,.437,.103,'Tail0',911,241,918,370),
 (-.474,.677,-.472,.364,.141,weight(pelvis,'Tail0',.42),903,226,917,420),
 (-.436,.702,-.433,.334,.171,pelvis,891,219,916,441),
 (-.367,.724,-.371,.325,.192,pelvis,860,213,877,449),
 (-.285,.729,-.295,.329,.209,pelvis,814,204,838,446),
 (-.197,.717,-.205,.356,.197,weight(pelvis,body,.08),769,205,794,406),
 (-.118,.697,-.119,.393,.169,weight(pelvis,body,.22),727,214,752,386),
 (-.051,.686,-.052,.382,.152,weight(pelvis,body,.37),692,222,702,400),
 (.025,.684,.025,.351,.15,weight(pelvis,body,.68),650,232,655,434),
 (.103,.695,.113,.321,.166,weight(pelvis,body,.9),602,239,586,451),
 (.161,.711,.173,.305,.181,body,566,242,550,463),
 (.208,.731,.236,.294,.197,body,534,239,514,475),
 (.247,.755,.309,.282,.207,weight(body,neck,.13),508,231,468,480),
 (.279,.787,.425,.263,.208,weight(body,neck,.29),480,221,409,472),
 (.302,.83,.534,.335,.224,weight(body,neck,.49),451,207,339,448),
 (.325,.883,.608,.44,.225,weight(body,neck,.76),423,200,293,400),
 (.352,.933,.595,.543,.209,weight(neck,head,.4),398,191,269,345),
 (.39,.966,.573,.592,.222,weight(neck,head,.78),372,175,258,309),
 (.445,.994,.574,.611,.24,head,345,151,255,293),
 (.501,1.0,.597,.62,.243,head,313,135,248,291),
 (.561,.987,.625,.625,.226,head,277,141,238,291),
 (.61,.962,.655,.633,.2,head,251,155,228,291),
 (.648,.925,.688,.641,.17,head,229,171,219,291),
 (.682,.883,.716,.646,.138,head,215,188,212,291),
 (.711,.837,.74,.647,.114,head,206,213,202,291),
 (.746,.799,.765,.648,.101,head,203,225,196,291),
 (.784,.778,.793,.649,.092,head,191,234,189,291),
 (.818,.772,.819,.655,.08,head,180,239,180,289),
 (.841,.769,.841,.664,.067,head,165,244,170,281),
 (.85,.771,.845,.681,.048,head,162,245,162,281),
 (.857,.773,.856,.712,.048,head,157,245,157,268),
 (.873,.775,.869,.714,.047,head,154,245,154,263),
 (.889,.767,.881,.725,.034,head,151,245,151,263),
 (.892,.759,.891,.739,.014,head,149,245,149,263),
]
# start/end cross-section and arc intervals, in half circles of 16 edges.
sockets={'rear':(2,6,7,13),'front':(9,13,7,13),'ear':(16,20,1,5)}


def trunk_point(i,j):
    f,z,g,h,r,skin,x,y,s,b=rows[i]
    a=j*pi/16
    t=(1-cos(a))*.5
    lateral=r*sin(a)
    forward=f+(g-f)*t
    height=z+(h-z)*t
    # Full cheeks taper into two short, round whisker pads and a small chin.
    if 15<=i<=23:
        spread=(0,.019,.04,.034,.013,.007,.002,0,0)[i-15]*sin(a)**4
        lateral+=spread
        forward-=spread*1.78
        height-=.022*clamp(spread/.045)*clamp((j-8)/3)
    if 23<=i<=29:
        lateral*=1+.089*sin(pi*t)**3-.14*t**4
    if i>=30:
        lateral*=1.2-.62*t
    # The cheek is shallower than the eye socket in the drawing.
    # Pin a middle landmark at the eye instead of stretching it to the chin.
    u=x+(s-x)*t
    v=y+(b-y)*t
    if 14<=i<=28:
        mx,my=[(465,321),(448,294),(425,265),(393,252),(358,245),
               (337,232),(314,222),(290,215),(268,213),(246,218),
               (232,232),(213,246),(195,254),(181,259),(168,258)][i-14]
        u+=(mx-(x+s)*.5)*sin(a)**2
        v+=(my-(y+b)*.5)*sin(a)**2
        if 16<=i<=21:
            # The cheek marking runs back under the eye in a gentle arc.
            v+=(226+clamp((j-7)/4)*47-v)*clamp((j-6)/2)*clamp((15-j)/4)*clamp((i-16)/2)
    if i<16:
        # Project continuously through the shoulder and hind-leg openings.
        # The bib turns down the centre of the chest, not across the throat.
        q=clamp((.68-height)/.20)*clamp((forward-.24)/.22)
        xchest=355+abs(lateral)*310+(.47-forward)*110
        px=649-601*forward
        py=646-601*height
        if forward<-.08:
            px+=clamp((.58-height)/.24)*37
            px=min(px,923)
        if i<3:
            # Turn the end of the flank into the brush along its actual
            # cross section. Avoid collapsing the last rings onto one pixel.
            blend=(1.,.62,.19)[i]
            px+=(x+(s-x)*t-px)*blend
            py+=(y+(b-y)*t-py)*blend
        px+=(xchest-px)*q
        py+=(650-602*height-py)*q
        mix=clamp((.82-height)/.15)
        u+=(px-u)*mix
        v+=(py-v)*mix
        if 5<=i<=10:v=min(v,385+79*clamp((forward+.07)/.24)+38*clamp((-forward-.115)/.078))
    if 12<=i<=17 and j>=7:
        # The bib sweeps around the front. Use distinct side landmarks
        # across successive rings so the outside arc never folds back
        # onto the same lock of hair on the portrait.
        outer,inner=[(486,422),(457,379),(428,330),(390,305),
                     (397,293),(387,283)][i-12]
        u0=inner+(outer-inner)*sin(a)
        v0=307+(.585-height)*520
        q=clamp((j-6)/3)*clamp((.736-height)/.13)
        u+=(u0-u)*q
        v+=(v0-v)*q
    if 21<=i<=30 and j>=7:
        # The smile is a landmark on the shared jaw. Keep both edges of
        # the lip on the same loops when turning the snout in profile.
        lipz,lipx,lipy=[(.73,281,263),(.719,259,267),(.707,246,270),
                        (.697,232,275),(.687,213,279),(.685,196,280),
                        (.689,180,278.5),(.693,170,275.4),(.697,164,271.6),(.713,157,266)][i-21]
        if i==21:
            u+=(lipx-u)*clamp((j-7)/5)
        elif i<=29:
            # Curve from the rounded pad into the lower lip, then flatten
            # toward the underside. Retreat the chin behind the nose.
            m=clamp((j-6)/5)
            if j<11:
                height+=(lipz-height)*m**2
            else:
                height=lipz+(h-lipz)*sin((j-11)*pi/10)
            if i>=23:
                lateral*=1+.105*clamp((j-6)/3)
                if j==11:lateral*=.994
                if j==12:lateral*=1.022
            forward-=(.016 if i<29 else .008)*clamp((i-26)/2)*clamp((j-10)/6)
            u+=(lipx-u)*clamp((j-6)/4)
            if j>=11:
                v=lipy+(289-lipy)*(j-11)/5
            else:
                start=(205,216,227,237,247,250,251,251)[i-22]
                v=start+(lipy-start)*(j-7)/4
        else:
            u=157+2*clamp((j-7)/7)
            v=252+17*clamp((j-8)/8)
        if i==28:
            lateral*=1-.24*clamp((j-7)/5)
            height+=.002*clamp((j-10)/4)
    if 19<=i<=27 and 9<=j<16:
        # Roll the lower cheek outward under the lip to catch some light.
        lateral+=.018*sin(pi*(i-18)/10)*sin(pi*(j-9)/7)**2
    return P(lateral,forward,height),skin,side_uv(u,v)


class Skin:
    def __init__(self,verts,weights,faces,uvs,islands):
        self.verts,self.weights,self.faces,self.uvs=verts,weights,faces,uvs
        self.islands=islands
        self.grid={}
        self.relax={}
        def hole(i,j,strict=False):
            return any((a<i<b and c<j<d) if strict else (a<=i<b and c<=j<d)
                       for a,b,c,d in sockets.values())
        for i in range(len(rows)):
            for j in range(-15,17):
                if hole(i,abs(j),True):
                    continue
                p,skin,uv=trunk_point(i,abs(j))
                if j<0:p.x*=-1
                self.grid[i,j]=self.vertex(p,skin,uv)
        for i in range(len(rows)-1):
            for j in range(-16,16):
                if not hole(i,min(abs(j),abs(j+1))):
                    q=[self.node(k,l) for k,l in ((i,j),(i,j+1),(i+1,j+1),(i+1,j))]
                    if i>=30:
                        q=[(item[0],self.tile('nose',abs(l)/16,(k-30)/3))
                           for item,(k,l) in zip(q,((i,j),(i,j+1),(i+1,j+1),(i+1,j)))]
                    self.face(q)
        # Rounded nose tip. Triangulate as a fan to a real centre.
        center=self.vertex(P(0,.894,.75),head,self.tile('nose',.51,1))
        for j in range(-16,16):
            self.face([center,*[(self.node(len(rows)-1,k)[0],self.tile('nose',abs(k)/16,1)) for k in (j,j+1)]])
        for sign,label in ((1,'R'),(-1,'L')):
            self.ear(sign,label)
            for fore in (True,False):self.leg(sign,label,fore)
        self.smooth()

    def tile(self,name,u,v):
        x,y,w,h=self.islands[name]
        return (x+w*u)/SIZE,(y+h*v)/SIZE

    def node(self,i,j):
        return self.grid[i,(j+15)%32-15]

    def vertex(self,p,skin,uv):
        index=len(self.verts)
        self.verts.append(p)
        self.weights.append({skin:1} if isinstance(skin,str) else skin)
        return index,uv

    def face(self,items):
        indices,uv=zip(*items)
        self.faces.append(indices)
        self.uvs.append(uv)

    def stitch(self,base,ring):
        n=len(ring)
        assert len(base)==n
        for j in range(n):
            self.face([base[j-1],base[j],ring[j],ring[j-1]])

    def socket(self,name,sign):
        a,b,c,d=sockets[name]
        rim=([(b,k) for k in range(c,d)]+[(i,d) for i in range(b,a,-1)]
            +[(a,k) for k in range(d,c,-1)]+[(i,c) for i in range(a,b)])
        k=(d-c)//2
        rim=rim[k:]+rim[:k]
        if name!='ear':rim=rim[:1]+rim[:0:-1]
        return [self.node(i,sign*j) for i,j in rim]

    def smooth(self):
        # Relax the corners of the sockets only. Use the same interpolation
        # for bone influences to avoid a rigid shelf at the hip on long strides.
        adj={i:set() for i in self.relax}
        for face in self.faces:
            for a,b in zip(face,face[1:]+face[:1]):
                if a in adj:adj[a].add(b)
                if b in adj:adj[b].add(a)
        for _ in range(3):
            moves={}
            for i,t in self.relax.items():
                neighbours=sorted(adj[i])
                center=sum((self.verts[j] for j in neighbours),Vector())/len(neighbours)
                moves[i]=self.verts[i].lerp(center,t)
                if not _:
                    w={}
                    for j in neighbours:
                        for k,v in self.weights[j].items():
                            w[k]=w.get(k,0)+v/len(neighbours)
                    mixed=blend(self.weights[i],w,t*.7)
                    keep=sorted(mixed,key=lambda k:(-mixed[k],k))[:4]
                    total=sum(mixed[k] for k in keep)
                    self.weights[i]={k:mixed[k]/total for k in keep}
            for i,p in moves.items():self.verts[i]=p

    def ear(self,sign,label):
        ear='Ear.'+label
        base=self.socket('ear',sign)
        n=len(base)
        for idx,_ in base:self.relax[idx]=.4
        # The outer rim rolls forward around a shallow concha. Rotate the
        # opening outwards, for a readable lining even at the side.
        rings=[(.143,.47,.932,.111,.069,.08),(.154,.464,.973,.105,.067,.45),
               (.176,.452,1.024,.094,.055,.84),(.192,.438,1.078,.066,.043,1),
               (.206,.42,1.126,.041,.029,1),(.213,.409,1.156,.019,.017,1),
               (.214,.405,1.166,.006,.006,1)]
        for i,(x,f,z,rx,rf,amount) in enumerate(rings):
            def uv(j,k):
                return self.tile('ear',.5+j/n,k/len(rings))
            ring=[]
            for j in range(n):
                a=tau*j/n
                width=rx*sin(a)
                depth=rf*(cos(a)-.62*max(0,cos(a))**5)
                p=P(sign*(x+.847*width+.532*depth),f+.847*depth-.532*width,
                    z-rx*.42*sin(a))
                item=self.vertex(p,weight(head,ear,amount),uv(j,i+1))
                ring.append(item)
                if i<2:self.relax[item[0]]=(.39,.13)[i]
            for j in range(-n//2,n//2):
                self.face([(r[l][0],uv(l,k)) for r,l,k in
                           ((base,j,i),(base,j+1,i),(ring,j+1,i+1),(ring,j,i+1))])
            base=ring
        self.face(base)

    def leg(self,sign,label,fore):
        upper=('Fore' if fore else 'Hind')+'.'+label
        lower,hock,paw=upper+'.Shin',upper+'.Hock',upper+'.Foot'
        base=self.socket('front' if fore else 'rear',sign)
        n=len(base)
        x,anchor=(.118,.314) if fore else (.122,-.325)
        shoulder='Scapula.'+label
        for j,(idx,_) in enumerate(base):
            self.relax[idx]=.46
            influence=(1+sin(tau*j/n))*.5
            self.weights[idx]=blend(self.weights[idx],shoulder if fore else upper,.06+.15*influence)
        # Forward, height, radii, height offset on lateral side, weights,
        # study centre, width and rise of the projected lateral contour.
        if fore:
            rows=[
              (.252,.416,.098,.126,.092,weight(shoulder,upper,.51),502,388,53,63),
              (.232,.375,.082,.104,.058,upper,502,422,45,40),
              (.208,.33,.062,.073,.019,weight(upper,lower,.33),504,465,36,17),
              (.237,.266,.048,.052,0,lower,501,500,26,0),
              (.274,.19,.038,.042,0,lower,486,544,17,0),
              (.305,.129,.034,.037,0,lower,476,581,16,0),
              (.314,.098,.034,.037,0,weight(lower,paw,.34),465,604,16,0)]
        else:
            rows=[
              (-.266,.443,.105,.16,.079,weight(pelvis,upper,.53),843,349,79,66),
              (-.237,.387,.097,.146,.044,weight(pelvis,upper,.87),837,393,70,36),
              (-.207,.34,.086,.115,.017,weight(upper,lower,.24),839,426,64,19),
              (-.223,.296,.076,.094,0,weight(upper,lower,.72),852,450,59,4),
              (-.274,.245,.059,.077,0,lower,890,474,52,0),
              (-.334,.197,.045,.06,0,weight(lower,hock,.24),932,495,36,0),
              (-.35,.166,.037,.042,0,weight(lower,hock,.79),946,517,23,0),
              (-.343,.127,.033,.036,0,hock,955,568,18,0),
              (-.327,.093,.034,.038,0,weight(hock,paw,.35),963,604,17,0)]
        px=459 if fore else 960
        rows.extend([
            (anchor+.009,.079,.039,.048,0,weight(lower if fore else hock,paw,.84),px,612,20,0),
            (anchor+.032,.064,.049,.071,0,paw,px-4,622,27,0),
            (anchor+.04,.043,.056,.082,0,paw,px-7,634,32,0),
            (anchor+.041,.019,.054,.08,0,paw,px-8,643,31,0),
            (anchor+.039,.003,.046,.067,0,paw,px-7,651,28,0)])
        for i,(f,z,rx,rf,slope,skin,u,v,w,dy) in enumerate(rows):
            ring=[]
            for j in range(n):
                a=tau*j/n
                # Three rounded toes share the sole and instep. Scallop
                # only the last loops, retaining a level contact surface.
                front=max(0,cos(a))
                groove=1 if j in (1,n-1) else 0
                pad=1 if j in (0,2,n-2) else 0
                strength=(.38,1.,.92,.48)[i-len(rows)+4] if i>=len(rows)-4 else 0
                toe=strength*front*(.005*pad-.009*groove)+.016*strength*front*sin(a)**2
                forward=f+rf*cos(a)+toe
                height=z+slope*sin(a)
                if z>.01:height+=strength*front*(.004*pad-.006*groove)
                p=P(sign*(x+rx*sin(a)*(1+strength*front*.19)),forward,height)
                sx,sy=u-w*cos(a),v-dy*sin(a)
                if i<3:
                    q=(.82,.48,.17)[i]
                    target=649-601*forward+(0 if fore else 37*clamp((.58-height)/.24))
                    sx+=q*(target-sx)
                    sy+=q*(646-601*height-sy)
                if i>=len(rows)-5:
                    sx=px+29*sin(a)
                item=self.vertex(p,skin,side_uv(sx,sy))
                ring.append(item)
                if i<2:self.relax[item[0]]=(.35,.14)[i]
            self.stitch(base,ring)
            base=ring
        center=self.vertex(P(sign*x,anchor+.04,.002),paw,side_uv(px,652))
        for j in range(n):self.face([base[j-1],base[j],center])

    def eye(self,f,z,sign):
        # Barycentric surface lookup also works across non-parallel sections.
        query=Vector((-f,z))
        for i in range(20,26):
            for j in range(0,12):
                ids=[self.node(k,sign*l)[0] for k,l in ((i,j),(i,j+1),(i+1,j+1),(i+1,j))]
                for a,b,c in ((0,1,2),(2,3,0)):
                    p,q,r=(self.verts[ids[k]] for k in (a,b,c))
                    u,v,d=(q-p).yz,(r-p).yz,query-p.yz
                    det=u.cross(v)
                    if abs(det)<1e-9:continue
                    w1,w2=d.cross(v)/det,u.cross(d)/det
                    if min(w1,w2,1-w1-w2)>=-.00001:
                        return p+(q-p)*w1+(r-p)*w2
        # Transparent corners of the rectangular eyelid atlas lie above the brow.
        if z<.822:raise ValueError((f,z,sign))
        return self.eye(f-.007,z-.005,sign)

    def tail(self,tail_point,tail_skin):
        n=20
        # One shared base. Offset the natural tail seam behind the hips.
        def tex(t,j,count):
            angle=abs(2*j/count-1)
            return self.tile('brush',t,angle)
        base=[self.node(0,j-16) for j in range(32)]
        for i in range(1,16):
            t=.12+.88*i/15
            ring=[]
            for j in range(n):
                p,k=tail_point(t,(j/n-.5)*tau)
                ring.append(self.vertex(p,tail_skin(k),tex(t,j,n)))
            if i==1:
                # Bridge the 32 flank samples to the lower-detail brush.
                a=b=0
                while a<32 or b<n:
                    if (a+.5)/32<(b+.5)/n:
                        self.face([(base[k%32][0],tex(.12,k,32)) for k in (a,a+1)]+[ring[b%n]])
                        a+=1
                    else:
                        self.face([(base[a%32][0],tex(.12,a,32)),ring[b%n],ring[(b+1)%n]])
                        b+=1
            else:self.stitch(base,ring)
            base=ring
        self.face(base)

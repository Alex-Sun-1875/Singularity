"""Outfit, boots and fingers. All shapes are built in rig space."""
from mesh import *
from scipy.interpolate import PchipInterpolator

def torso(x,h,z):
    return by_height(h,[(1010,1),(1110,2),(1220,3),(1360,4)])

def lower(x,h,z):
    a=57 if x>0 else 62
    if h<220:return mix(a+2,a+3,smooth((z-7)/94)*smooth((147-h)/108))
    return by_height(h,[(216,a+2),(276,a+1),(492,a+1),(610,a),(931,a),(1031,1)])

def arm(side):
    b=8 if side>0 else 33
    return lambda x,h,z:by_height(abs(x),[(116,4),(168,b-1),(241,b),(399,b),
                                          (506,b+1),(675,b+1),(720,b+2)])

def fastener(m,center,rx,ry,wt,tile=5):
    m.oval(center,(rx,ry,max(2.5,rx*.32)),wt,tile,9,5)

def coat(m):
    tunic=m[3]; belt=m[4]; sash=m[5]
    # Double-breasted coat, split tail panels and a flared skirt.
    rows=[(902,214,163,-41,0),(916,211,161,-41,0),(962,202,152,-39,0),
      (1034,178,137,-25,0),(1093,145,117,-17,0),(1130,137,111,-12,0),
      (1190,135,103,-9,0),(1232,138,104,-8,0),(1280,144,111,-8,0),
      (1341,163,123,-8,0),(1392,181,133,-10,0),(1432,198,140,-19,0),
      (1480,198,123,-30,0),(1514,186,110,-40,0),(1544,126,85,-42,0),
      (1566,89,76,-43,0),(1572,45,48,-42,0)]
    cut=PchipInterpolator([r[0] for r in rows],[r[1:4] for r in rows])
    def front(x,h):
        w,d,z=cut(h)
        return z+d*sqrt(max(0,1-(x/w)**2))
    def drape(p,a,t):
        x,h,z=p
        hem=clamp((1100-h)/200)
        return x+hem*5*sin(8*a),h+hem*(73*gauss(a/.28)-57*gauss((abs(a)-2.4)/.7)+30*gauss((abs(a)-1.54)/.33)),z+hem*6*sin(9*a)
    def skirt(x,y,z):
        if y>=1070:return torso(x,y,z)
        w=.81*smooth((1070-y)/154)*smooth((abs(x)-15)/96)
        return mix(1,57 if x>0 else 62,w)
    tunic.lathe(rows,skirt,0,36,drape)
    for h,tile,d in [(899,5,5),(906,9,19),(927,15,4)]:
        tunic.lathe([(h+k,217-(h+k-900)*.20,166-(h+k-900)*.15,-41,0) for k in (0,d)],skirt,tile,36,drape)
    # Inset shirt, folded lapel and edge piping on the overlap.
    def ribbon(obj,line,width,tile,offset,wt=torso,samples=5):
        def point(u,v,i,j):
            x,h=line[j]; x+=(u-.5)*width[j]
            return x,h,front(x,h)+offset+1.75*sin(pi*u)
        obj.grid(samples,len(line)-1,point,wt,tile)
    hs=[1330,1360,1390,1420,1440,1460,1480,1500,1520,1540,1554]
    ribbon(tunic,[(0,h) for h in hs],[4,24,49,78,95,109,125,138,130,124,103],4,4)
    for s in [-1,1]:
        line=[(s*(h-1330)*.335,h) for h in hs]
        ribbon(tunic,line,[6,16,24,28,30,32,36,39,45,46,42],1,8)
        piping=[(x-s*(h-1320)*.084,h,front(x-s*(h-1320)*.084,h)+12) for x,h in line]
        tunic.tube(piping,2.2,torso,5,5)
    for j in range(3):
        h=1394+j*29
        for s in [-1,1]:
            tunic.tube([(s*x,y,front(x,y)+10) for x,y in [(-21,h),(0,h+9),(21,h+19)]],2.8,torso,2,5)
            fastener(tunic,(s*21,h,front(21,h)+8),5,5,torso)
    # Weathered leather bandolier with raised seams.
    diag=[(111-(h-1167)*.635,h) for h in range(1167,1554,13)]
    ribbon(sash,diag,[48]*len(diag),14,22)
    for s in [-1,1]:
        sash.tube([(x+s*22,h,front(x+s*22,h)+23) for x,h in diag],2.5,torso,2,5)
    # Fastened shoulder strap and the raised outer lip of the armhole.
    sash.tube([(-129,1531,16),(-127,1540,-3),(-130,1547,-35),(-126,1538,-76),(-124,1528,-94)],22,4,14,10,(0,1,0),depth=6)
    for j in (10,12,17,21,23):
        x,h=diag[j]
        sash.tube([(x+dx,h+.68*dx,front(x+dx,h+.68*dx)+25) for dx in [-24,0,24]],3.8,torso,15 if j==17 else 5,6)
        if j==17:fastener(sash,(x,h,front(x,h)+27),12,13,torso,10)
    # Continue the cross belt over the back, with a brass slide.
    def backstrap(u,v,i,j):
        h=1160+380*v
        w,d,z=cut(h)
        x=126-260*v+(u-.5)*46
        return x,h,z-d*sqrt(max(0.,1-(x/w)**2))-9
    sash.grid(5,18,backstrap,torso,14,flip=True)
    for t in [.49,.54]:
        sash.tube([backstrap(x,t,0,0) for x in (0,.5,1)],3.5,torso,5,6)
    # Waist wrapping, punched belt holes, cast buckle and a travel pouch.
    for h,w,d,t in [(1103,164,134,6),(1150,154,129,14)]:
        line=[(h-24,w-5,d-5,-13,0),(h-21,w,d,-13,0),(h+21,w,d,-13,0),(h+24,w-5,d-5,-13,0)]
        belt.lathe(line,torso,t,32,lambda p,a,v:(p[0],p[1]+sin(a)*(-23 if t==6 else 4),p[2]))
    # A leather facing under the sash prevents the undercoat showing between layers.
    belt.lathe([(1092,155,125,-12,0),(1141,147,119,-12,0),(1173,144,116,-12,0)],torso,2,28)
    for h in [1127,1173]:
        belt.tube([(-38,h,115),(15,h,120),(47,h,114)],4,torso,5,7)
    for x in [-38,47]:belt.tube([(x,1126,115),(x,1174,115)],4,torso,5,7)
    fastener(belt,(6,1150,120),17,18,torso,15)
    fastener(belt,(6,1150,126),10,11,torso,10)
    for x in [-113,-92,-70,75,99,117]:
        fastener(belt,(x,1151,-11+127*sqrt(1-(x/152)**2)),4,4,torso)
    belt.oval((-150,1077,47),(44,55,37),torso,2,12,7)
    belt.oval((-150,1100,64),(45,32,24),torso,14,12,6)
    fastener(belt,(-150,1085,90),9,10,torso)
    # Draped saffron scarf around the shoulders with sculpted folds.
    for h,w,d,t in [(1514,159,158,6),(1543,134,151,6),(1570,110,127,6)]:
        def scarf(p,a,v):
            x,y,z=p
            return x,y+12*sin(a+.4)-29*gauss((a+.27)/.87)+4*sin(3*a+.2),z
        tunic.lathe([(h-24,w-9,d-16,-32,0),(h-14,w,d,-32,0),(h+2,w+1,d+4,-32,0),
                     (h+17,w-9,d-5,-32,0),(h+23,w-24,d-23,-32,0)],4,t,32,scarf)
    tunic.lathe([(1529,100,89,-25,0),(1542,102,104,-28,0),(1578,90,100,-31,0),(1580,46,55,-35,0)],5,6,30,lambda p,a,v:(p[0],p[1]+13*sin(a+.24),p[2]))
    for offset,i in [(0,5),(5,15)]:
        path=[]
        for a in np.linspace(-1.84,1.84,29):
            x,h,z=scarf((160*sin(a),1503+offset,-32+162*cos(a)),a,0)
            path.append((x,h,z))
        tunic.tube(path,1.9,4,i,5)
    tunic.oval((84,1497,112),(35,36,23),4,15,13,6)
    tunic.oval((84,1497,127),(28,29,12),4,5,12,6)
    tunic.oval((84,1497,138),(13,17,8),4,10,8,4)
    # Pair of long split front panels with narrow embroidered darts.
    for s in [-1,1]:
        def panel(u,v,i,j):
            a=s*(.18+.34*(1-v)+.96*u)
            y=889+209*v+35*abs(2*u-.6)**1.15*(1-v)
            w,d,z=cut(max(902,y))
            return (w+10-17*smooth((v-.76)/.24))*sin(a),y,z+(d+10-17*smooth((v-.76)/.24))*cos(a)
        tunic.grid(9,8,panel,skirt,1,flip=s<0)
        for k in (0,1):
            tunic.tube([panel(k,t,0,0) for t in np.linspace(.01,1,9)],2.3,skirt,15,6)
        for v in (.03,.083):
            tunic.tube([panel(t,v,0,0) for t in np.linspace(0,1,13)],2.25,skirt,5,5)
    # Short folded hood for the equipped headgear slot.
    hood=m[10]
    hood.lathe([(1547,88,90,-55,0),(1582,93,89,-52,0),(1630,111,105,-52,0),(1739,113,155,-34,0),(1815,110,167,-24,0),(1870,72,88,-13,0),(1907,7,8,-32,0)],6,0,28,
      lambda p,a,v:(p[0],p[1]+(1-v)*20*cos(a),p[2]-150*gauss(a/.86)*gauss((v-.49)/.27)))


def limbs(m,s):
    b=8 if s>0 else 33
    wt=arm(s)
    sleeve=m[0];fingers=m[1];guards=m[2]
    def sleeve_tube(obj,vals,tile,center=-67):
        obj.tube([(s*x,1489,center-6*gauss((x-445)/123)) for x,w in vals],
                 [w for x,w in vals],wt,tile,16)
    sleeve_tube(sleeve,[(106,15),(151,72),(187,83),(202,85),(240,78),(277,67),(301,62),
        (351,57),(404,49),(428,47),(443,53),(461,44),(480,49),(501,51),(579,47),(667,34)],7)
    sleeve_tube(sleeve,[(136,25),(154,74),(194,90),(224,88),(248,80),(280,72),(304,63)],1)
    sleeve_tube(sleeve,[(282,69),(287,76),(308,73),(313,62)],9)
    for x in (284,309):sleeve_tube(sleeve,[(x-2,74),(x+2,76)],5)
    for x,w in [(360,59),(385,56),(405,55),(432,54)]:
        sleeve_tube(sleeve,[(x-13,w-7),(x,w),(x+12,w-8)],7)
    # Elbow and wrist guards with overlapping plates and binding straps.
    sleeve_tube(guards,[(488,51),(499,64),(526,60),(612,49),(664,42),(675,34)],2)
    for x,w in [(512,64),(548,61),(583,56),(618,51)]:
        sleeve_tube(guards,[(x-11,w-1),(x-8,w+2),(x+17,w-2),(x+25,w-8)],3)
        sleeve_tube(guards,[(x-9,w+3),(x-4,w+3)],15)
    for x,w in [(494,66),(654,49)]:
        sleeve_tube(guards,[(x-9,w-5),(x-6,w),(x+10,w),(x+13,w-6)],14)
        sleeve_tube(guards,[(x-6,w+1),(x-2,w+1)],5)
        fastener(guards,(s*x,1489,-67+w),8,9,wt)
    # Palm and fingerless glove. Bend each digit around its own phalanges.
    sleeve_tube(guards,[(666,35),(680,43),(695,42),(704,36)],14)
    guards.tube([(s*x,1482,-70) for x in (690,725,766,798,818)],
        [37,33,31,28,20],wt,14,14,depth=[35,52,59,56,46])
    for delta in (3,7,11,15,19):
        j=b+delta
        origin=m.bones[j]
        joints=m.bones[j:j+4]
        axis=unit(joints[1]-origin)
        widths=np.array([13.5,13.8,12.9,12.7,11,11,10,7.8,1.1])*(1.14 if delta==19 else .89 if delta==11 else 1)
        line=[origin-20*axis,origin,lerp(origin,joints[1],.59),joints[1],
              lerp(joints[1],joints[2],.45),joints[2],lerp(joints[2],joints[3],.61),
              lerp(joints[2],joints[3],.87),joints[3]]
        limits=[(np.dot(p-origin,axis),key) for p,key in zip([line[0],origin,line[2],joints[1],line[4],joints[2]],[b+2,j,j,j+1,j+1,j+2])]
        def digit(x,y,z):
            t=np.dot(np.array([x,y,z])-origin,axis)
            for (lo,i),(hi,k) in zip(limits,limits[1:]):
                if t<=hi:return i if i==k else mix(i,k,(t-lo)/(hi-lo))
            return j+2
        sleeve.tube(line[:4],widths[:4]+1.5,digit,14,8)
        fingers.tube(line[2:],widths[2:],digit,None,8,coords=lambda u,v,p:(u,v))
    # Articulated scalloped spaulder on the left.
    if s==1:
        pad=m[12]
        sleeve_tube(pad,[(147,43),(152,87),(165,97),(179,101),(194,98)],3)
        sleeve_tube(pad,[(156,93),(161,98),(165,98)],15)
        for j in range(3):
            x=182+38*j
            def scale(u,v,i,k):
                a=(u-.5)*pi*1.30
                r=109-7*j+6*sin(pi*v)
                return x+v*(59-9*j)+10*sin(pi*v)-17*abs(sin(a))**4,1488+r*cos(a)-4*j-12*v,-66+r*sin(a)
            pad.grid(16,5,scale,wt,3)
            rim=[scale(k/16,1,k,5) for k in range(17)]
            pad.tube(rim,4.5,wt,5,6,front=(1,0,0))
            for k in (2,5,8,11,14):
                p=scale(k/16,.74,k,4)
                pad.oval(p,(4.8,5.2,5.2),wt,5,7,4)

def boots(m,s):
    x=s*93
    leg=m[11];feet=m[8]
    def leg_mesh(obj,rows,tile):
        obj.lathe([(h,r,d,z,x) for h,r,d,z in rows],lower,tile,16)
    leg_mesh(leg,[(420,50,52,-47),(483,57,60,-42),(532,62,66,-37),
        (559,64,74,-32),(581,62,69,-36),(604,70,75,-38),(614,66,73,-39),
        (664,77,83,-42),(763,83,98,-41),(862,87,102,-41),(932,86,101,-43),(992,78,94,-40),(1044,58,82,-32)],8)
    leg_mesh(feet,[(75,56,58,-72),(128,49,57,-67),(160,55,60,-62),(184,51,55,-56),
        (242,56,65,-57),(325,66,73,-52),(400,69,77,-46),(466,66,69,-43),(490,59,62,-42)],2)
    leg_mesh(feet,[(415,72,80,-44),(427,80,87,-44),(475,76,83,-43),(484,62,72,-42)],14)
    for h,w,d,z in [(148,58,65,-63),(240,62,71,-56),(383,75,82,-49),(463,80,89,-43)]:
        leg_mesh(feet,[(h-11,w-3,d-2,z),(h-9,w,d,z),(h+11,w,d,z),(h+14,w-4,d-4,z)],14)
        leg_mesh(feet,[(h+6,w+1,d+2,z),(h+10,w+1,d+2,z)],15)
        fastener(feet,(x+32*s,h,z+d-4),8,9,lower)
    # Greaves have a folded central ridge.
    def greave(u,v,i,j):
        a=(u-.5)*1.58
        return x+(64+14*v)*sin(a),206+181*v+(v*2-1)*18*cos(a*2),-52+(75+12*v)*cos(a)+9*gauss(a/.22)
    feet.grid(10,5,greave,lower,3)
    for i in (0,5,10):
        feet.tube([greave(i/10,v/5,i,v) for v in range(6)],2.5,lower,15,6)
    leg_mesh(feet,[(1,2,3,-3),(1,63,143,-3),(8,68,149,-3),(26,68,149,-3),(33,65,143,-3)],11)
    leg_mesh(feet,[(30,67,146,-3),(43,66,144,-4),(62,65,139,-6),(78,61,114,-24),
                   (99,56,90,-44),(132,50,60,-68),(153,43,47,-70)],2)
    leg_mesh(feet,[(29,68,148,-3),(35,68,148,-3)],15)
    # Continuous toe cap, with the welt following the shape of the instep.
    def toe(u,v,i,j):
        a=(u-.5)*2.09
        radii=[(68,148,-3,34),(67,144,-2,48),(66,141,-4,64),(59,114,-23,80)]
        w,d,z,h=radii[j]
        return x+w*sin(a),h,z+d*cos(a)
    feet.grid(12,3,toe,lower,14)
    feet.tube([toe(k/12,1,k,3) for k in range(13)],2.2,lower,15,6)
    # Close the boot rim and add a tapered knee shield.
    leg_mesh(feet,[(481,73,80,-43),(485,51,53,-43)],2)

def outfit(model):
    coat(model)
    for side in [-1,1]:
        limbs(model,side);boots(model,side)

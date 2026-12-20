"""Facial planes, canthi, orbital folds, ear cartilage and swept locks."""
from mesh import *
from scipy.interpolate import CubicSpline,PchipInterpolator

# crown, temple, zygoma, jaw and throat section planes
rows=np.array([(1590,9,9,-38),(1612,16,13,-19),(1620,23,46,11),(1625,29,69,16),
    (1631,41,75,17),(1643,54,81,10),(1653,60,86,6),(1666,63,89,4),
    (1685,67,94,0),(1705,70,97,-3),(1722,71,99,-6),(1739,70,98,-7),
    (1755,72,103,-7),(1776,73,104,-9),(1800,71,99,-12),(1823,59,83,-14),
    (1845,35,53,-14),(1854,10,18,-14),(1856,1,2,-14)],float)
section=PchipInterpolator(rows[:,0],rows[:,1:])
def mouth(a):return 1669+.9*gauss((a-7)/4.8)+1.8*(min(a,26)/26)**3
def profile(x,y):
    a=abs(x)
    # Lip roll and philtrum, malar pad, brow ridge, nasal bridge and alae.
    h=y-mouth(a)
    lips=(4.0*gauss((h-3.6)/3.1)+4.9*gauss((h+4.1)/3.8)-2.2*gauss(h/1.6))*exp(-(a/23)**4)
    return (lips-2.6*gauss((a-26)/4)*gauss(h/4)-2.9*gauss((h+11)/4)*gauss(x/18)
        +2.6*gauss((y-1641)/9)*gauss(x/25)+1.2*gauss((a-5)/2.8)*gauss((y-1680)/7)
        +2.6*gauss((a-41)/16)*gauss((y-1711)/14)
        -6.8*gauss((a-31)/19)*gauss((y-1732)/10)
        +4.6*gauss((a-27)/21)*gauss((y-1747)/8)
        +11.5*gauss(x/10.2)*gauss((y-1717)/26)
        +14.0*gauss(x/10.8)*gauss((y-1700)/10.8)
        +10.8*gauss((a-11)/5.2)*gauss((y-1696)/5.1)
        -1.6*gauss((a-8)/4)*gauss((y-1693)/2.1))
def plane(x,y):
    r,d,c=section(y)
    a=min(1,abs(x)/r)
    return c+d*sqrt(max(0,1-a*a))*(1+.308*a*a)+profile(x,y)*smooth((1-a)/.08)
def skin(u,v,p):
    x,y,z=p
    return (.5+x/214,.024+.67*clamp((1856-y)/266)) if z>26 and abs(x)<81 else (.84,.396)
def eye_height(t):
    return 1731.1+3.8*t+1.4*sin(pi*t)
def head(model):
    face=model[9]; features=model[6]; eyes=model[7]
    head=6
    levels=[1590,1612,1620,1625,1631,1636,1642,1648,1653,1657,1661,1664,1666,1668,1669.5,1671,1673,1676,1679,1683,1687,1690,1692,1694,1696,1699,1702,1706,1711,1716,1720,1724,1727,1730,1733,1736,1739,1742,1746,1751,1757,1767,1779,1792,1806,1820,1832,1842,1850,1855,1856]
    half=np.r_[np.linspace(0,.42,14),np.linspace(.48,1.5,15),np.linspace(1.64,pi,12)]
    angles=np.r_[-half[:0:-1],half]
    def point(u,v,i,j):
        a=angles[i]; y=levels[j]
        r,d,c=section(y)
        x=r*sin(a)
        z=plane(x,y) if abs(a)<pi/2 else c+d*cos(a)
        # Roll the jaw under the ears, without dragging the facial features.
        y+=smooth((abs(a)-.21)/1.23)*gauss((y-1619)/31)*11
        return (x,y,z)
    face.grid(len(angles)-1,len(levels)-1,point,head,None,True,coords=skin)
    face.lathe([(1495,72,57,-36,0),(1550,64,57,-42,0),(1600,53,50,-35,0),(1645,55,53,-29,0),(1680,62,57,-19,0)],
       lambda x,y,z:by_height(y,[(1515,4),(1570,5),(1650,6)]),None,24,coords=lambda u,v,p:(.91,.49+v*.09))
    def line(points,width,tile=11,front=(0,0,1),depth=None):
        features.tube(points,width,head,tile,6,front=front,depth=depth)
    # The creases are swept over the same facial surface as the skin.
    for side in [-1,1]:
        def eye(t,q):
            x=side*(15+33*t)
            y=eye_height(t)+q*max(.014,sin(pi*t))**.72*((6.4-1.3*t) if q>=0 else 5.7)
            return x,y,plane(x,y)+1.85+2.5*(1-q*q)*sin(pi*t)
        def sclera(u,v,i,j):return eye(u,2*v-1)
        def iris(u,v,p):return (.5+(p[0]-side*31.8)/72,.826-(p[1]-1734.65)/72)
        eyes.grid(18,6,sclera,head,None,flip=side<0,coords=iris)
        for top in (1,-1):
            def lid(u,v,i,j):
                x,y,z=eye(u,top)
                y+=top*v*(.6+4.4*sin(pi*u)**.58)
                return x,y,lerp(z+.21,plane(x,y)-.35,v)+sin(pi*v)*1.03
            face.grid(18,3,lid,head,None,flip=side*top<0,coords=skin)
        ts=np.linspace(0,1,17)
        line([eye(t,1) for t in ts],[.16+1.06*sin(pi*t)**.6 for t in ts],depth=.63)
        fold=[]
        for t in ts:
            x,y,z=eye(t,1)
            y+=2.9+1.9*sin(pi*t)
            fold.append((x,y,plane(x,y)+.55))
        line(fold,[.08+.34*sin(pi*t) for t in ts],12,depth=.38)
        # Tapered brows with a slightly broken outer tip.
        pts=[]; widths=[]
        for t in ts:
            x=side*(10+46*t)
            y=1746.1+6.7*sin(t*2.62)-4*smooth((t-.71)/.29)
            pts.append((x,y,plane(x,y)+.76))
            widths.append(.16+3.15*sin(pi*t)**.42*(1.24-.94*t))
        line(pts,widths,12,depth=1.15)
        # Nostrils.
        line([(side*x,y,plane(x,y)+.38) for x,y in [(4,1692.3),(6,1693.4),(9,1693.5),(11,1692.9),(12,1692.1)]],[.1,.79,1.12,.8,.1],12,depth=.55)
        # Ear bowl and helix.
        face.oval((side*73,1708,0),(15,26,11),head,None,14,9,coords=lambda u,v,p:(.745,.439))
        helix=[(side*x,y,z) for x,y,z in [(74,1688,9),(83,1699,9),(88,1718,7),(86,1728,5),(79,1733,5),(70,1729,7),(68,1722,9)]]
        face.tube(helix,[2,2.7,3,3.6,3.5,3,1.5],head,None,7,coords=lambda u,v,p:(.693,.424))
        if side==1:
            ts=np.linspace(0,2*pi,15)
            features.tube([(79+7*sin(a),1682+10*cos(a),9) for a in ts],1.85,head,5,6)
    xs=np.linspace(-26,26,33)
    line([(x,mouth(abs(x)),plane(x,mouth(abs(x)))+1.08) for x in xs],
         [.17+.7*gauss(x/21) for x in xs],12,depth=.93)

def hair(model,style):
    # Cut four silhouettes around the same cranial section.
    cap=model[0]; locks=cap
    geo=6
    def scalp(u,v,i,j):
        a=2*pi*(u-.5)
        h=1657+123*smooth((cos(a)+.62)/1.52)-9*gauss(a/.24)
        y=lerp(h,1870,v)
        f=sqrt(max(.0005,1-((y-1754)/116)**2))
        return 84*f*sin(a),y,(-11+118*f*cos(a)) if y>1754 or cos(a)>.15 else -11+max(109,118*f)*cos(a)
    cap.grid(32,11,scalp,geo,None,True,coords=lambda u,v,p:(u,.46+.525*v))
    def lock(path,w,direction=(0,0,1),n=10):
        pts=CubicSpline(np.linspace(0,1,len(path)),path)(np.linspace(0,1,n))
        widths=[w*(.24+1.09*sin((.08+t*.9)*pi)**.63)*(1-.99*t*t*t) for t in np.linspace(0,1,n)]
        locks.tube(pts,widths,geo,None,7,direction,depth=np.array(widths)*.52,coords=lambda u,v,p:(.015+.97*u,.025+.409*v))
    short=style=='nero';wave=style=='curly';slick=style=='vergil'
    # Outward swept crown, uneven ends and distinct temple tufts.
    for s in [-1,1]:
        for j in range(6):
            a=.30+j*.205
            lock([(s*(6+j*3),1855,36-13*j),(s*56,1843-j*3,60-j*18),(s*(76+j),1809-4*j,46-j*18),
                  (s*(82+j%2*6),1785-j*10,15-17*j),(s*(96-j*2),1795-j*13,-16-j*17)],13.4,(s,.12,.09))
        for j in range(6):
            a=1.48+.298*j
            h=(1731 if short else 1665)+9*sin(5*j+2*s)
            lock([(s*62*sin(a),1835,-18+84*cos(a)),(s*82*sin(a),1779,-14+120*cos(a)),
                (s*82*sin(a),1734,-17+120*cos(a)),(s*76*sin(a),h+19,-15+109*cos(a)),
                (s*(78 if j%2 else 71)*sin(a),h+7*j,-19+118*cos(a))],16,(s*sin(a),0,cos(a)))
        lock([(s*63,1815,32),(s*73,1770,51),(s*71,1744,42),(s*68,1713,32)],9,(s*.7,0,.6))
    for j in range(8):
        x=(j-3.5)*16
        h=1879-abs(x)*.56+3*sin(j*3)
        lock([(x*.86,1771+abs(x)*.16,88-.008*x*x),(x-12,1831,84-.009*x*x),
            (x+6,h,30),(x+9,h-9,-32),(x*.94+7,h-32,-86),(x*.93-2,h-88,-121)],14.1,(0,1,.24))
    for s in (-1,1):
        for j in range(6):
            z=29-j*19
            lock([(s*36,1851,z+7),(s*67,1824-j*5,z+23),(s*79,1790-j*7,z),
                  (s*85,1769-j*9,z-26),(s*69,1757-j*10,z-46)],10,(s,.24,0),8)
    if slick:
        for s in [-1,1]:
            for k in range(3):
                lock([(s*12,1780+k*11,86),(s*47,1798+k*10,82),(s*72,1814+k*7,37),(s*85,1814,-17),(s*72,1821,-75)],10)
    else:
        for s in [-1,1]:
            for j in range(5):
                sh=23 if short else 0
                x0=(0 if wave else 28)-s*3
                drop=8*j if s==1 and not wave else 6*j
                end=1787-drop+sh+(4 if j%2 else -4)
                dest=s*(70-j*8)+(5 if not wave else 0)
                path=[(x0,1818+j*9,64-j*6),(x0+s*21,1820+j*4,92-j*2),
                      (s*(46-j*5)+7,1813-j*4,102+j*1.6),(dest-s*6,1794-drop*.69+sh*.4,92+j*4),
                      (dest+s*8,end-9,64+j*9)]
                if wave:path[-1]=(dest-s*9,end-5,91+j*5)
                lock(path,15-j*1.05)
    # Fine separated tips run over the masses, avoiding a straight helmet edge.
    for s in (-1,1):
        for j in range(4):
            k=j*13
            lock([(s*24,1847,61-k),(s*(52+j*3),1833-k*.35,69-k),
                  (s*(75+j),1800-k*.6,63-k),(s*(80+j),1760-k*.44,48-k),
                  (s*(87-j*4),1748-k*.74,35-k)],5.4,(s,.25,.34),8)
    if not slick:
        for j in range(4):
            lock([(32,1837,80),(3-j,1831-j*6,104),(-30+j,1813-j*8,113),
                  (-54+5*j,1796-j*9,91+j*6),(-62+j*12,1761-j*5+(18 if short else 0),76+j*11)],7-j*.55)
    if style=='dante':
        # Low knot with loose tapered ends.
        cap.oval((0,1755,-125),(39,36,37),geo,None,14,8,coords=lambda u,v,p:(u,.6+.35*v))
        for j in range(5):
            x=(j-2)*10
            lock([(x,1762,-137),(x-9,1733,-161),(x-19,1685,-160),(x-8,1646+j*4,-157),(x+14,1616+j*7,-168)],14,(0,0,-1))
        for i in range(3):
            h=1732+5*i
            cap.oval((-5,h,-143),(35,4,23),geo,None,13,4,coords=lambda u,v,p:(.34,.22))
    return len(locks.surfaces)-(5 if style=="dante" else 1)

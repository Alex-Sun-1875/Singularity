"""Shape windswept silver hair over the original fitted caps. Coordinates in mm,
in actor space. Arc length and cross section drive the directional dye map."""
from math import sin, cos, pi
import bpy
import numpy as np
from mathutils import Vector


def comb(g, arrays, curly):
    prim = g['meshes'][0]['primitives'][0]
    attrs = prim['attributes']
    cap = arrays[attrs['POSITION']]
    assert set(arrays[attrs['JOINTS_0']][:, 0]) == {6}
    # The original scalp UV is preserved on the top portion of the new atlas.
    arrays[attrs['TEXCOORD_0']][:, 1] *= .70
    x, z, f = cap.T
    t = np.clip((z-1.725)/.126,0,1)
    x *= 1 + (.038 if curly else .073)*t
    if curly:
        z -= .019*t**2
        f -= .006*t
    else:
        z += .005*t
    # Shorten only the loose ends below the nape. Otherwise they intersect
    # the standing collar when the head turns.
    tuck = np.clip((1.698-z)/.064,0,1) * np.clip((-.006-f)/.036,0,1)
    x *= 1-.25*tuck
    f += .025*tuck
    z += .030*tuck
    # Project roots and side locks into the original fitted scalp. Follow
    # the scalp envelope through the taper so no islands float over the ears.
    from mathutils.bvhtree import BVHTree
    surface = BVHTree.FromPolygons((cap*1000).tolist(),
           arrays[prim['indices']].reshape(-1,3).tolist(),all_triangles=True)
    pivot = Vector((0,1755,-12))
    vertices, uv, triangles = [], [], []
    count = 0

    def lock(controls, width, normal, steps=3, thickness=.57, flute=False):
        nonlocal count
        controls = [Vector(v) for v in controls]
        path = controls[:1] + controls + controls[-1:]
        # Allocate more segments to the curled fringe than to side tapers.
        if steps==4 and not (curly and width>9 and normal.z>.85):
            steps=3
        if steps==3 and normal.z<.60:
            steps=2
        segments = (len(controls)-1)*steps
        centers = []
        for i in range(segments+1):
            n = min(i//steps,len(controls)-2)
            a,b,c,d = path[n:n+4]
            u = i/steps-n
            centers.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
        for j,p in enumerate(centers):
            v = (p-pivot).normalized()
            shell = surface.ray_cast(pivot+v*218,-v,158)[0]
            if shell is None:
                continue
            lift=(p-shell).dot(v)
            t = j/segments
            # Keep open curls at the fringe. Merge the ends of the remaining
            # ribbons back into the silhouette to conceal the base mesh.
            fringe = p.z>81 and p.y<1797
            if not fringe and abs(lift)<42:
                target = min(5, width*.27) if p.z>60 else 1
                weight = .62 if p.z>60 else .84
                if width<4:
                    target+=3.3
                if t<.22:
                    target-=9*(1-t/.22)
                if t>.80 and p.z<70:
                    target-=6*(t-.80)/.2
                centers[j]=p+v*((target-lift)*weight)
        for _ in range(2):
            centers[1:-1]=[(a+2*b+c)*.25 for a,b,c in zip(centers,centers[1:],centers[2:])]
        sides = (6 if normal.z>.65 else 5) if width > 6 else 3
        last = None
        for i, center in enumerate(centers):
            tangent = (centers[min(segments,i+1)]-centers[max(0,i-1)]).normalized()
            axis = tangent.cross(normal)
            if axis.length<.04:
                axis = last or tangent.orthogonal()
            axis.normalize()
            if last is not None and axis.dot(last)<0:
                axis = -axis
            last = axis
            out = axis.cross(tangent).normalized()
            t = i/segments
            radius = width*(.014+.986*sin(pi*t**.85)**.97)*(.94 if width>5 else .96)
            start = len(vertices)
            for j in range(sides):
                angle = 2*pi*j/sides + .19*sin(4*t+count)
                v = (center + axis*(radius*cos(angle)) + out*(thickness*radius*sin(angle)))*.001
                # Tuck the ends under the collar and feather the tips at the ears.
                if v.z<-.022 and v.y<1.709:
                    tuck=min(1,(1.709-v.y)/.079)**2
                    v.x*=1-.29*tuck
                    v.z+=tuck*.026
                    v.y+=tuck*.023
                if not curly:
                    # The long cap is flatter over the temples and fuller at the nape.
                    lateral = min(1, max(0,(abs(v.x)-.052)/.032))
                    v.x *= 1-.018*lateral
                    if v.z>0:
                        v.z-=.002*(1-lateral)
                if v.y<1.745 and v.z<0:
                    v.z+=.009
                vertices.append(v)
                u = (.035+.93*(.5-.5*cos(angle)))*.25 + (count%4)*.25
                uv.append((u, .712+.274*t))
                if i:
                    k=(j+1)%sides
                    triangles.extend(((start+j-sides,start+j,start+k),(start+j-sides,start+k,start+k-sides)))
        count += 1
        if flute:
            # Smaller tapered edge locks break up the silhouette and catch grazing light.
            offset = []
            for j,p in enumerate(controls):
                k=j/(len(controls)-1)
                side = (controls[min(len(controls)-1,j+1)]-controls[max(0,j-1)]).cross(normal).normalized()
                offset.append(p+width*sin(k*pi)*(.75*side+.48*normal)+normal*(1.6*sin(k*5)))
            lock(offset,width*.147,normal,steps=2,thickness=.78)
            if normal.z>.24 or normal.y>.43:
                # Split wisps wander independently before rejoining the crest.
                drift=[]
                for j,p in enumerate(controls):
                    k=j/(len(controls)-1)
                    side=(controls[min(len(controls)-1,j+1)]-controls[max(0,j-1)]).cross(normal).normalized()
                    drift.append(p+normal*(width*.55*sin(k*pi)+3.7*sin(5*k))-
                                 side*(width*.68*sin(k*pi)+3.2*sin(6*k+count)))
                lock(drift,1.35,normal,steps=2,thickness=.84)

    # Asymmetric, upswept forelock and the smaller return at the temple.
    front = Vector((0,.24,1)).normalized()
    if curly:
        lock([(30,1782,83),(9,1817,111),(-22,1826,128),(-59,1812,119),(-68,1778,106),(-53,1758,107),(-39,1768,118)],19,front,4,.73,True)
        lock([(18,1784,91),(-2,1801,111),(-30,1804,124),(-44,1787,126),(-27,1772,119),(-35,1755,113)],10,front,4,.64,True)
        lock([(30,1798,89),(13,1836,113),(-15,1844,117),(-58,1836,105),(-85,1816,82),(-80,1792,76)],18,front,4,.65,True)
        lock([(30,1794,88),(49,1811,102),(75,1808,83),(92,1794,64),(102,1811,42)],16,front,4,.65,True)
        lock([(36,1790,84),(52,1790,98),(68,1774,84),(90,1773,68),(99,1789,59)],12,front,4,.72,True)
        lock([(17,1819,95),(38,1843,104),(62,1840,81),(83,1820,60),(96,1826,32)],15,front,4,.70,True)
        lock([(36,1825,74),(20,1856,88),(-13,1864,93),(-37,1858,91),(-76,1849,66),(-87,1850,36)],15,front,3,.72,True)
        lock([(-40,1842,59),(-13,1873,49),(15,1873,47),(45,1853,55),(71,1843,32)],14,Vector((0,.78,.68)),4,.76,True)
        lock([(-20,1860,37),(-54,1865,29),(-77,1849,19),(-94,1844,-9)],10,Vector((-.55,.78,.5)),4,.85)
    else:
        lock([(24,1814,89),(9,1835,100),(-24,1833,115),(-55,1808,104),(-60,1770,93),(-43,1744,86),(-47,1728,81)],16,front,4,.60,True)
        lock([(21,1808,89),(-4,1814,111),(-31,1795,111),(-35,1769,100),(-26,1751,95)],9,front,4,.55,True)
        lock([(26,1824,84),(12,1856,85),(-21,1858,92),(-62,1832,87),(-84,1794,61),(-77,1755,62)],16,front,4,.63,True)
        lock([(18,1821,84),(41,1835,95),(65,1816,92),(81,1798,66),(95,1801,36)],18,front,4,.61,True)
        lock([(21,1803,92),(43,1803,104),(60,1783,95),(79,1751,65),(73,1722,52)],12,front,4,.59,True)
        lock([(14,1841,72),(30,1867,51),(60,1851,41),(80,1826,35),(91,1820,-9)],15,Vector((.55,.74,.5)),3,.66,True)
    if curly:
        lock([(27,1784,86),(7,1802,107),(-12,1797,117),(-16,1785,118),(-11,1776,111)],9,front,4)
        lock([(45,1798,85),(70,1800,86),(96,1802,58),(106,1821,30),(99,1830,17)],6,front,4,.70,True)
        lock([(-33,1836,116),(-67,1825,101),(-93,1795,85),(-94,1768,71),(-77,1757,73)],9,front,4,.68,True)
        lock([(-39,1805,121),(-62,1792,126),(-67,1763,118),(-56,1745,116),(-40,1751,107)],2.6,front,4)
        lock([(28,1824,97),(42,1855,84),(68,1852,42),(87,1859,25)],6,Vector((.25,.78,.6)),4,.74)
    else:
        # Interleaved crown sweeps meet over the part rather than ending
        # independently on the smooth scalp.
        lock([(18,1814,89),(8,1840,100),(-10,1856,94),(-42,1852,80),(-69,1831,58),(-94,1775,22)],14,Vector((-.18,.48,.87)),4,.7,True)
        lock([(21,1822,81),(8,1859,86),(-17,1870,65),(-48,1854,35),(-72,1822,-15)],18,Vector((-.35,.78,.53)),4,.72,True)
        lock([(16,1832,68),(24,1857,86),(48,1855,70),(68,1831,66),(83,1781,62),(78,1740,53)],14,front,4,.69,True)
        lock([(18,1815,90),(32,1819,103),(51,1808,102),(71,1774,80),(72,1727,61)],11,front,4,.62,True)
        lock([(12,1823,93),(3,1832,113),(-22,1822,118),(-47,1791,112),(-51,1755,98),(-36,1729,86)],10,front,4,.6,True)
        lock([(-18,1846,60),(0,1872,56),(24,1879,21),(50,1864,8),(65,1838,-32)],13,Vector((.3,.82,.45)),4,.64,True)
        lock([(3,1824,98),(-25,1821,110),(-57,1795,91),(-84,1764,66),(-77,1716,58),(-65,1697,51)],10,front,4,.65,True)
    for s in (-1,1):
        def side(pts,w,axis,small=False):
            lock([(s*x,z+(1 if s>0 else -1)*3*sin(j*1.75),f) for j,(x,z,f) in enumerate(pts)],w,
                 Vector((s*axis[0],*axis[1:])).normalized(),3,.59,small)
        side([(62,1818,55),(83,1796,71),(86,1761,64),(79,1746,67),(78,1711,57),(68,1696,48)],13,(.83,.06,.6),True)
        if not curly:
            side([(39,1852,41),(66,1838,63),(90,1797,54),(96,1746,17),(81,1691,12)],17,(.94,.2,.43),True)
            side([(63,1828,16),(85,1805,48),(96,1763,27),(95,1717,-9),(86,1671,-22),(76,1650,-4)],15,(.92,.07,.45),True)
        side([(72,1810,40),(89,1782,52),(98,1761,23),(95,1752,-4),(81,1734,-13)],14,(1,0,.2),True)
        side([(57,1845,26),(85,1826,43),(96,1808,11),(94,1792,-22),(79,1782,-59)],16,(.94,.39,0),True)
        side([(81,1790,16),(99,1750,20),(102,1723,-20),(91,1693,-26),(94,1679,-1)],13,(1,0,0),True)
        side([(50,1841,-40),(70,1820,-72),(94,1779,-78),(98,1756,-63),(90,1732,-69)],9,(.82,.11,-.47),True)
        side([(41,1853,-19),(71,1846,-35),(81,1825,-66),(77,1797,-103),(85,1794,-96)],11,(.82,.29,-.42))
        side([(46,1850,-6),(86,1822,-14),(99,1789,-45),(91,1764,-76),(78,1766,-97)],17,(.86,.23,-.42))
        side([(70,1791,-34),(92,1751,-50),(90,1706,-62),(81,1681,-45),(88,1660,-27)],15,(.95,.1,-.37),True)
        side([(84,1745,-29),(85,1713,-48),(82,1680,-41),(75,1654,-19),(81,1640,-15)],11,(1,0,-.2),True)
        side([(57,1770,-87),(78,1732,-95),(78,1693,-81),(58,1658,-72),(72,1624,-50)],13,(.77,.1,-.66),True)
        for j in (0,2):
            a=j*23
            side([(12+a*.42,1856,-37),(16+a,1827,-119+a*.58),(11+a*1.35,1780,-148+a*.65),
                  (28+a*1.15,1744,-151+a*.91),(22+a*1.22,1712,-139+a*.9),(31+a*.85,1695,-115+a*.77)],14,(.02+a*.013,.2,-1))
            side([(a,1760,-118+a*.46),(a+11,1713,-137+a*.58),(a+3,1672,-123+a*.41),
                  (a+10,1631,-99+a*.52),(a+22,1604,-91+a*.73)],14,(.1+a*.009,0,-1))
        if not curly:
            side([(11,1861,67),(20,1872,28),(57,1860,0),(76,1823,-40),(82,1782,-64),(80,1748,-60)],16,(.68,.57,-.38))
            side([(14,1863,62),(44,1853,39),(73,1826,31),(95,1781,-7),(84,1742,-34)],14,(.89,.39,.13))
    mesh = bpy.data.meshes.new('Hand-combed silver waves')
    mesh.from_pydata([(v.x,-v.z,v.y) for v in vertices],[],triangles)
    mesh.update()
    assert not mesh.validate()
    extra = {'POSITION':vertices, 'NORMAL':[(v.normal.x,v.normal.z,-v.normal.y) for v in mesh.vertices],
             'TEXCOORD_0':uv, 'WEIGHTS_0':[[1,0,0,0]]*len(vertices),
             'JOINTS_0':[[6,0,0,0]]*len(vertices),
             'indices':(np.array(triangles).reshape(-1,1)+len(cap))}
    for k,i in [*attrs.items(),('indices',prim['indices'])]:
        arrays[i] = np.vstack((arrays[i], np.asarray(extra[k],dtype=arrays[i].dtype)))
    return len(arrays[prim['indices']])//3, count

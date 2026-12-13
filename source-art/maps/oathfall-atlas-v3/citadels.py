"""Landforms and measured building footprints, in the coordinates of regions.js."""
import math
from PIL import ImageDraw
import numpy as np

# The voids between the plateaux are important. In particular, keep the furnace
# island apart from the miners' town, and the three royal galleries apart.
shelves={
 '4':[
 [(25,290),(110,188),(90,79),(241,42),(360,87),(449,211),(356,344),(234,426),(79,405)],
 [(132,458),(317,405),(535,471),(630,571),(530,632),(170,604)],
 [(404,48),(620,41),(740,120),(871,75),(944,204),(749,297),(675,184),(510,209)],
 [(696,267),(836,244),(898,326),(849,415),(910,512),(818,626),(687,558),(736,437)]],
 '50':[[(18,150),(127,30),(427,35),(504,119),(781,20),(968,194),(906,345),(961,557),(726,642),(428,583),(183,644),(24,507),(101,335)]],
 '51':[
 [(37,122),(115,42),(287,33),(433,97),(361,184),(266,161),(221,219),(192,320),(231,397),(174,454),(233,529),(107,574),(38,456),(61,319)],
 [(147,173),(280,184),(305,245),(279,311),(340,364),(341,417),(259,388),(203,312),(102,282)],
 [(309,499),(433,428),(542,452),(548,556),(451,614),(291,560)],
 [(546,290),(602,216),(704,197),(811,213),(897,335),(777,359),(705,446),(614,437),(547,373)],
 [(678,477),(759,420),(872,468),(916,565),(770,597),(629,553)]],
 '6':[[(20,264),(112,129),(261,55),(420,61),(565,28),(820,46),(938,232),(940,495),(824,615),(389,609),(155,563),(32,476)]],
 '70':[[(29,235),(136,55),(321,33),(386,96),(266,166),(240,275),(175,280),(188,378),(331,448),(438,555),(365,608),(201,575),(48,584)],
       [(637,44),(828,35),(951,208),(924,427),(834,566),(688,547),(592,460),(607,373),(722,323),(686,209)]],
 '71':[[(35,424),(143,411),(213,475),(148,579),(57,594)],[(153,289),(212,244),(289,314),(237,383),(165,375)],
       [(379,112),(443,101),(518,155),(483,217),(409,207)],[(634,156),(732,133),(796,235),(687,277),(643,238)],
       [(353,520),(426,468),(522,504),(515,575),(391,615)],[(731,470),(813,501),(839,571),(730,618),(680,552)]],
 '80':[[(26,298),(102,232),(173,120),(281,38),(317,157),(186,242),(145,383),(73,414)],
       [(199,427),(353,350),(361,452),(453,525),(273,618),(111,603),(97,524)],
       [(353,268),(405,198),(528,179),(567,257),(486,357),(381,330)],
       [(490,52),(581,23),(673,55),(695,121),(587,167),(512,132)],
       [(711,122),(850,88),(965,262),(934,384),(837,365),(788,217)],
       [(595,388),(703,342),(754,450),(922,477),(917,572),(760,595),(611,505)]],
 '81':[[(102,393),(145,350),(278,350),(313,412),(313,482),(272,540),(145,540),(90,491)],
       [(128,158),(180,135),(277,135),(323,178),(323,247),(276,288),(174,288),(128,253)],
       [(133,49),(199,29),(253,54),(243,114),(145,114)],
       [(405,178),(454,139),(463,61),(507,30),(554,30),(595,67),(595,132),(557,151),(593,180),(593,263),(530,302),(453,302),(405,257)],
       [(365,335),(426,310),(492,328),(535,382),(490,436),(403,425),(368,403)],
       [(553,413),(627,382),(690,420),(690,489),(591,528),(548,490)],
       [(719,180),(796,119),(897,133),(944,195),(911,260),(767,279),(719,241)],
       [(808,443),(897,431),(955,507),(918,584),(832,588),(793,527)]]}

def landforms(key,shelf,scale):
    pen=ImageDraw.Draw(shelf)
    for outline in shelves[key]:pen.polygon([scale(*pt) for pt in outline],255)
    if key=='71':
        for x,y,rx,rz in [(907,88,76,65),(156,55,79,48),(518,262,59,47),(647,112,54,46),
                          (624,529,47,51),(303,330,79,60),(819,424,57,42),(359,64,43,29)]:
            pen.ellipse((*scale(x-rx,y-rz),*scale(x+rx,y+rz)),255)
    if key=='81':
        for x,y,rx,rz in [(218,321,69,74),(337,411,73,36),(502,280,66,76),(831,111,94,73),
                          (769,326,52,71),(658,270,63,49),(717,498,72,43)]:
            pen.ellipse((*scale(x-rx,y-rz),*scale(x+rx,y+rz)),255)
    if key=='6':
        for pts in [[(0,339),(128,385),(231,424),(356,458),(469,520),(701,569),(988,529)],
                    [(703,566),(792,448),(833,318),(836,221),(741,122)]]:
            pen.line([scale(*pt) for pt in pts],0,round(shelf.width*.044),joint='curve')
    if key=='4':
        pen.polygon([scale(*p) for p in [(106,445),(230,376),(403,329),(335,476),(208,504)]],0)

# Site order follows the survey, including the small relics in the prison.
fronts={
 '4':'X7 G1 V0 G2 G4 G3 G6 V4 G5 X0',
 '50':'W8 C5 R1 R6 C0 X7 W6 S2 W0 H6',
 '51':'X2 H4 H1 X1 X2 H5 H3 H2 W6 V7',
 '6':'C7 C0 C5 R5 N4 N4 C3 C6 G5 G5',
 '70':'X7 W6 X8 S2 N4 X8 N7 N8 G5',
 '71':'X7 G3 H3 G7 G5 H4 G4 X6 H4 X4',
 '80':'G5 V0 V8 G4 G3 G5 V5 V4 X6 V7',
 '81':'X5 G0 G6 G3 G5 G8 X4 X1 G8 G7',
 '82':'X4 H4 X3 H4 X3'}
# Neighbours describe a working group at a site. None are placed on bridge spans.
districts={
 '4':{'1':'X8 S7 S4','2':'S7 X8','3':'N8 S7','5':'S4 N7 S4','6':'S7 X8','7':'N8 S4','8':'G3 N8','10':'X0 X0','11':'X7 S7','14':'X0 X0'},
 '50':{'1':'W0 W8 W8','2':'W6 W6 S2','3':'R5 R1 W0 R6','4':'W8 W0','7':'C7 N4 C7','8':'X8 S7','9':'W6 N8','13':'W8 W0','14':'W8 S2','21':'H5 W6'},
 '51':{'5':'H1 X1 H3','6':'H1 X0','10':'H1 H1 X0','11':'X2 X0 H4','12':'H7 X1','16':'H5 H5','17':'X0 X0','18':'X0 H1','22':'W6 N8','24':'X0 N8'},
 '6':{'1':'C7 R1 R5 C5','3':'N4 C7 N4','5':'W6 W6 N8','7':'R5 H5 S2 H5','9':'C7 N8','10':'C7 C7','11':'C3 R5 C7','13':'X4 X4 C3','16':'X8 S7','a':'N4 C7'},
 '70':{'1':'S4 X8','2':'W6 N8 W6','3':'X8 X8 X8','4':'S4 X8','5':'X8 N8','12':'X8 S4','13':'X8 X8','14':'N8 N8','15':'S4 S4 N7'},
 '71':{'6':'S7 N8','7':'S7','8':'X7 S7','9':'X6','11':'X4','16':'S7','17':'X7','18':'X6 X6','19':'N8','21':'X7'},
 '80':{'1':'X6 N8','2':'V5 X6','3':'X6 G3','4':'X6','5':'X7 S7','6':'X6 X6','11':'X6','12':'X6 V0','13':'X6 X6','14':'G3 X6'},
 '81':{'7':'X4 X4','8':'X3 X3 N8 N8','9':'X4 X4','10':'X3 N7','15':'X3 X3','16':'X3 X3','17':'X3 X4','18':'X3 N8','19':'X4 X4','20':'X3 X3'},'82':{}}
sizes={'X0':3.9,'X1':4.7,'X2':7.6,'X3':1.95,'X4':3.5,'X5':9.6,'X6':3.2,'X7':6.9,'X8':6.2,
       'N4':6.1,'N7':3.2,'N8':1.64,'S2':3.2,'S4':1.5,'S7':3.8,'H1':2.6,'H4':3.4,'H7':4.2,
       'W0':5.8,'W6':5.3,'W8':3.5,'G3':4.6,'G6':5.3,'G0':10.2,'G7':5.5,'C0':9.4,'C6':9.7}
codes=sorted(set(('W1 W2 R7 R6 D2 N6 '+' '.join(fronts.values())+' '+' '.join(' '.join(row.values()) for row in districts.values())).split()))

def buildings(key,sites,ppm,solid,road,span,walk,sprite):
    """Choose a shoulder on existing rock, rejecting unsupported sills AND overhangs across a route."""
    h,w=solid.shape
    route=np.maximum(road,span)
    # The prison tread is itself a wide terrace. Its survey path stays down the middle.
    prison=key=='82'
    occupied=[]
    def place(i,code,principal,j):
        x,y=sites[i]
        size=sizes.get(code,7.4 if principal else 6.1)
        if prison:size*=.74
        if code=='W8' and i=='1' and key=='50':size=4.3
        radius=size*ppm*.5
        height=2*radius*sprite(code).height/sprite(code).width
        site_gap=(2.3 if prison else 3.3)*ppm
        east=1 if j%2 else -1
        options=[]
        for n in range(1,16 if not prison else 9):
            for a in range(32):
                angle=a*math.pi/16
                dx=math.cos(angle)*n*ppm
                dy=math.sin(angle)*n*ppm
                u,v=round(x+dx),round(y+dy)
                rx,rz=round(radius+.28*ppm),round(.48*radius+.36*ppm)
                if u<rx or u>=w-rx or v<rz or v>=h-rz:continue
                if solid[v,u]<.5*ppm:continue
                footprint=np.s_[v-rz:v+rz+1,u-rx:u+rx+1]
                if solid[footprint].min()<.18*ppm:continue
                if not prison and route[footprint].max()>-.4*ppm:continue
                if any(abs(u-X)<rx+site_gap and -site_gap< v-Y < height*.72+site_gap for X,Y in sites.values()):continue
                # The upright billboard has an oblique projection in the camera.
                # Do not cover a second object's door with its roof.
                if any(abs(X-u)<r+rx and abs(Y-v)<max(z+rz,(height if v>Y else H)*1.13)
                       for X,Y,r,z,H in occupied):continue
                if not prison and not principal and height>ppm*3.5 and route[max(0,v-round(height*.74)):v,u-rx:u+rx].max()>ppm*.55:continue
                # Face the landing from the north. Pair sentinels either side of a front.
                score=math.hypot(dx-(0 if principal else east*ppm*(5+j)),dy+ppm*(4 if principal else 2))
                options.append((score,u,v,rx,rz))
            if options and principal and n>=5:break
        if not options:return
        _,u,v,rx,rz=min(options)
        occupied.append((u,v,rx,rz,height))
        box=np.s_[v-round(.72*rz):v+round(.43*rz),u-round(radius*.8):u+round(radius*.8)]
        walk[box]=False
        return code,u,v,size
    items=[]
    for i,code in zip(sites,fronts[key].split()):
        item=place(i,code,True,0)
        if item:items.append(item)
        else:raise ValueError(f'No safe foundation for {key}/{i} ({code})')
    for i,spec in districts[key].items():
        for j,code in enumerate(spec.split()):
            item=place(i,code,False,j)
            if item:items.append(item)
    # Build inhabited side streets and thick woodland beyond the landmark
    # clusters. The same support and clearance checks apply to every full prop.
    from random import Random
    rng=Random(210+int(key))
    layouts={
        '6':[(u,v,4,3,8,7,'C7 R5 R1 N4 R6 R7') for u,v in [(-70,-3),(-28,-37),(3,-31),
               (30,-25),(-57,13),(-25,15),(31,29),(-35,38),(42,-43)]],
        '50':[(u,v,4,3,6,6,'W0 W2 W2 W0 W1') for u,v in [(-73,-47),(-56,5),(-59,37),(-22,26),
              (20,-41),(48,-28),(56,14),(12,27),(-19,-19)]]+
              [(-79,-29,4,3,8,7,'R7 R6 D2 R1'),(27,-4,4,3,8,8,'C7 R5 R7')],
        '70':[(u,v,5,3,5,5,'X8 S4 X8 N6 X8') for u,v in [(-79,-40),(-56,-48),(-83,-8),
              (-72,14),(-54,33),(24,28),(49,16),(56,-21),(43,-41)]],
        '4':[(u,v,4,3,6,5,'S7 S7 X8 S4 X7') for u,v in [(-72,-35),(-53,-12),(-59,29),(-13,34),
             (0,-48),(37,-32),(43,2),(48,27)]],
        '51':[(u,v,4,3,5,5,'X0 X0 X0') for u,v in [(-86,-46),(-86,18),(-39,-26),(-28,31),
              (18,-19),(35,9),(54,37)]]+[(-68,-46,4,3,7,7,'H5 H3 H7 H5')],
        '71':[(u,v,3,3,6,6,'S7 X7 X6') for u,v in [(-94,30),(-58,-1),(-25,41),(-22,-48),(48,-33),(60,44)]],
        '80':[(u,v,4,3,5,5,'X6 X6 S7 G3') for u,v in [(-74,-18),(-51,39),(-19,-18),(24,11),(54,-27),(58,35)]],
        '81':[(u,v,4,2,11,11,'X3 X4 X3 G3') for u,v in [(-82,26),(-80,-39),(-12,-40),
              (58,-31),(72,36),(4,25)]]}
    for x,z,n,m,s,t,group in layouts.get(key,[]):
        for row in range(m):
            for j in range(n):
                if len(items)>=112:break
                wild=key not in ('6','81')
                dx=rng.uniform(-2,2) if wild else 0
                dz=rng.uniform(-2,2) if wild else 0
                u=round(w/2+ppm*(x+s*j+dx))
                v=round(h/2+ppm*(z+t*row+dz))
                code=rng.choice(group.split())
                size=round(sizes.get(code,6.65)*rng.uniform(.67,.92),2)
                if code[0]=='W':size=max(4,size)
                rx,rz=round(ppm*(.5*size+.41)),round(ppm*(.22*size+.42))
                if u<rx or v<rz or u+rx>=w or v+rz>=h:continue
                if not walk[v,u]:continue
                box=np.s_[v-rz:v+rz+1,u-rx:u+rx+1]
                if solid[box].min()<.44*ppm or route[box].max()>-.62*ppm:continue
                height=ppm*size*sprite(code).height/sprite(code).width
                if any(abs(u-X)<rx+ppm*3 and -ppm*3<v-Y<height*.76+ppm*3 for X,Y in sites.values()):continue
                if any(abs(X-u)<r+rx and abs(Y-v)<max(z2+rz,min(H,height)*.68) for X,Y,r,z2,H in occupied):continue
                items.append((code,u,v,size))
                occupied.append((u,v,rx,rz,height))
                walk[v-round(.7*rz):v+round(.47*rz),u-round(rx*.73):u+round(rx*.73)]=False
    return items



def sat(value):
    return np.clip(value,0,1)


def ravine(key,solid,edge,ppm,rough,field,tile,blank,layer,arena):
    """Rendered below the gameplay floor. Cliffs are projections of the actual terrace outlines."""
    from PIL import Image,ImageEnhance
    h,w=edge.shape
    smoke=field(226)*.45+field(116)*.29+field(58)*.17+field(25)*.1+rough*.018
    if key=='82':
        # Only the bespoke prison panorama has a 1:1 opening for the arena.
        scene=arena.resize((w,h),Image.Resampling.LANCZOS)
    elif key in ('71','81','80'):
        base,low,high={
            '71':((10,14,21),(35,55,69),(147,177,188)),
            '81':((17,10,23),(55,38,64),(166,133,157)),
            '80':((6,13,18),(9,62,60),(54,152,132))}[key]
        scene=Image.new('RGB',(w,h),base)
        layer(scene,low,sat(.54+smoke))
        layer(scene,high,sat(smoke-.03)**1.8*.49)
        layer(scene,tile('basalt-flow'),.08+sat(smoke-.27)*.29)
    elif key in ('6','70'):
        scene=tile('water-v2')
        layer(scene,(10,27,30) if key=='70' else (14,49,63),sat((.91 if key=='70' else .64)+smoke*.076))
        layer(scene,tile('thorn-loam'),sat((smoke+.33+solid/(ppm*17))*.91))
        if key=='70':
            # The eclipse reflected in the central lake. Break up its red
            # rim with the same ripples already painted into the water.
            yy,xx=np.ogrid[:h,:w]
            dx=(xx-w*.496)/ppm+rough*.071
            dz=(yy-h*.415)/ppm*1.43+rough*.041
            radius=np.hypot(dx,dz)
            eclipse=np.exp(-np.abs(radius-14)/3.7)
            layer(scene,(122,22,25),eclipse*sat(.66+smoke*.35))
            layer(scene,(17,10,17),sat((14-radius)/2.7)*.85)
            layer(scene,(211,66,41),eclipse**7*sat(.41+rough*.092))
    else:
        scene=ImageEnhance.Brightness(tile('thorn-loam' if key=='50' else 'basalt-flow')).enhance(.74)
        if key=='51':
            # Lava runs down the gorge between the workshops. A secondary
            # channel winds below the southern road, never around building feet.
            stream=blank()
            pen=ImageDraw.Draw(stream)
            for line,width in [([(555,-10),(492,116),(368,239),(446,342),(399,427),(231,498),(225,715)],9.7),
                               ([(408,351),(503,396),(578,478),(589,571),(803,648),(948,620)],4.7),
                               ([(509,109),(674,155),(824,83),(908,160),(945,334),(889,422),(1000,502)],5.7),
                               ([(5,370),(120,373),(256,319),(374,230)],3.4)]:
                pen.line([(round(x*w/1000),round(y*w/1000)) for x,y in line],255,round(width*ppm),joint='curve')
            from scipy.ndimage import distance_transform_edt
            mask=np.asarray(stream)[::2,::2]>0
            dist=distance_transform_edt(mask)-distance_transform_edt(~mask)
            distance=np.asarray(Image.fromarray(dist.astype('f')*2).resize((w,h),Image.Resampling.BILINEAR))
            lava=np.minimum(distance/ppm+smoke*2+rough*.29,(-solid/ppm-1.8)*.96)
            crust=tile('ember-crust')
            layer(scene,crust,sat(.53+smoke*.56+lava*.12))
            layer(scene,(164,36,7),sat((lava+6)/9)**2*.78)
            heat=sat((lava+1.2)/2.5)
            layer(scene,(255,73,8),heat)
            layer(scene,(255,199,43),sat(heat*1.15+field(27)*.22+rough*.044-.52)*heat)
            layer(scene,crust,sat(field(33)*.61+rough*.092-.19)*heat*.87)
        elif key=='4':
            layer(scene,tile('ember-crust'),sat(smoke*.75+.14))
    # Occlusion and exposed vertical rock only below the lip, never an
    # equidistant luminous outline around every free-standing piece of land.
    if key!='82':
        layer(scene,(5,6,10),sat(1+edge/(ppm*5))*.61)
        drop={'71':7.3,'81':11,'80':4.2,'51':2.9,'4':2.6,'6':1.3,'70':.8,'50':.7}[key]
        face=np.zeros_like(edge)
        for dy in range(2,round(ppm*drop),4):
            face[dy:]=np.maximum(face[dy:],sat(edge[:-dy]/3)*(1-dy/(ppm*drop))**.51)
        blocks=tile('forge-setts' if key in ('6','81') else 'basalt-flow')
        layer(scene,blocks,face)
        layer(scene,(10,9,16),face*.26)
    return scene

def paint(key,sites,ppm,edge,solid,road,span,court,rough,field,palette,tile,blank,layer,channel,arena,buildings):
    from PIL import Image,ImageFilter
    base,lane,plaza,bridge,inlay=palette
    scene=ravine(key,solid,edge,ppm,rough,field,tile,blank,layer,arena)
    land=sat((edge+1)/3)
    layer(scene,tile(base),land)
    # Preserve the direction of the masonry. Change coverage at the crumbling
    # shoulders, not the UVs, so that a moving camera never bends the stones.
    clouds=field(180)*.17+field(61)*.067+rough*.009
    wear={'4':1.6,'50':1.9,'51':1.7,'6':.33,'70':2.05,'71':.42,'80':1.28,'81':.17,'82':0}[key]
    tread=sat((road+rough*wear+ppm*.83)/(ppm*1.48))
    square=sat((court+rough*wear)/(ppm*1.65))
    deck=sat((span+1)/3)*sat((ppm-solid)/ppm)
    accent=0*edge
    trim=blank()
    pen=ImageDraw.Draw(trim)
    if key=='82':
        # The outer and inner retaining rings bracket a dark stone fighting floor.
        tread=sat((edge-ppm*.16)/(.62*ppm))
        square=sat(1-abs(edge-ppm*1.28)/(.7*ppm))
        for site in ('2','4'):
            x,y=sites[site]
            for r in (1.8,2.1,3.7):
                a,b=r*ppm,r*.81*ppm
                pen.ellipse((x-a,y-b,x+a,y+b),outline=180,width=3)
    elif key=='81':
        # The procession goes from the fire chamber to the sanctum and throne.
        # Restrict the fabric to these steps. Towers, outer gardens and the
        # observatory each have their own flagstone floor.
        path=[sites['18'],(round(427*edge.shape[1]/1000),round(318*edge.shape[1]/1000)),sites['8'],sites['9']]
        fabric=blank()
        ImageDraw.Draw(fabric).line(path,255,round(3.8*ppm),joint='curve')
        accent=np.asarray(fabric.filter(ImageFilter.GaussianBlur(.8)),dtype='f')/255*land
        for i in ('7','8','9','18','20'):
            x,y=sites[i]
            for r in (3.35,5.2,5.5):
                a=r*ppm
                pen.ellipse((x-a,y-a,x+a,y+a),outline=169,width=2)
            for j in range(12):
                theta=j*math.pi/6
                pen.polygon([(x+math.sin(theta+d)*r*ppm,y+math.cos(theta+d)*r*ppm)
                         for r,d in ((3.38,0),(4.1,-.13),(5.16,0),(4.1,.13))],outline=178,width=2)
        square*=.69
        square*=sat(1.18+clouds*1.41)
    elif key=='50':
        fields=blank()
        for site,dx,dz,angle in [('1',12,7,.16),('1',-3,-13,.12),('4',14,9,-.2),('3',20,2,.11),
                                  ('14',-12,8,-.21),('14',8,12,-.23),('7',-16,18,.16),('9',-16,-6,-.14)]:
            x,y=sites[site]
            for u in range(-11,11,4):
                ImageDraw.Draw(fields).polygon([(x+(dx+a-b*angle)*ppm,y+(dz+b+a*angle)*ppm)
                    for a,b in [(u,-7),(u+3.65,-7),(u+3.65,7),(u,7)]],255)
        accent=np.asarray(fields,dtype='f')/255*sat(-road/ppm)*sat(solid/(2*ppm))
        square*=.53
    elif key=='6':
        for i in ('13','11','3'):
            x,y=sites[i]
            a=ppm*(4.3 if i=='13' else 3.5)
            ImageDraw.Draw(trim).ellipse((x-a,y-a,x+a,y+a),outline=137,width=2)
            accent[round(y-a):round(y+a),round(x-a):round(x+a)]=.86
        square*=.74
    elif key in ('4','51'):
        # Small seams on the outer ledges. The hot channels stay below the
        # cliffs, clear of the furnaces, with no paint along a road centre.
        accent=sat(clouds*2+sat(1-solid/(ppm*6))*.87-.23)*sat(-road/(2*ppm))*sat(-court/ppm)
        if key=='4':accent*=.53
        if key=='51':square*=.76
    else:
        accent=sat(.28+clouds*2.1)*sat(-road/ppm)*sat(-court/(ppm*2))
        square*=.67
    if key in ('4','6','50','51','70','80'):
        tread*=sat(.8+clouds*.54)
        square*=sat(.86+clouds*.62)
    if key=='70':
        accent*=.44
        tread*=.78
    if key in ('4','51','70','81'):
        # Bridge blocks inherit the local colour and some ground variation.
        deck*=.71
    if key in ('51','4','50'):
        # Neither molten cracks nor standing grain can grow through a floor.
        pad=blank()
        for code,x,y,size in buildings:
            r=ppm*size*.63
            ImageDraw.Draw(pad).rectangle((x-r,y-r*.56,x+r,y+r*.29),fill=255)
        accent*=1-np.asarray(pad.filter(ImageFilter.GaussianBlur(ppm*.27)),dtype='f')/255
    masks=[]
    for name,weight in zip((lane,plaza,bridge,inlay),(tread,square,deck,accent)):
        layer(scene,tile(name),weight*land)
        masks.append(channel(weight))
    # Reserve the offline colour for fine edging and the cliff, retaining
    # native texture detail on every other part of the walk surface.
    gold=np.asarray(trim,dtype='f')/255*land
    if key in ('81','82','6'):
        lip=1.25 if key=='82' else .56
        gold=np.maximum(gold,sat(1-abs(edge-ppm*lip)/2.45)*.63)
        layer(scene,(192,145,88),gold)
    if key in ('71','80','81'):
        rim=sat(1-abs(road-ppm*.19)/3)*deck*.84
        layer(scene,(114,96,84),rim)
        gold+=rim
    cover=channel(sat((edge-1)/5))
    if gold.max()>0:
        from PIL import ImageChops
        touched=channel(sat(gold*12)).filter(ImageFilter.MaxFilter(3))
        cover=ImageChops.subtract(cover,touched.point(lambda x:min(255,x*9)))
    sun={'4':.97,'50':.92,'51':1.04,'6':.91,'70':.98,'71':1.04,'80':1.09,'81':1.13,'82':1.03}[key]
    light=sun+np.clip(clouds,-.33,.29)+tread*.14+square*.07
    if key in ('4','51','70','80'):light+=.07
    return scene,Image.merge('RGBA',masks),cover,np.where(edge<0,1+clouds*.22,light).astype('f')

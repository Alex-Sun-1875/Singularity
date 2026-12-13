"""Site-specific street groups for the five districts on the estuary.
All distances measured from a doorway, in metres. Dry ground and open approaches
are checked against the finished bank before a group can claim its footprint.
"""
import math
import numpy as np
from scipy.ndimage import label
from shorelines import groves

# The market streets have inhabited back rows. Other sites need only working gear.
streets={
 '3':{'2':'N3 N2 N5 W2','3':'N3 R1 D2 R4 R7 N5 D3 W10 R6','4':'R7 R6 D0 W10 N3',
      '8':'N7 G3 S7 G4 N8','10':'N2 N1 H6 W10','11':'H6 N1 D3 S2 N3','12':'N4 N2 N1',
      '14':'N3 N5 W10 D3 N2','16':'B2 N2 N5','18':'R1 S2 W8 W2 R7','s1':'N7 S4 G3 S7 W2',
      's2':'R7 D2 N3 R4 S2','s3':'N5 R4 N3 B2 N5 P5','s4':'N7 W2','s5':'G3 C6 S0',
      's6':'N4 N8 D3','s7':'N1 N5 W10','s8':'W8 W6 R6 S2 W8','s9':'N6 Q8 Q8','s10':'N7 S4'},
 '31':{'A':'N8 N4','B':'N3 N5','C':'N5 N2 B2','D':'N8 W2','E':'N1 N3 N5 N2',
       'G':'B2 W10','J':'N3 N2','L':'N5 W6','N':'G3','O':'H6 B2 N1','Q':'N8 W2',
       'R':'N2 N1','S':'W10 N3 N5','T':'N2 N5'},
 '32':{'A':'N6 W8 R6','B':'S2 W8 W8','C':'D2 N5 Q4 N3 W8 Q8 D2','D':'W8 S2','E':'S4 N7 S7',
       'F':'N6 W1','G':'B2 N1 N5 N3','H':'N5 D2 W10','I':'N2 B2','J':'N6 Q8','K':'N2 N1',
       'L':'W8 B1 Q8','M':'N7 S7 S4','N':'N6 Q8','O':'N6','P':'N5 W8','Q':'N3 Q4 B2 N2',
       'R':'P5 W8 B1','S':'N7 Q8 S4','T':'N1 N5 N3 N2'},
 '33':{'A':'N4 N1 N2 W10','B':'B2 S2 N5 N1','C':'H6 N1 N3 D3 W10','D':'N3 R7 D3 N5 N2 R6',
       'E':'N1 N2 B2','F':'W10 N3 D3 S2 P4','G':'N4 N3 R7 D3 N5 W10','H':'N1 B2 N2',
       'I':'H6 H7 N1 B2','J':'H6 N1 N5 B2','K':'N4 N2','L':'N2 N1','M':'N3 W10 P5 D3',
       'N':'N4 N1 N2 N8','O':'N1 H6 B2 W10','P':'N2 N3 D3 W10','Q':'N4 N8 N2',
       'R':'R7 N3 W10 S2 D3','S':'N1 N3 N5 W10 D3','T':'N4 N1 N2'},
 '34':{'A':'N8 G3','B':'S7 S0','C':'G3 V8 N8 S0','D':'S7 N7','E':'G3 N8 G3 S0',
       'F':'N7 S7','G':'S0 S7','H':'N7 G8','I':'N7 G3 S0 G3 N8','J':'S0 S7','K':'N8 S0 S0',
       'L':'S7 V1','M':'N7 S0','N':'N8 V0','O':'G3 S7','P':'G4 S0','Q':'S0 N8 S7',
       'R':'S7 G4','S':'G8 N7','T':'G3 N8'}
}
widths={'N3':7.1,'N4':7.8,'N1':2.35,'N2':1.46,'N5':3.2,'N6':5.3,'N7':3.1,'N8':1.47,
        'G3':3.5,'G4':4.3,'G8':5.5,'V8':5.2,'C6':7.2,'R1':7.8,'R4':4.8,'R6':6.7,
        'R7':6.8,'D2':6.4,'D3':7.8,'D0':7.2,'H6':5.6,'H7':5,'Q4':5.3,'W2':3.3,'W1':3.6,
        'W6':5.6,'W8':3.3,'S0':1.7,'S2':3.2,'S4':1.9,'S7':3,'B1':1.1,'B2':2.6,'Q8':2.2,
        'P5':1.2,'P4':1,'W10':2.4,'V0':5.7,'V1':4.5}

def dress(key,sites,ppm,plan,rng,solid,road,walk,prop,scatter,lamps):
    h,w=walk.shape
    # Use local bins to keep neighbourhood checks independent of total prop count.
    cells={}
    def keep(x,y,size):
        cells.setdefault((int(x//256),int(y//256)),[]).append((x,y,size))
    for code,x,z,size in plan['props']:
        keep(round(x*ppm+w/2),round(z*ppm+h/2),size)
    def available(x,y,size):
        if not (0<=x<w and 0<=y<h and walk[y,x]):return False
        if solid[y,x]<(.55*size+.4)*ppm or road[y,x]>-(.4*size+.68)*ppm:return False
        if any(abs(x-a)<(.55*size+2.7)*ppm and abs(y-b)<3.8*ppm for a,b in sites.values()):return False
        for i in range(x//256-1,x//256+2):
            for j in range(y//256-1,y//256+2):
                for a,b,m in cells.get((i,j),()):
                    if abs(x-a)<(.50*(size+m)+.4)*ppm and abs(y-b)<(.34*(size+m)+.48)*ppm:return False
        return True

    for site,town in streets[key].items():
        a,b=sites[site]
        # Alternate between the two street fronts. The large buildings set the frontage.
        for n,code in enumerate(town.split()):
            size=widths[code]
            sign=(-1 if n%2==0 else 1)
            reach=5+size*.52
            for j in range(56):
                side=sign if j%4<2 else -sign
                dx=side*(reach+(j//4)*.96+rng.uniform(0,1.7))
                dz=(-3 if j%2==0 else 2)+rng.uniform(-2,1)
                if j>=12:dz+=rng.uniform(-9,7)
                x,y=round(a+dx*ppm),round(b+dz*ppm)
                if not available(x,y,size):continue
                prop(code,x,y,size)
                keep(x,y,size)
                if code in ('N8','N2','N3','N4','N7','R7','H7','D0','D3'):
                    lamps.append((x+round(.32*size*ppm)*side,y+9))
                break

    # Continuous back streets at the port, store rows on the quays, colonnades
    # facing the lowered nave. Traffic and the building entrances stay clear.
    rows={
        '3':[('3',-28,-19,6,8,1,'D2 R7 N3 D3 R1 R6'),('3',-27,-8,5,9,1,'R4 R7 D2 R6 N5'),
             ('3',14,-28,5,1,8,'D3 R7 R1 D2 W10'),('4',-22,12,5,9,1,'R6 D0 R7 N3 R4'),
             ('18',-21,-8,4,9,0,'W8 R7 D2 W2'),('8',-11,-14,4,7,1,'G3 D4 N7 S7')],
        '32':[('A',-5,-9,5,7,0,'D2 W8 R6 D2 W8'),('B',-6,14,4,7,1,'D2 D3 W8 R6'),
              ('C',-19,-13,5,8,0,'N3 R7 D2 R6 D2'),('C',-12,9,4,8,1,'N5 D2 Q4 W8'),
              ('G',-12,-10,5,8,-1,'D3 N5 R6 H6 D2'),('Q',-18,-9,5,9,1,'R7 D2 Q4 N3 R6'),
              ('T',-12,-9,4,8,1,'D3 R7 H6 W10'),('H',-12,9,4,7,-1,'Q4 N5 W8 D2')],
        '33':[('A',-13,-14,4,8,0,'D3 N4 R7 W10'),('D',-12,-16,6,8,1,'D3 D2 N3 R6 R7 N3'),
              ('D',-11,10,5,9,0,'R7 R4 N5 D3 N3'),('E',-14,11,5,7,1,'D3 N3 H6 D3 R6'),
              ('G',-18,11,5,9,0,'D3 R6 N3 R7 N4'),('R',-16,-14,5,9,-1,'H6 R7 D3 D3 R6'),
              ('M',-10,13,4,9,1,'R6 D3 H6 R7'),('N',-15,-11,5,8,1,'N4 D3 H6 W10 N4'),
              ('B',-10,-20,5,1,8,'D3 N3 R7 W10 N5'),('F',-16,-13,4,8,0,'D3 D3 R6 S2'),
              ('G',-18,-9,4,9,0,'N3 D3 R7 H6'),('Q',-20,-13,5,8,0,'N4 D3 W10 D3 H6'),
              ('S',-12,-10,4,6,1,'N5 N3 D3 R7'),('I',-13,-15,4,8,0,'N1 H6 B2 H7'),
              ('T',-21,-2,4,1,6,'S2 W10 D3 N1'),('E',-12,-14,4,7,0,'R7 H6 W10 D3')],
        '34':[(site,side*offset,-extent,7,0,extent/3,'S0 S0 N8 S0 N8 S0 S0')
              for site,offset,extent in [('C',12,19),('E',17,12),('I',18,13),('N',10,14),('O',11,11)]
              for side in (-1,1)]
    }
    for site,dx,dz,count,step,rise,codes in rows.get(key,[]):
        assert count==len(codes.split()),(site,codes)
        a,b=sites[site]
        for j,code in enumerate(codes.split()):
            x=round(a+(dx+j*step)*ppm)
            y=round(b+(dz+j*rise)*ppm)
            size=widths.get(code,5.6)
            if not available(x,y,size):continue
            prop(code,x,y,size)
            keep(x,y,size)
            if code in ('N8','N3','D3','D0','R7'):lamps.append((x+round(.27*size*ppm),y+9))

    for site,dx,dz,radius in groves.get(key,[]):
        a,b=sites[site]
        for j in range(round(radius*3.5)):
            angle=rng.random()*math.tau
            dist=radius*math.sqrt(rng.random())
            x=round(a+ppm*(dx+dist*math.cos(angle)))
            y=round(b+ppm*(dz+dist*.74*math.sin(angle)))
            code=rng.choice(('W2','W2','W0','W0','W1') if key=='3' else
                            ('W1','W0','W0','N6','Q8') if key in ('32','33') else ('W2','T1','T3'))
            size=rng.uniform(2.15,3.35) if code in ('Q8','T1','T3') else rng.uniform(3.8,6.35)
            if not available(x,y,size):continue
            prop(code,x,y,size)
            keep(x,y,size)
            for _ in range(2):
                u,v=x+rng.randint(-39,39),y+rng.randint(-17,12)
                scatter(rng.choice(('E2','T8','T5','T6')),u,v,rng.uniform(.68,1.54),rng.uniform(.54,.86))

    if key=='33':
        # Pairs of bollards mark the lips of the dry docks and the lock mouths.
        for u,v in [(289,111),(289,172),(339,163),(339,112),(371,201),(384,135),
                    (405,201),(429,201),(645,190),(731,222),(772,322),(831,319),
                    (839,452),(876,452),(112,323),(192,180),(461,427),(460,450)]:
            x,y=round(u*w/1000),round(v*w/1000)
            if available(x,y,1.25):prop('N2',x,y,1.25)
    # True moorings. Keep the entire waterline, including stern and bow, off land.
    harbours={'3':['10','11','12','14','16','3'],'31':['A','E','R','T'],
              '32':['G','I','Q','T'],'33':['B','C','G','J','L','O','P','S','T']}
    sea,_=label(solid[::8,::8]<-ppm)
    open_water=set(np.concatenate((sea[0],sea[-1],sea[:,0],sea[:,-1])))-{0}
    for n,site in enumerate(harbours.get(key,[])):
        a,b=sites[site]
        code='H8' if key=='32' or n%3==1 else 'N0'
        size=4.4 if code=='H8' else rng.uniform(9.8,12.8)
        # Search outward from the actual quay. No vessels over bridges or weirs.
        for d in range(5,32):
            placed=False
            for angle in np.linspace(-math.pi,math.pi,44,endpoint=False):
                x=round(a+math.cos(angle)*d*ppm)
                y=round(b+math.sin(angle)*d*ppm)
                if not (size*ppm<x<w-size*ppm and (size+8)*ppm<y<h-7*ppm):continue
                if sea[y//8,x//8] not in open_water:continue
                if max(solid[y,x],road[y,x])>-(size*.54+.3)*ppm:continue
                # A jagged shore is not a signed distance field after erosion.
                # Test bow, keel and stern against the entire wet footprint.
                radius=round(size*ppm*.52+ppm)
                keel=np.s_[y-round(size*ppm*.26)-round(ppm):y+round(ppm)+1,x-radius:x+radius+1]
                if max(solid[keel].max(),road[keel].max())>-ppm*.55:continue
                if any(abs(x-(u*ppm+w/2))<(s+size)*ppm*.56 and abs(y-(v*ppm+h/2))<(s+size)*ppm*.38
                       for c,u,v,s in plan['props'] if c in ('H8','Q3','N0')):continue
                prop(code,x,y,size)
                placed=True
                break
            if placed:break

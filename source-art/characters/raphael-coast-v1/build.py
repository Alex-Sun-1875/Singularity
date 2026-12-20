"""Rebuild all visible geometry from the rig's rest dimensions."""
import sys,json,subprocess
sys.dont_write_bytecode=True
from mesh import *
from portrait import head,hair
from paint import bake

def main():
    if '--mesh-only' not in sys.argv:bake()
    m=Model(DEST/'raphael-polish.glb')
    head(m)
    from tailoring import outfit
    outfit(m)
    triangles=m.write()
    info=DEST/'manifest.json'
    d=json.loads(info.read_text('utf8'))
    d.update(source='source-art/characters/raphael-coast-v1/raphael.blend',
             triangles=triangles,appearanceRevision=LOOK,appearanceReview='source-art/characters/raphael-coast-v1/README.md')
    d['fieldAlbedoScale']={'cloth':3.15,'skin':2.03,'hair':4.25}
    d['runtimeGeometry'].update(revision=LOOK,baseTriangles=triangles,sourceTriangles=triangles)
    d['hairstyle']={'default':'dante','asset':'Coast traveller','binding':'Head','source':d['appearanceReview']}
    styles={'curly':('栗色卷发','额前的短卷与蓬松鬓发'),'dante':('深棕束发','长刘海与低束马尾'),'nero':('墨色短发','轻薄的短发和碎发尾'),'vergil':('棕黑背头','露出额头的后梳发')}
    for h in d['hairstyles']:
        style=h['id']
        a=Model(DEST/('hair-'+style+'.glb'))
        h['edgeLocks']=hair(a,style)
        h['triangles']=h['sourceTriangles']=a.write()
        h['label'],h['description']=styles[style]
        print(style,h['triangles'])
    mats=d['materials']
    old=mats[3]['maps'].copy()
    for i,mat in enumerate(mats):
        if i in (0,2,3,4,5,8,10,11,12):
            mat['maps']=old.copy()
            mat['sourcePBR']['effectiveFactors']={'roughness':1,'metallic':1}
        else:
            if i in (7,9):mat['maps']={'albedo':'../appearance-v3/textures/skin-head.png'}
            if i==1:mat['maps']={'albedo':'../appearance-v3/textures/skin-hands.png'}
            mat['sourcePBR']['effectiveFactors']={'roughness':.38 if i==7 else .78,'metallic':0}
        if i>=13:
            mat.update(alphaClip=False,doubleSided=False)
    subprocess.run(['node','-e',"""const fs=require('node:fs');
const text=fs.readFileSync(0,'utf8');
fs.writeFileSync(process.argv[1], JSON.stringify(JSON.parse(text),null,2)+String.fromCharCode(10))""",str(info)],
        input=json.dumps(d).encode(),check=True)
    print('body',triangles)

if __name__=='__main__':main()

"""Blender offline weapon meshes. Grip and bow flex reuse the existing native authoring pipeline."""
from pathlib import Path
import bpy, os,json,math,runpy,shutil,hashlib,bmesh
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

HERE=Path(__file__).resolve().parent; ROOT=HERE.parents[2];W=ROOT/'source-art/weapons/3d-design-v1';TMP=art_work.directory('veiled-armaments')
OUT=ROOT/'src/cocos/assets/resources/actors/props-native'
old=runpy.run_path(str(W/'build.py')); fn=old['bow_flex'];fn.__globals__['BASE']=TMP
(TMP/'models').mkdir(exist_ok=True)
for f in ('stock-string.json','stock-bow-template.json'):shutil.copyfile(W/f,TMP/f)
def export(name,objs):
    folder=OUT/name;folder.mkdir(exist_ok=True);path=folder/(name+'.fbx')
    old['activate'](objs)
    bpy.ops.export_scene.fbx(filepath=str(path),use_selection=True,object_types={'MESH'},axis_forward='Z',axis_up='Y',bake_space_transform=True,bake_anim=False,use_mesh_modifiers=False,colors_type='NONE',mesh_smooth_type='FACE',path_mode='STRIP')
    mats=list(dict.fromkeys(m.name for o in objs for m in o.data.materials if m))
    for o in objs:o.data.calc_loop_triangles()
    return dict(materials=mats,triangles=sum(len(o.data.loop_triangles)for o in objs),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
def staff(row,mat):
    vertices=[];faces=[];uv=[];N=12;h=row['height'];w=row['width'];gx,gy=row['grip'];fac=row['metresPerPixel']
    for j,(y,l,r) in enumerate(row['profile']):
        cx=((l+r)*.5-gx)*fac;paintRadius=(r-l)*.5
        # Only the palm-width stretch changes section. Keep the projected artwork
        # at the original coordinates rather than cropping the outer filigree.
        t=1-y/h
        k=max(0.,min(1.,(.11-abs(t-.37))/.055));k=k*k*(3-2*k)
        radius=max(.0015,paintRadius*fac)*(1-.17*k)
        for s in range(N):
            c=math.cos(s*math.tau/N);sn=math.sin(s*math.tau/N)
            vertices.append((cx+c*radius,radius*.83*sn,(gy-y)*fac));uv.append((((l+r)*.5+c*paintRadius)/w,1-y/h))
            if j:
                a=(j-1)*N+s;b=(j-1)*N+(s+1)%N;faces.append((a,a+N,b+N,b))
    faces.extend([tuple(range(N)),tuple(range(len(vertices)-1,len(vertices)-N-1,-1))])
    m=bpy.data.meshes.new('InlaidStaff');m.from_pydata(vertices,[],faces);m.update();m.materials.append(mat)
    u=m.uv_layers.new()
    for loop in m.loops:u.data[loop.index].uv=uv[loop.vertex_index]
    for p in m.polygons:p.use_smooth=True
    o=bpy.data.objects.new('InlaidStaff',m);bpy.context.collection.objects.link(o);return o
def stone_faces(row,mat):
    # Low relief on both faces. Outline and UVs share the four painted tips;
    # shoulder, grip and back all use the same solid asset.
    vs=[];fs=[];uv=[]
    for key,corners in row['gemFaces'].items():
        cx=sum(p[0] for p in corners)/4;cy=sum(p[1] for p in corners)/4
        base=.01445 if key=='headStone' else .01105
        for sign in [-1,1]:
            start=len(vs)
            for inset,depth in [(1,base),(.48,base+.0034)]:
                for x,y in corners:
                    p=(cx+(x-cx)*inset,cy+(y-cy)*inset);u,v=old['point'](row,p)
                    vs.append((u,sign*depth,v));uv.append((p[0]/row['width'],1-p[1]/row['height']))
            u,v=old['point'](row,(cx,cy));vs.append((u,sign*(base+.005),v));uv.append((cx/row['width'],1-cy/row['height']))
            for i in range(4):
                n=(i+1)%4
                for face in [(i,n,4+n,4+i),(4+i,4+n,8)]:
                    fs.append(tuple(start+j for j in (face if sign>0 else face[::-1])))
    m=bpy.data.meshes.new('StoneFaces');m.from_pydata(vs,[],fs);m.update();m.materials.append(mat)
    u=m.uv_layers.new()
    for loop in m.loops:u.data[loop.index].uv=uv[loop.vertex_index]
    o=bpy.data.objects.new(row['id']+'_StoneFaces',m);bpy.context.collection.objects.link(o);return o
selected=set(filter(None,os.environ.get('VEILED_BUILD_IDS','').split(',')))
records=json.loads((TMP/'exports.json').read_text()) if selected else {}
for row in json.loads((TMP/'profiles.json').read_text()):
    if selected and row['id'] not in selected:continue
    bpy.ops.wm.read_factory_settings(use_empty=True);name=row['name'];kind=row['kind'];mat=bpy.data.materials.new('Inlay_'+row['id']);mat.use_nodes=True
    if kind=='staff':
        body=staff(row,mat)
        edge='bronze' if row['id']=='DG_A04' else 'steel'
        crown=old['outline'](row,dict(contours=row['contours'],depth=.012,bevel=.0024,name='ElementalCrown',edge=edge),mat)
        pommel=old['outline'](row,dict(contours=row['pommelContours'],depth=.009,bevel=.002,name='Pommel',edge=edge),mat)
        # Join the fittings so the corrected silhouette adds no renderer.
        old['activate']([crown,pommel,stone_faces(row,mat)]);bpy.context.view_layer.objects.active=crown;bpy.ops.object.join()
    else:body=old['outline'](row,dict(contours=row['contours'],depth=.006,bevel=.0019,name='Profile',edge='steel' if kind=='sword' else 'bronze'),mat)
    objs=[body,crown] if kind=='staff' else [body]
    if kind=='bow':objs+=fn(row,body)
    records[name]=export(name,objs)
    if kind=='sword':
        hilt=body.copy();hilt.data=body.data.copy();bpy.context.collection.objects.link(hilt)
        cut=(row['grip'][1]-(row['guardY']-row['height']*.04))*row['metresPerPixel'];bm=bmesh.new();bm.from_mesh(hilt.data);bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(0,0,cut),plane_no=(0,0,1),clear_outer=True,dist=.00001);bm.to_mesh(hilt.data);bm.free();records[name+'-case']=export(name+'-case',[hilt]+old['leather_case'](row))
    print('VEILED',name,records[name],flush=True)
(TMP/'exports.json').write_text(json.dumps(records,indent=2))

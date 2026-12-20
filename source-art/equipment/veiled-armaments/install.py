"""Register exported weapons without changing gameplay identifiers or other equipment."""
from pathlib import Path
import json,hashlib,uuid,subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[2];TMP=art_work.directory('veiled-armaments')
R=ROOT/'src/cocos/assets/resources/actors/props-native'
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,d):
 text=json.dumps(d,ensure_ascii=False,indent=2)+'\n'
 if p.read_text(encoding='utf8')!=text:p.write_bytes(text.encode())
def meta(p,template):
 if p.exists():return
 text=template.read_text(encoding='utf8');uid=str(uuid.uuid5(uuid.NAMESPACE_URL,'sword-and-fire/'+p.relative_to(ROOT).as_posix()))
 p.write_bytes(text.replace(load(template)['uuid'],uid).replace(template.name.split('.')[0],p.name.split('.')[0]).encode())
d=load(R/'manifest.json');props=d['props'];mats={m['runtimeName']:m for p in props.values() for m in p['materials']}
profiles={row['name']:row for row in load(TMP/'profiles.json')}
for name,row in load(TMP/'exports.json').items():
 id=name.removeprefix('veil-').removesuffix('-case').replace('-','_').upper()
 base=name.removesuffix('-case')
 source=ROOT/profiles[base]['source'];sha=hashlib.sha256(source.read_bytes()).hexdigest()
 ms=[dict(runtimeName=m,maps={'albedo':'../props-native/textures/'+base+'-albedo.png'},sourcePBR={'effectiveFactors':{'roughness':.46,'metallic':.2}}) if m.startswith('Inlay_') else mats[m] for m in row['materials']]
 props[name]=dict(id=name,resource='actors/props-native/'+('/'.join([name]*3)),source=source.relative_to(ROOT).as_posix(),sourceSHA256=sha,exportSHA256=row['sha256'],license='Project-authored geometry and generated original item art; bow Draw derived from existing CC0 template.',materials=ms,triangles=row['triangles'])
 if id in ['DG_A03','DG_A04','DG_A05']:props[name]['carryEffect']='court-staff-mist'
 if id in ['DG_A04','DG_A05']:
  props[name]['carryAccent']='actors/props-native/textures/'+name+'-wrap/texture'
  p=R/'textures'/(name+'-wrap.png.meta');meta(p,R/'textures'/(name+'-albedo.png.meta'))
  image=load(p);image['userData']['hasAlpha']=True
  for sub in image['subMetas'].values():sub['userData'].update(wrapModeS='clamp-to-edge',wrapModeT='clamp-to-edge')
  write(p,image)
  profile=profiles[base]
  # In the Raphael hand socket frame, the centre of the curled fingers is
  # about 36mm across and 18mm in front of the old knuckle-centred origin.
  t=.37;y=(1-t)*profile['height']
  a,b=next((a,b) for a,b in zip(profile['profile'],profile['profile'][1:]) if a[0]<=y<=b[0])
  f=(y-a[0])/(b[0]-a[0]);cx=((sum(a[1:])*(1-f)+sum(b[1:])*f)*.5-profile['grip'][0])*profile['metresPerPixel']
  props[name]['heldPosition']=[round(-.036-cx,5),round(-(t-(1-profile['grip'][1]/profile['height']))*profile['length'],5),.018]
 if name==base:
  d['equipmentResources'][id]=name
  meta(R/'textures'/(name+'-albedo.png.meta'),R/'textures/design-w12-albedo.png.meta')
props['veil-l01']['stowedResource']='veil-l01-case';d['equipmentResources']['DG_A01']='design-l01';write(R/'manifest.json',d)
h=R.parent/'raphael/manifest.json'
# The rig manifest uses JS number formatting. Preserve it while adding the new bow calibration.
subprocess.run(['node','-e', "const fs=require('fs'),[h,c]=process.argv.slice(1),d=JSON.parse(fs.readFileSync(h));const bind=d.cocosBinding,items=bind.swordBackCarry.items;bind.bowDrawWeightByItem.DG_A03=JSON.parse(fs.readFileSync(c));for(const [id,ref] of [['DG_A04','W12'],['DG_A05','W14']]){const a=items[ref];items[id]={...a,position:a.position.map((v,i)=>+(v-a.blade[i]*(.855-.57)*1.68).toFixed(6))};}fs.writeFileSync(h,JSON.stringify(d,null,2)+'\\n')",str(h),str(TMP/'models/DG_A03-draw-calibration.json')],check=True)
meta(R/'court-staff-mist.effect.meta',R.parents[1]/'flat2d/terrain-v1/vault-chasm-haze.effect.meta')
ts=ROOT/'src/cocos/assets/scripts/actors/runtime'
meta(ts/'CourtStaffMist.ts.meta',ts/'WeaponMaterials.ts.meta')

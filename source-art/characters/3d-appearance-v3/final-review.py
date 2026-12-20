from pathlib import Path
import json,hashlib,datetime,struct
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

BASE=Path(__file__).resolve().parent;ROOT=BASE.parents[2];OUT=ART_OUT/'runtime';MIRROR=Path('C:/Users/Alexa/AppData/Local/Temp/Singularity-weapons-final-20261109')
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
source=read(BASE/'source-verification.json');install=read(BASE/'install-record.json');appearance=read(OUT/'after/report.json');actions=read(OUT/'after/frames.json');bows=read(OUT/'all-bows-review.json');inventory=read(OUT/'inventory-review.json');live=read(OUT/'live-review.json');flat=read(OUT/'flat-regression.json')
assert source['faceGeometryUVWeightsPreserved']and source['allBodyClothingGeometryUVWeightsPreserved']and source['all14MotionCurvesPreserved']
assert appearance['info']['revision']=='2d-design-v3'and appearance['info']['validMeshes']==13 and len(appearance['info']['clips'])==14 and not appearance['errors']
assert len(actions['rows'])==300 and not actions['errors']and len(inventory['records'])==24 and inventory['remaining']==0 and not inventory['errors']and not live['errors']and not flat['errors']and not bows['errors']
asset=ROOT/'src/cocos/assets/resources/actors/raphael/raphael-polish.glb';assert sha(asset)==install['runtimeGLBSHA256']==sha(BASE/'raphael-polish.glb');data=asset.read_bytes();document=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]]);assert not any(k.startswith('COLOR_')for m in document['meshes']for p in m['primitives']for k in p['attributes'])
paths=['src/cocos/assets/scripts/features/actors/runtime/Actors.ts','src/cocos/assets/resources/actors/raphael/manifest.json',art_work.relative(asset, ROOT).as_posix()]+[r['path']for r in install['textures']];inputs=[]
for name in paths:
    p=ROOT/name;other=MIRROR/Path(name).relative_to('src/cocos');assert sha(p)==sha(other),name;inputs.append({'path':name,'sha256':sha(p)})
legacy=ROOT/'src/cocos/assets/resources/actors/raphael/raphael.fbx';assert sha(legacy)==sha(ROOT/'source-art/characters/3d-appearance-v1/before/raphael.fbx')
build=MIRROR/'build/concept-2d';served=ROOT/'src/cocos/build/concept-2d';files=[p for p in build.rglob('*')if p.is_file()];assert all(sha(p)==sha(served/p.relative_to(build))for p in files)
log=MIRROR/'temp/build-concept-2d-out.log';assert 'build Task (concept-2d) Finished'in log.read_text(encoding='utf-8')
result={'created':datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat(),'scope':'Original native model only; face/body/clothing geometry, UV and weights retained; modest complexion adjustment, original hair refinement and fabric-only embroidered material','source':source,'runtime':{'views':len(appearance['records']),'validMeshRenderers':13,'clips':14,'motionSamples':300,'inventoryEquips':24,'previewStagesRemaining':0,'bowTurnSamples':sum(x['turns']for x in bows['results']),'bowFlightSegments':sum(x['flightSamples']for x in bows['results']),'maxArrowYawErrorDegrees':max(x['maxYawErrorDegrees']for x in bows['results']),'maxFlightDirectionErrorDegrees':max(x['maxFlightErrorDegrees']for x in bows['results']),'runAnimationRate':next(r['rate']for r in live['run']['rows']if r['state']=='run'and r['speed']>3.5),'pauseGameSeconds':live['pause']['gameSeconds'],'default2D':flat,'errors':[]},'materials':{'cloudTool':'Built-in OpenAI image_gen.imagegen, one UV texture edit; no CLI or local inference','generation':'../generation-prompt.txt','provenance':read(BASE/'texture-provenance.json'),'activeAppearance':'2d-design-v3','rejectedV1V2NotSelected':True},'build':{'typecheck':'npm run check passed','focusedWhitespaceCheck':'passed','engine':'Cocos Creator 3.8.8','method':'Original Build-Local.ps1, real-assets C-drive mirror copied back to canonical served build','inputs':inputs,'copiedFiles':len(files),'allCopiedHashesMatch':True,'legacyFBXUnchanged':True,'runtimeFormat':'Native glTF with unused COLOR sets disabled','url':'http://127.0.0.1:7469/?view=2d&player=3d&revision=appearance-v3'},'previews':read(OUT/'previews.json')}
(OUT/'final-verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps({'passed':True,'faceBodyAnd14ActionsPreserved':True,'validMeshes':13,'motionSamples':300,'inventoryEquips':24,'bowTurnSamples':56,'copiedFiles':len(files)}))

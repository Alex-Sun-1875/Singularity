from pathlib import Path
import json,sys,copy,hashlib,shutil
BASE=Path(__file__).resolve().parent;ROOT=BASE.parents[2];sys.path.insert(0,str(ROOT/'tools/model-pipeline'))
from weapon_carry_calibration import apply_bow_placements
path=ROOT/'src/cocos/assets/resources/actors/raphael/manifest.json';actor=json.loads(path.read_text(encoding='utf-8'));original=copy.deepcopy(actor)
ids=['W07','W08','W09','W10','DU2-04','DE02','L02'];carry=original['cocosBinding']['swordBackCarry']
def write(path,data):path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8',newline='\n')
data=json.loads((BASE/'calibration.json').read_text(encoding='utf-8'));apply_bow_placements(actor,data)
# Only back-bow/quiver placements and their provenance may change.
check=copy.deepcopy(actor);expected=copy.deepcopy(original)
for key in ['bowCarryRevision','bowCarryReview']:check.pop(key,None);expected.pop(key,None)
for id in ids:
 check['cocosBinding']['swordBackCarry']['items'][id]=copy.deepcopy(original['cocosBinding']['swordBackCarry']['items'][id])
check['cocosBinding']['swordBackCarry']['quiver']=copy.deepcopy(carry['quiver'])
check['cocosBinding']['swordBackCarry']['placements']['bow']=copy.deepcopy(original['cocosBinding']['swordBackCarry']['placements']['bow'])
if 'bowBone' in original['cocosBinding']['swordBackCarry']:check['cocosBinding']['swordBackCarry']['bowBone']=original['cocosBinding']['swordBackCarry']['bowBone']
else:check['cocosBinding']['swordBackCarry'].pop('bowBone',None)
assert check==expected
for id in ids:
 assert data['items'][id]['blade']==original['cocosBinding']['swordBackCarry']['items'][id]['blade']and data['items'][id]['normal']==original['cocosBinding']['swordBackCarry']['items'][id]['normal']
write(BASE/'manifest.json',actor)
body=ROOT/'src/cocos/assets/resources/actors/raphael/raphael-polish.glb';proof={'bodyGLBSHA256':hashlib.sha256(body.read_bytes()).hexdigest(),'appearanceRevision':actor['appearanceRevision'],'nonCarryManifestDataUnchanged':True,'handAndArrowCalibrationUnchanged':actor['cocosBinding']['bowEuler']==original['cocosBinding']['bowEuler']and actor['cocosBinding']['arrowPosition']==original['cocosBinding']['arrowPosition'],'items':ids}
write(BASE/'preservation.json',proof)
mirror=Path('C:/Users/Alexa/AppData/Local/Temp/Singularity-weapons-final-20261109')
if mirror.is_dir():
 assert hashlib.sha256((mirror/'assets/resources/actors/raphael/raphael-polish.glb').read_bytes()).hexdigest()==proof['bodyGLBSHA256'];shutil.copy2(BASE/'manifest.json',mirror/'assets/resources/actors/raphael/manifest.json')
print('Staged bow placements and the shared quiver; body/held/arrow data preserved')

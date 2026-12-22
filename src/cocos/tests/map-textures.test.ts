import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

test('TapTap uses 6x6 only for scenery and validates every ASTC mip',()=>{
 execFileSync(process.platform==='win32'?'python':'python3',['-c',String.raw`
import json, runpy, struct
from minigame.texture_policy import POLICY, PROJECT, scenery_uuids
policy = json.loads(POLICY.read_bytes())
presets = json.loads((PROJECT / 'settings/v2/packages/builder.json').read_bytes())['textureCompressConfig']['userPreset']
variants = policy['taptapScenery']['presets']
for base, variant in variants.items():
    original, scenery = [presets[k]['options'] for k in (base, variant)]
    assert original.get('web') == scenery.get('web')
    assert list(original['miniGame']) == ['astc_4x4']
    assert scenery['miniGame'] == {'astc_6x6': {'quality':'thorough'}}

uuids = scenery_uuids()
def source(name, selected):
    meta = json.loads((PROJECT / 'assets/resources' / (name+'.meta')).read_bytes())
    assert (meta['uuid'] in uuids) == selected, name
    settings = meta['userData']['compressSettings']
    assert settings['useCompressTexture'] and (settings['presetId'] in variants.values()) == selected, name
    return 'assets/native/ab/'+meta['uuid']+'.hash.astc'
bg = source('atlas/world.jpg', True)
source('ui/loading/storm-estuary.jpg', True)
source('expedition/3/scenery.png', True)
source('expedition/3/layers.png', False)
gem = source('equipment/gem-jewels-v2.png', False)
audit = runpy.run_path('minigame/texture-audit.py')['audit']
def level(w,h,b):
    dims = b''.join(x.to_bytes(3,'little') for x in (w,h,1))
    return bytes.fromhex('13aba15c')+bytes((b,b,1))+dims+bytes(((w+b-1)//b)*((h+b-1)//b)*16)
def chain(*levels):
    return b'CMIP'+struct.pack('<I',len(levels))+b''.join(struct.pack('<I',len(m)) for m in levels)+b''.join(levels)
data = chain(*(level(w,h,6) for w,h in ((8,4),(4,2),(2,1),(1,1))))
files = {bg:data, gem:level(5,4,4)}
result = audit(files,files.get,uuids)
assert result['byBlock'] == {'4x4':1,'6x6':1} and result['levels'] == 5 and not result['unexpected']
assert len(audit(files,files.get)['unexpected']) == 1
for name, bad in [(bg,data[:-1]), (bg,level(4,4,4)), (gem,data), (gem,level(8,8,8)),
                  (bg,chain(level(8,4,6),level(3,2,6))), (bg,chain(level(8,4,6),level(4,2,4)))]:
    assert audit([name],lambda _:bad,uuids)['unexpected']
`],{cwd:join(__dirname,'../tools'),stdio:'pipe'});
});

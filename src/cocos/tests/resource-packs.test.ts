import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {challengeBadge,rewardRegions} from '../assets/scripts/shared/ui/RewardAtlas';
import {MAIN_STORY_BOSSES} from '../assets/scripts/data/chapters/MainStoryBosses';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {GUIDE_TOPICS,OPENING_BANDS,OPENING_FAMILIES,OPENING_HAIR,type OpeningJourney} from '../assets/scripts/data/chapters/chapter-01/OpeningJourney';
import {openingArtwork,openingArtPath,openingWeaponArt} from '../assets/scripts/progression/runtime/OpeningArtwork';
import {PREPARATION_SKINS} from '../assets/scripts/shared/ui/PreparationTheme';

test('challenge textures keep one runtime size and three non-overlapping badge cells',()=>{
 const dimensions=(asset:string)=>{
  const png=readFileSync('assets/resources/'+asset+'.png');
  return [png.readUInt32BE(16),png.readUInt32BE(20)];
 };
 for(const boss of Object.keys(MAIN_STORY_BOSSES))assert.deepEqual(dimensions('ui/boss-scenes/'+boss+'/scene'),[640,640]);
 const badges='ui/boss-challenge/badges';
 assert.deepEqual(dimensions(badges),[576,192]);
 for(let i=0;i<3;i++)assert.deepEqual(rewardRegions[challengeBadge(i)],{path:badges,rect:[192*i,0,192,192]});
});

test('the first opening screen prepares every portrait without requesting later pages',()=>{
 const paths=new Set(openingArtwork({step:'appearance',hair:'nero'}));
 for(const name of ['opening-hall','opening-attire',...OPENING_HAIR.map(h=>'appearance-hair-'+h),...OPENING_HAIR.map(h=>'appearance-hair-card-'+h)]){
  assert.ok(paths.has(openingArtPath(name)),name);
 }
 assert.ok(!paths.has(openingArtPath('opening-collar')));
 assert.ok(![...paths].some(p=>/opening-(card|story|hunt|gate)|combat-relief|dressing-room/.test(p)));
 assert.deepEqual(openingArtwork({step:'complete',hair:'nero'}),[]);
});

test('opening, resumed guide and character selection use shipped artwork',()=>{
 const images=new Set([openingArtPath(PREPARATION_SKINS['card-selected'].asset)]);
 const include=(o:OpeningJourney)=>{
  const paths=openingArtwork(o);
  for(const path of paths)images.add(path);
  return paths;
 };
 include({step:'appearance',hair:'nero'});
 for(const family of OPENING_FAMILIES){
  const base={family,hair:'curly'} as const;
  include({...base,step:'profession'});include({...base,step:'weapon'});
  for(const {max:score} of OPENING_BANDS){
   const result={...base,step:'result',score} as const;
   const art=openingArtPath(openingWeaponArt(result));
   assert.ok(include(result).includes(art));
   for(const topic of [undefined,...GUIDE_TOPICS]){
    const paths=include({...result,step:'guide',topic});
    assert.equal(paths.includes(art),topic==='growth');
    assert.ok(!paths.includes(openingArtPath('opening-hall')));
   }
  }
 }
 const profile=require('../release/shared/resources.json');
 for(const path of images){
  const file=['.png','.jpg'].map(ext=>path+ext).find(f=>existsSync(join(__dirname,'../assets/resources',f)));
  assert.ok(file,path);
  for(const pack of profile.packs)if(file.startsWith(pack.path+'/')){
   assert.ok(!pack.excludeFiles?.includes(file.slice(pack.path.length+1)),file+' excluded from '+pack.name);
  }
 }
});

test('minigame exclusions stay out of parent packs and UUID routes without dropping shared artwork',()=>{
 // Exercise the real glob expansion, prefabs and filters without touching editor assets.
 execFileSync(process.platform==='win32'?'python':'python3',['-c',String.raw`
import json, shutil, tempfile
from pathlib import Path
from minigame import resources as r

source = r.PROJECT
startup = json.loads((source / 'assets/startup/white-stag.jpg.meta').read_text())
scene = json.loads((source / 'assets/FirstChapter.scene').read_text())
assert [e['startupArtwork']['__uuid__'] for e in scene if 'startupArtwork' in e] == [startup['subMetas']['6c48a']['uuid']]
with tempfile.TemporaryDirectory() as output:
    r.PROJECT = Path(output)
    marker = Path('assets/scripts/shared/assets/BundleAssetReferences.ts.meta')
    (r.PROJECT / marker).parent.mkdir(parents=True)
    shutil.copyfile(source / marker, r.PROJECT / marker)
    for platform, mode in [('web-mobile','test'), ('wechatgame','test'), ('wechatgame','release')]:
        profile = json.loads((source / 'release/shared/resources.json').read_text(encoding='utf-8'))
        r.scope_resources(profile, platform, mode)
        packs = {p['name']:p for p in r.prepare_resource_routes(profile)}
        routes = (r.PROJECT / 'assets/scripts/shared/assets/ResourcePacks.ts').read_text()
        excluded = set(r.pack_exclusions(packs['painted-terrain']))
        web = platform == 'web-mobile'
        for group in profile['selectivePacks']:
            reserved = group.get('htmlOnlySources', []) if not web else []
            if mode == 'release':
                reserved = reserved + group.get('releaseExcludeSources', [])
            prefab = (r.PROJECT / 'assets/bundle-groups' / group['name'] / 'assets.prefab').read_text()
            for file in reserved:
                uuid = json.loads((r.RESOURCE_ROOT / (file+'.meta')).read_text())['uuid']
                assert uuid not in routes and uuid not in prefab, file
                parent = next(p for p in packs.values() if file.startswith(p['path']+'/'))
                assert Path(file).name in r.pack_exclusions(parent), file
        # Regional survey files must stay outside the playable chapter bundles.
        assert 'atlas/city' not in routes
        for region in ('4','50','51','6','70','71','80','81','82'):
            assert 'expedition/'+region+'/' not in routes
        assert 'dungeon-relic-command.png' in excluded
        assert ('terrain-v1/dungeon-relic-command"' in routes) == web
        assert 'terrain-v1/dungeon-furnishings-command"' in routes
        assert 'terrain-v1/crown-buildings"' in routes
        assert ('terrain-v1/vault-streets"' in routes) == (mode == 'test')
        assert {'atlas', 'expedition'} <= set(profile['excludedResourceTrees'])
        assert {'boss-hrag','boss-sunken-harbor-knight'} <= packs.keys()
        assert {'boss-grey-captain','boss-tide-gargoyle'} <= packs.keys()
        for name in ['boss-broken-sails-mother','boss-ash-tide-commander','river-surfaces','river-riverbend','river-shoals','river-fen','river-dockyard','river-sanctum']:
            assert (name in packs) == (mode == 'test'), name
        assert not any(name.startswith('egg-road-') for name in packs)
        assert 'map-atlas' not in packs and 'indoor-scenes' not in packs
        groups = {g['name']:g for g in profile['selectivePacks']}
        assert startup['uuid'] not in routes
        for stem, bundle in [('split-peaks','loading-highlands'),('storm-estuary','loading-riverbend')]:
            key = 'ui/loading/'+stem+'/texture'
            assert (key in routes) == (bundle in groups) == (mode == 'test' or stem == 'split-peaks'), key
            if bundle in groups:
                assert {f.stem for f in r.selective_sources(groups[bundle])} == {stem}
        # UI UUID routing must not create reverse dependencies on the residual panel bundle.
        ui_exclusions=set(r.pack_exclusions(packs['panel-art']))
        for bundle,marker in [
            ('ui-common','prep-skill-selected-v5.png'), ('ui-opening','opening-hall.jpg'),
            ('ui-appearance','appearance-hair-nero.png'), ('ui-appearance','appearance-hair-card-nero.png'),
            ('ui-guide','opening-story.jpg'),
            ('ui-character','prep-dressing-hero-v2.png'), ('ui-inventory','prep-item-bow-v2.png'),
            ('ui-journal','guild-hunt-v1.png'), ('ui-profession','rpg-profession-war-v1.png'),
            ('ui-workshop','rpg-forge-approved-room-v7.png')]:
            group_files=r.selective_sources(groups[bundle])
            assert marker in {f.name for f in group_files}
            assert {f.name for f in group_files} <= ui_exclusions, bundle
            for f in group_files:
                assert 'ui/quiet-bronze/'+f.stem+'/texture' in routes, f
        boot_ui = {f.name for f in r.selective_sources(groups['boot-ui'])}
        assert {'double-gold-inset-v6.png','leather-inset-v8.png','rpg-forge-header-rule-v7.png'} <= boot_ui
        obsolete = {'double-gold-frame-v6.png','gold-frame-panel-atlas-v1.png'}
        assert not (obsolete & boot_ui) and obsolete <= ui_exclusions
        assert all('ui/quiet-bronze/'+Path(n).stem+'"' not in routes for n in obsolete)
        assert (r.RESOURCE_ROOT/'ui/treasure-v2/double-gold-reward-v1.png').is_file()
        def shipped_pngs(name):
            pack = packs[name]
            base = r.RESOURCE_ROOT / pack['path']
            return {p.relative_to(base).as_posix() for p in base.rglob('*.png')} - set(r.pack_exclusions(pack))
        assert {k for k in shipped_pngs('equipment-art') if k.startswith('gem-')} == {'gem-jewels-v2.png'}
        assert not any(k.startswith('verify-') for k in shipped_pngs('boss-art'))
        assert shipped_pngs('boss-challenge-art') == {'badges.png'}
        scenes = {n for n in packs if n.startswith('boss-scene-')}
        expected = {'nailos','mordran','gareth','hrag'} | ({'ash','sails'} if mode == 'test' else set())
        assert scenes == {'boss-scene-'+n for n in expected}
        assert all(shipped_pngs(n) == {'scene.png'} for n in scenes)
        if mode == 'release':
            assert {'ui/boss-scenes/ash','ui/boss-scenes/sails'} <= set(profile['excludedResourceTrees'])
        assert not {'double-gold-frame-rpg-v4.png','unified-gold-panel-v13.png'} & boot_ui
        for folder, prefix, shared, third in [
            ('expedition/interiors', 'indoor', 'house store archive crypt derelict herbs gears gilded', 'lamp bell-hall bell-crypt'),
            ('atlas', 'atlas', 'world stonebridge highlands undercity', 'riverbend necropolis'),
        ]:
            for style in (shared+' '+third).split():
                key = folder+'/'+style+'/texture'
                name = prefix+'-'+style
                active = mode == 'test' or style in shared.split()
                assert (name in groups) == (key in routes) == active, key
                if active:
                    files = r.selective_sources(groups[name])
                    assert len(files) == 1 and next(iter(files)).stem == style
        assert 'third-cup.png' in excluded and 'third-cup-exterior.png' not in excluded
        assert 'room-plaster.jpg' in excluded and 'counter-joinery.jpg' in excluded
        assert 'stonebridge-inn' in groups and 'stonebridge-shops' in groups
`],{cwd:join(__dirname,'../tools'),stdio:'pipe'});
});

test('TapTap ZIP optimization preserves the converter output and extracted files',()=>{
 execFileSync(process.platform==='win32'?'python':'python3',['-c',String.raw`
import tempfile, zipfile
from pathlib import Path
from taptap.report import compact_package

with tempfile.TemporaryDirectory() as output:
    root = Path(output)
    game = root / 'game'
    (game / 'subpackages/indoor-house').mkdir(parents=True)
    files = {'game.js': b'boot', 'subpackages/indoor-house/room.astc': b'CMIP' * 1024}
    original = root / 'game.zip'
    with zipfile.ZipFile(original, 'w') as archive:
        archive.writestr('subpackages/', b'')
        archive.writestr('subpackages/indoor-house/', b'')
        archive.writestr('empty/', b'')
        for name, data in files.items():
            (game / name).write_bytes(data)
            archive.writestr(name, data)
    before = original.read_bytes()
    result = compact_package(original, game)
    assert original.read_bytes() == before and result.stat().st_size < len(before)
    with zipfile.ZipFile(result) as archive:
        assert set(archive.namelist()) == set(files) | {'empty/'}
        assert all(archive.read(k) == v for k,v in files.items())
    with zipfile.ZipFile(original, 'w') as archive:
        archive.writestr('game.js', files['game.js'])
    assert compact_package(original, game) == original
    (game / 'game.js').write_bytes(b'changed')
    try:
        compact_package(original, game)
    except SystemExit as err:
        assert 'content mismatch' in str(err)
    else:
        raise AssertionError('converter and game directory mismatch passed')
`],{cwd:join(__dirname,'../tools'),stdio:'pipe'});
});

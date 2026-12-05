"""Configure Cocos ASTC4 presets without resizing the source textures.

The general preset retains the PNG fallback. Preselected terrain and actor textures use
ASTC only on mini games and retain a PNG fallback on Web.
Selected color atlases use ASTC only on mini games and stay PNG on Web.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import tempfile
import time
from pathlib import Path
from PIL import Image

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT / 'assets/resources'
PRESET = 'f87b536e-99d6-4ddd-ac2c-965255c1067a'
MINIGAME_ASTC_PRESET = '29f78a5a-ef5b-5a70-b2e7-cc8c3c604d7f'
COLOR_ATLAS_PRESET = 'e71aef9d-4456-57b4-b1cf-949acfd2d60f'
TERRAIN_ROOT = ROOT / 'flat2d/terrain-v1'
ACTOR_TEXTURE_ROOTS = (ROOT / 'actors/appearance-v3/textures', ROOT / 'actors/native-shared/textures')


def write_json(path, data):
    content = (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode('utf8')
    if path.exists() and path.read_bytes() == content:
        return
    with tempfile.NamedTemporaryFile(dir=PROJECT / 'temp', delete=False) as temp:
        temporary = Path(temp.name)
        temp.write(content)
    try:
        for attempt in range(10):
            try:
                os.replace(temporary, path)
                break
            except OSError:
                if attempt == 9:
                    raise
                time.sleep(.1)
    finally:
        temporary.unlink(missing_ok=True)


def astc_only_images(*folders, preset=MINIGAME_ASTC_PRESET):
    images = []
    for folder in folders:
        for meta in sorted(folder.glob('*.meta')):
            data = json.loads(meta.read_text(encoding='utf8'))
            if data.get('userData', {}).get('compressSettings', {}).get('presetId') == preset:
                image = meta.with_suffix('')
                if not image.is_file():
                    raise FileNotFoundError(image)
                images.append(image.relative_to(PROJECT).as_posix())
    return sorted(images)


def prepare(write=False):
    spec = importlib.util.spec_from_file_location('minigame_resources', PROJECT / 'tools/minigame/resources.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    profile = json.loads((PROJECT / 'release/shared/resources.json').read_text(encoding='utf8'))
    candidates = set()
    packs = {'painted-props', 'painted-terrain', 'waystones',
             'hero-appearance', 'native-materials', 'hero-hairstyles'}
    for pack in profile['packs']:
        if pack['name'] not in packs:
            continue
        folder = ROOT / pack['path']
        excluded = set(module.pack_exclusions(pack))
        candidates.update(p for p in folder.rglob('*.png') if p.relative_to(folder).as_posix() not in excluded)
    for collection in profile['collections']:
        if not collection.get('referencedImagesOnly'):
            continue
        for folder in (ROOT / collection['path']).iterdir():
            if folder.is_dir() and folder.name not in collection.get('exclude', []):
                candidates.update(module.referenced_actor_images(folder))
    terrain_images = astc_only_images(TERRAIN_ROOT)
    actor_images = astc_only_images(*ACTOR_TEXTURE_ROOTS)
    color_folders = {
        'bossSprites': (ROOT / 'chapters').glob('chapter-*/bosses/*/appearance'),
        'castSprites': (ROOT / 'flat2d/characters').iterdir(),
        'worldAtlases': (TERRAIN_ROOT, ROOT / 'flat2d/world'),
        'hairTextures': (ROOT / 'actors/hairstyles-v3/textures',),
        'skillPaintings': (ROOT / 'ui/skill-paintings',),
        'equipmentTextures': (ROOT / 'actors/props-native/textures', ROOT / 'equipment/v3'),
        'hairstyleChoices': (ROOT / 'ui/quiet-bronze',),
    }
    color_atlases = {
        group: astc_only_images(*folders, preset=COLOR_ATLAS_PRESET)
        for group, folders in color_folders.items()
    }
    astc_only = set(terrain_images + actor_images).union(*color_atlases.values())
    records = []
    preserved_alpha = []
    for image in sorted(candidates):
        if image.relative_to(PROJECT).as_posix() in astc_only:
            continue
        if any(word in image.stem.lower() for word in ['normal', 'roughness', '-orm', '_orm']):
            continue
        with Image.open(image) as source:
            w, h = source.size
            opaque = source.convert('RGBA').getchannel('A').getextrema() == (255, 255)
        if w * h < 256 * 256:
            continue
        meta = image.with_suffix(image.suffix + '.meta')
        data = json.loads(meta.read_text(encoding='utf8'))
        if not opaque:
            preserved_alpha.append(image.relative_to(PROJECT).as_posix())
            if data.get('userData', {}).get('compressSettings', {}).get('presetId') == PRESET:
                del data['userData']['compressSettings']
                if write:
                    write_json(meta, data)
            continue
        data.setdefault('userData', {})['compressSettings'] = {'useCompressTexture': True, 'presetId': PRESET}
        records.append({'path': image.relative_to(PROJECT).as_posix(), 'width': w, 'height': h,
                        'sourceSha256': hashlib.sha256(image.read_bytes()).hexdigest()})
        if write:
            write_json(meta, data)
    if write:
        approved = {str((PROJECT / item['path']).resolve()) for item in records}
        for meta in ROOT.rglob('*.png.meta'):
            data = json.loads(meta.read_text(encoding='utf8'))
            if data.get('userData', {}).get('compressSettings', {}).get('presetId') == PRESET and str(meta.with_suffix('').resolve()) not in approved:
                del data['userData']['compressSettings']
                write_json(meta, data)
    settings = PROJECT / 'settings/v2/packages/builder.json'
    data = json.loads(settings.read_text(encoding='utf8'))
    astc = {'astc_4x4': {'quality': 'exhaustive'}}
    options = {**astc, 'png': {'quality': 100}}
    presets = data.setdefault('textureCompressConfig', {}).setdefault('userPreset', {})
    presets[PRESET] = {
        'name': 'Mobile color ASTC4 exhaustive + original PNG',
        'options': {'web': options, 'miniGame': options},
    }
    presets[MINIGAME_ASTC_PRESET] = {
        'name': 'ASTC4 on mini games with Web PNG fallback',
        'options': {'web': options, 'miniGame': astc},
    }
    presets[COLOR_ATLAS_PRESET] = {
        'name': 'Color atlases ASTC4 on mini games',
        'options': {'miniGame': {'astc_4x4': {'quality': 'thorough'}}},
    }
    if write:
        write_json(settings, data)
    astc_formats = {'preset': MINIGAME_ASTC_PRESET, 'miniGameFormats': ['astc_4x4'],
                    'webFormats': ['astc_4x4', 'png']}
    color_formats = {'preset': COLOR_ATLAS_PRESET, 'quality': 'thorough',
                     'miniGameFormats': ['astc_4x4'], 'webFormats': ['png']}
    result = {'preset': PRESET, 'format': 'ASTC 4x4', 'quality': 'exhaustive',
              'fallback': 'original PNG', 'sourceResolutionChanged': False,
              'paintedTerrain': {**astc_formats, 'images': terrain_images},
              'actorTextures': {**astc_formats, 'images': actor_images},
              **{group: {**color_formats, 'images': images} for group, images in color_atlases.items()},
              'excluded': ['other transparent sprite/hair atlases', 'UI chrome', 'normal maps', 'ORM/roughness maps', 'small images'],
              'preservedAlphaImages': preserved_alpha,
              'count': len(records), 'images': records}
    if write:
        write_json(PROJECT / 'release/shared/texture-compression.json', result)
    print(json.dumps({'count': len(records), 'paintedTerrainCount': len(terrain_images),
                      'actorTextureCount': len(actor_images),
                      'colorAtlasCounts': {group: len(images) for group, images in color_atlases.items()},
                      'written': write, 'preset': PRESET}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    prepare(parser.parse_args().write)

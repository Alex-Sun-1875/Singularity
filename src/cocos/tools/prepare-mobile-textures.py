"""Apply the native minigame texture policy without changing image or sampler data."""
import argparse
import json
import os
import tempfile
import time
from collections import Counter
from pathlib import Path
from PIL import Image

from minigame.texture_policy import POLICY, PROJECT, scenery_images

SETTINGS = PROJECT / 'settings/v2/packages/builder.json'


def update_json(path, before, after):
    # Leave untouched importer output byte-identical, including its line endings.
    raw = path.read_bytes()
    if before == after:
        return
    text = json.dumps(after, ensure_ascii=False, indent=2)
    if raw.endswith(b'\n'):
        text += '\n'
    if b'\r\n' in raw:
        text = text.replace('\n', '\r\n')
    scratch = PROJECT / 'temp'
    scratch.mkdir(exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=scratch, delete=False) as stream:
        tmp = Path(stream.name)
        stream.write(text.encode('utf-8'))
    try:
        for attempt in range(10):
            try:
                os.replace(tmp, path)
                return
            except PermissionError:
                if attempt == 9:
                    raise
                time.sleep(0.15)
    finally:
        tmp.unlink(missing_ok=True)


def image_entries(entry):
    if entry.get('importer') in ('image', 'gltf-embeded-image'):
        yield entry
    for child in entry.get('subMetas', {}).values():
        yield from image_entries(child)


def prepare(write=False):
    policy = json.loads(POLICY.read_bytes())
    settings = json.loads(SETTINGS.read_bytes())
    presets = settings['textureCompressConfig']['userPreset']
    default = policy['defaultPreset']
    if default not in presets:
        raise ValueError('Missing default texture preset ' + default)
    scenery = policy['taptapScenery']
    targets = scenery_images(policy)
    bases = {custom: base for base, custom in scenery['presets'].items()}
    used, counts, changed = set(), Counter(), []
    for path in sorted((PROJECT / 'assets').rglob('*.meta')):
        original = json.loads(path.read_bytes())
        entries = list(image_entries(original))
        if not entries:
            continue
        if original.get('importer') == 'image' and any(
                sub.get('importer') == 'texture' and sub.get('userData', {}).get('mipfilter', 'none') != 'none'
                for sub in original.get('subMetas', {}).values()):
            with Image.open(path.with_suffix('')) as source:
                w, h = source.size
            if w & (w-1) or h & (h-1):
                raise ValueError(f'Creator cannot export compressed mipmaps at {w}x{h}: {path}. '
                                 'Review the sampler or supply a power-of-two image.')
        dirty = False
        for entry in entries:
            user = entry.setdefault('userData', {})
            old = user.get('compressSettings', {})
            # Preserve a previously enabled Web preset. Disabled compression
            # stays uncompressed on Web through the native-only default.
            preset = old.get('presetId') if old.get('useCompressTexture') else default
            preset = policy.get('presetAliases', {}).get(preset, preset)
            # Always derive from the original preset, even after a path is removed
            # from the policy. Web fallback and sampler data stay with the source.
            preset = bases.get(preset, preset)
            if preset not in presets:
                raise ValueError(f'Unknown texture preset {preset} in {path}')
            used.add(preset)
            if path.with_suffix('') in targets and entry is original:
                preset = scenery['presets'][preset]
            counts[entry['importer']] += 1
            if not old.get('useCompressTexture') or old.get('presetId') != preset:
                user['compressSettings'] = {**old, 'useCompressTexture': True, 'presetId': preset}
                dirty = True
        if dirty:
            changed.append(path)
            if write:
                update_json(path, json.loads(path.read_bytes()), original)
    original = json.loads(SETTINGS.read_bytes())
    for key in used:
        preset = presets[key]
        options = preset['options']
        quality = options.get('miniGame', {}).get('astc_4x4', {}).get('quality', policy['quality'])
        options['miniGame'] = {policy['miniGameFormat']: {'quality': quality}}
        if key in policy.get('presetNames', {}):
            preset['name'] = policy['presetNames'][key]
    for custom, base in bases.items():
        options = dict(presets[base]['options'])
        options['miniGame'] = {scenery['format']: {'quality': scenery['quality']}}
        suffix = 'Web ASTC and PNG' if 'web' in options else 'original Web image'
        presets[custom] = {'name': 'TapTap scenery ASTC 6x6 / ' + suffix, 'options': options}
    if settings != original:
        changed.append(SETTINGS)
        if write:
            update_json(SETTINGS, original, settings)
    print(json.dumps({'defaultFormat': policy['miniGameFormat'], 'sourceImages': dict(counts),
                      'tapTapScenery': len(targets), 'sceneryFormat': scenery['format'],
                      'changedFiles': len(changed), 'written': write}))
    if not write and changed:
        raise SystemExit('Texture policy is not applied. Run prepare-mobile-textures.py --write')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    prepare(parser.parse_args().write)

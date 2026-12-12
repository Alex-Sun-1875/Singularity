"""Rebuild the legendary weapon models. The matching bow shares the bow set exporter."""
import hashlib
import json
import subprocess
import sys
import uuid
from pathlib import Path
from PIL import Image, ImageFilter

here = Path(__file__).resolve().parent
repo = here.parents[2]
cocos = repo / 'src/cocos'
props = cocos / 'assets/resources/actors/props-native'
manifest = props / 'manifest.json'
catalog = json.loads(manifest.read_text(encoding='utf-8'))
export = json.loads(subprocess.check_output(['node', cocos / 'tools/build-heirloom-models.mjs']))


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def albedo(source, output):
    # Extend the approved colours into transparent texels at the mesh seams.
    image = Image.open(source).convert('RGBA')
    pixels = image.convert('RGBa')
    padded = Image.new('RGB', image.size, '#221e23')
    for radius in (32, 8, 3):
        layer = pixels.filter(ImageFilter.BoxBlur(radius)).convert('RGBA')
        padded.paste(layer, mask=layer.getchannel('A').point(lambda a: 255 if a > 10 else 0))
    padded.paste(image, mask=image.getchannel('A'))
    padded.resize((256, 1024), Image.Resampling.LANCZOS).save(output, optimize=True)
    # Keep the native weapon ASTC preset. Never reassign an imported Creator UUID.
    meta = output.with_suffix('.png.meta')
    if not meta.exists():
        template = (output.parent / 'veil-dg-a04-albedo.png.meta').read_text(encoding='utf-8')
        key = str(uuid.uuid5(uuid.NAMESPACE_URL, 'sword-and-fire/' + meta.relative_to(repo).as_posix()))
        text = template.replace(json.loads(template)['uuid'], key).replace('veil-dg-a04-albedo', output.stem)
        meta.write_text(text.replace('"repeat"', '"clamp-to-edge"'), encoding='utf-8')


for item, triangles in export['counts'].items():
    name = 'heirloom-' + item.lower().replace('_', '-')
    source = here / (item + '.png')
    model = props / name / (name + '.glb')
    texture = props / 'textures' / (name + '-albedo.png')
    albedo(source, texture)
    catalog['equipmentResources'][item] = name
    catalog['props'][name] = {
        'id': name, 'resource': 'actors/props-native/' + '/'.join([name] * 3),
        'source': source.relative_to(repo).as_posix(),
        'sourceSHA256': digest(source), 'exportSHA256': digest(model),
        'license': 'Project-authored geometry and original item art.',
        'materials': [{
            'runtimeName': 'Inlay_' + item, 'maps': {'albedo': '../props-native/textures/' + texture.name},
            'sourcePBR': {'effectiveFactors': {'roughness': .46, 'metallic': .2}},
        }],
        'triangles': triangles,
    }
    if item in export['heldPosition']:
        catalog['props'][name]['heldPosition'] = export['heldPosition'][item]
    if item == 'DG_L01':
        catalog['props'][name]['stowedResource'] = name + '-case'
    print(item, triangles, 'triangles', model.stat().st_size, 'GLB bytes')

manifest.write_bytes((json.dumps(catalog, ensure_ascii=False, indent=2) + '\n').encode())
# Rebuild the matching full-length stowed portrait from its own artwork.
subprocess.run([sys.executable, repo / 'source-art/weapons/scabbards-v1/build.py', 'DG_L01'], check=True)
# DG_L02 uses the original moonstone colours on the new mirrored geometry.
albedo(here / 'DG_L02.png', props / 'textures/heirloom-dg-l02-albedo.png')
subprocess.run(['node', cocos / 'tools/build-bows.mjs'], check=True)

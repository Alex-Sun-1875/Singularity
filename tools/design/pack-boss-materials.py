"""Repack the archived multi-Boss atlas into the authored resource directories."""
import argparse
import json
from pathlib import Path
import re
from uuid import NAMESPACE_URL, uuid5

from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[2]
COCOS = ROOT / 'src/cocos'
RESOURCES = COCOS / 'assets/resources'
SOURCE = ROOT / 'source-art/encounters/boss-2d-redesign-v4'
RENDERED = COCOS / 'assets/scripts/combat/runtime/BossMaterialAtlases.ts'
SKILL_STROKES = RENDERED.with_name('SkillEnergyStrokes.ts')
REGISTRY = COCOS / 'assets/scripts/chapters/data/BossAssets.ts'
OWNERS = {
    'BOSS_R1': 'limestone limestoneAlt slabBank slabBed slabCrest stoneLedge captainDust captainSweepDust captainSweepFront captainChipA captainChipB captainChipC crosscutLeft crosscutRight',
    'BOSS_R2': 'thunder waterCrest waterBreaker wardenFilament wardenSurge',
    'ELITE_01': 'rubble', 'ELITE_02': 'wind', 'ELITE_03': 'wetRope', 'ELITE_04': 'ironShards',
    'ELITE_05': 'pressure', 'ELITE_06': 'silverEdge', 'ELITE_07': 'sluice', 'ELITE_08': 'runes',
    'BOSS_R3': 'flameWave', 'BOSS_R4': 'crown', 'BEAST_RIDGEBREAKER': 'claws',
    'SIDE_C2_FORGE': 'slag hotClinker clinkerLedge scorchedPlates',
    'SIDE_C2_ORDERS': 'spectralChain chain ironLinks',
}
WARDEN_WATER_TONES = {
    'waterBreaker': ((33, 43, 51), (77, 89, 96), (181, 197, 200), 119, 238),
    'waterCrest': ((49, 60, 67), (108, 125, 135), (229, 236, 235), 124, 211),
}
WARDEN_ELECTRIC_LEVELS = {
    'thunder': (106, 153, 246),
    'wardenFilament': (156, 192, 236),
    'wardenSurge': (124, 165, 232),
}


def section(text, name):
    return json.loads(re.search(rf'{name}:[^=]+=({{.*?}});', text, re.S)[1])


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def stable_meta(path, importer):
    target=path.with_name(path.name+'.meta')
    if not target.exists():
        write(target, dict(ver='1.2.0' if importer=='directory' else '4.0.24', importer=importer,
                           imported=True, uuid=str(uuid5(NAMESPACE_URL, str(path.relative_to(ROOT)))),
                           files=[], subMetas={}, userData={}))


def thunder_palette():
    declaration = re.search(r'export const THUNDER_COLORS\s*=\s*\{([^}]+)\}',
                            SKILL_STROKES.read_text(encoding='utf-8'))
    return dict(re.findall(r"(\w+):\s*'(#[\da-fA-F]{6})'", declaration[1]))


def recolor_electricity(image, name, palette):
    luma = ImageOps.grayscale(image)
    blackpoint, midpoint, whitepoint = WARDEN_ELECTRIC_LEVELS[name]
    result = ImageOps.colorize(luma, black=palette['halo'], mid=palette['body'], white=palette['core'],
                               blackpoint=blackpoint, midpoint=midpoint, whitepoint=whitepoint)
    if name == 'wardenSurge':
        # The dark part of this strip is wet terrain underneath the discharge.
        electric_mask = luma.point(lambda value: min(255, max(0, (value-125)*8)))
        result = Image.composite(result, image.convert('RGB'), electric_mask)
    result.putalpha(image.getchannel('A'))
    return result


def pack(board, cells, palette):
    x, y, row_height, max_x = 2, 2, 0, 0
    placements = {}
    for name, (old_x, old_y, width, height) in sorted(cells.items(), key=lambda item: (-item[1][3],item[0])):
        if x+width+2>1024:
            x, y, row_height = 2, y+row_height+4, 0
        placements[name]=(x,y,width,height)
        x+=width+4
        max_x=max(max_x,x-2)
        row_height=max(row_height,height)
    texture=Image.new('RGBA',(max_x,y+row_height+2))
    for name, (x,y,width,height) in placements.items():
        old_x,old_y,_,_=cells[name]
        image=board.crop((old_x,old_y,old_x+width,old_y+height))
        if name in WARDEN_WATER_TONES:
            shadow, water, foam, midpoint, whitepoint = WARDEN_WATER_TONES[name]
            alpha = image.getchannel('A')
            image = ImageOps.colorize(ImageOps.grayscale(image), black=shadow, mid=water, white=foam,
                                      blackpoint=14, midpoint=midpoint, whitepoint=whitepoint)
            image.putalpha(alpha)
        elif name in WARDEN_ELECTRIC_LEVELS:
            image = recolor_electricity(image, name, palette)
        texture.paste(image,(x,y))
    return texture,placements


def place_mordran_axe_wave(texture, placements, gareth_root):
    source = ROOT / 'source-art' / gareth_root / 'skill-effects-v2/sabre-wave.png'
    wave = Image.open(source).convert('RGBA')
    # Align the two tips across the cell and point the convex crest toward
    # the advancing edge (v=0) of the projected fan.
    wave = ImageOps.flip(wave.rotate(52.6, Image.Resampling.BICUBIC, expand=True))
    bounds = wave.getchannel('A').point(lambda alpha: 255 if alpha >= 8 else 0).getbbox()
    width, height = 512, 96
    wave = wave.crop(bounds)
    alpha = wave.getchannel('A').point(lambda value: round(255 * (value / 255) ** .67))
    wave = ImageOps.colorize(ImageOps.grayscale(wave), black='#373044', mid='#675e74', white='#f7eadc',
                             blackpoint=38, midpoint=147, whitepoint=224)
    wave.putalpha(alpha)
    wave = wave.resize((width - 4, height - 4), Image.Resampling.LANCZOS)
    top = placements['captainChipC'][1]
    left = 4 + max(x + w for x, y, w, h in placements.values() if y < top + height and y + h > top)
    if left + width + 2 > texture.width or top + height + 2 > texture.height:
        raise ValueError('No room for the Mordran wave in its atlas')
    texture.paste(wave, (left + (width - wave.width) // 2, top + (height - wave.height) // 2))
    placements['mordranAxeWave'] = (left, top, width, height)


def place_mordran_axes(texture, placements):
    source = ROOT / 'source-art/chapters/chapter-01/bosses/grey-captain/mordran-reforge-v2/field-v4/axe.png'
    image = Image.open(source).convert('RGBA')
    bounds = image.getchannel('A').point(lambda a: 255 if a > 60 else 0).getbbox()
    # Same proportions as the 38 by 74 px held sprite.
    axe = image.crop(bounds).resize((101, 196), Image.Resampling.LANCZOS)
    top = texture.height + 4
    atlas = Image.new('RGBA', (texture.width, top + 214 + 2))
    atlas.paste(texture, (0, 0))
    atlas.paste(axe, (4 + 16, top + 9))
    atlas.paste(axe, (138 + 16, top + 9))
    placements['mordranAxeLeft'] = (4, top, 134, 214)
    placements['mordranAxeRight'] = (138, top, 134, 214)
    # The final combo's two strips share the spare space beside the axes.
    # The bright edge leads at u=1. The lighter dust is revealed on the floor.
    left, width = 280, 716
    for key, file, height in [('mordranRend', 'rend-edge.png', 124), ('mordranRendDust', 'rend.png', 80)]:
        stroke = Image.open(source.with_name(file)).convert('RGBA')
        bounds = stroke.getchannel('A').point(lambda a: 255 if a >= 8 else 0).getbbox()
        assert left + width + 4 <= atlas.width and top + height + 4 <= atlas.height
        stroke = stroke.crop(bounds).resize((width - 4, height - 4), Image.Resampling.LANCZOS)
        atlas.paste(stroke, (left + 2, top + 2))
        placements[key] = (left, top, width, height)
        top += height + 4
    return atlas


def main(selected=None):
    original=SOURCE/'boss-signatures-v4.png'
    original_meta=json.loads(original.with_suffix('.png.meta').read_text(encoding='utf-8'))
    original_cells=json.loads((SOURCE/'runtime-atlas-cells.json').read_text(encoding='utf-8'))
    original_cells['wardenSurge']=original_cells['surge']
    roots=section(REGISTRY.read_text(encoding='utf-8'),'BOSS_ASSET_ROOTS')
    owner_of={name:owner for owner,names in OWNERS.items() for name in names.split()}
    groups={owner:{name:cell for name,cell in original_cells.items() if owner_of.get(name,'shared')==owner}
            for owner in ['shared',*OWNERS]}
    catalog,cells={},{}
    board=Image.open(original).convert('RGBA')
    palette=thunder_palette()
    for owner, source_cells in groups.items():
        dest=roots[owner]+'/vfx' if owner!='shared' else 'shared/vfx/boss-ground'
        texture, placements=pack(board,source_cells,palette)
        if owner=='BOSS_R1':
            place_mordran_axe_wave(texture,placements,roots['BOSS_GARETH'])
            texture=place_mordran_axes(texture,placements)
        catalog[owner]={'path':dest+'/atlas/texture','size':texture.size}
        cells.update({kind:[owner,*rect] for kind,rect in placements.items()})
        if selected and selected!=owner:
            continue
        folder=RESOURCES/dest
        folder.mkdir(parents=True,exist_ok=True)
        path=folder/'atlas.png'
        texture.save(path,optimize=True)
        if not path.with_suffix('.png.meta').exists():
            identity=str(uuid5(NAMESPACE_URL,'singularity/boss-visuals/'+owner))
            payload=json.dumps(original_meta,indent=2).replace(original_meta['uuid'],identity).replace('boss-signatures-v4','atlas')
            path.with_suffix('.png.meta').write_text(payload+'\n',encoding='utf-8')
        for ancestor in (folder,*folder.parents):
            if ancestor==RESOURCES:
                break
            stable_meta(ancestor,'directory')
    if not selected:
        catalog['pixelfx']={'path':'shared/vfx/boss-ground/pixelfx/texture','size':[272,720],'foreground':True}
        for name,row in [('steelSlash',0),('emberSlash',3)]:
            cells[name]=['pixelfx',4,4+72*row,264,64]
        cells['hitBurst']=['pixelfx',4,436,128,64]
        catalog['BEAST_HRAG']={'path':roots['BEAST_HRAG']+'/vfx/hrag-flames/texture','size':[1024,512]}
        cells['hragWick']=['BEAST_HRAG',8,264,496,240]
        cells['hragSweepFront']=['BEAST_HRAG',520,264,496,116]
        cells['hragSweepAsh']=['BEAST_HRAG',520,388,496,116]
        catalog['hragProjectile']={'path':roots['BEAST_HRAG']+'/vfx/hrag-fireball/texture','size':[512,256],'bossId':'BEAST_HRAG'}
        cells['hragFireball']=['hragProjectile',4,4,504,184]
        catalog['garethProjectile']={'path':roots['BOSS_GARETH']+'/vfx/long-spear/texture','size':[704,30],'bossId':'BOSS_GARETH','foreground':True}
        cells['garethSpear']=['garethProjectile',0,0,704,30]
        catalog['garethChargeDust']={'path':roots['BOSS_GARETH']+'/vfx/charge-dust/texture','size':[256,88],'bossId':'BOSS_GARETH'}
        cells['garethHoof']=['garethChargeDust',0,0,256,88]
        catalog['garethSabre']={'path':roots['BOSS_GARETH']+'/vfx/sabre-wave/texture','size':[384,672],'bossId':'BOSS_GARETH'}
        cells['garethSabreWave']=['garethSabre',4,4,376,376]
        cells['garethBreaker']=['garethSabre',4,388,376,88]
        cells['garethSpearWake']=['garethSabre',4,484,376,120]
        cells['garethSpearStream']=['garethSabre',4,612,376,48]
        catalog['garethGuard']={'path':roots['BOSS_GARETH']+'/vfx/guard-contact/texture','size':[512,256],'bossId':'BOSS_GARETH','foreground':True}
        cells['garethGuardSparks']=['garethGuard',0,0,256,256]
        cells['garethGuardGlint']=['garethGuard',256,0,256,256]
        catalog['nailosEffects']={'path':roots['BOSS_NAILOS']+'/vfx/atlas/texture','size':[1020,1020],'bossId':'BOSS_NAILOS'}
        nailos_cells=('Sweep','Slab','Impact','Hook','Chain',None,'Shards','Dust','WingWake')
        cells.update({'nailos'+name:['nailosEffects',4+340*(index%3),4+340*(index//3),332,332]
                      for index,name in enumerate(nailos_cells) if name})
        for index,name in enumerate(('Pillar','PillarBroken','PillarSplit')):
            cells['nailos'+name]=['nailosEffects',684+index*112,344,102,154]
        cells['nailosFooting']=['nailosEffects',684,514,332,158]
        RENDERED.write_text('/** Generated by tools/design/pack-boss-materials.py. */\n'
                         +'export const BOSS_MATERIAL_ATLASES='+json.dumps(catalog,indent=1)+' as const;\n'
                         +'export const BOSS_MATERIAL_CELLS={\n'
                         +''.join(f' {kind}:{json.dumps(cell)},\n' for kind,cell in cells.items())+'} as const;\n',encoding='utf-8')
        stable_meta(RENDERED,'typescript')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--owner', choices=['shared',*OWNERS])
    main(parser.parse_args().owner)

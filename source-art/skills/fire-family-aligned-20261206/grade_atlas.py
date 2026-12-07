import argparse
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


PALETTE = Path(__file__).resolve().parents[3] / 'src/cocos/assets/scripts/shared/assets/FireMagePalette.ts'
VALUES = (15, 59, 100, 137, 165, 194, 231)
ROLES = ('shadow', 'ember', 'body', 'flame', 'glint', 'peak', 'core')
# Painted atlas values differ by tile. Keep the bed and spent embers below the flame tips.
VALUE_SCALE = {3: .95, 6: .92, 7: .87, 8: 1.03, 10: 1.06, 11: .79, 15: .90}


def taper_meteor(tile):
    # The rock faces +U. Broaden its shoulder towards the tail and narrow its leading end
    # around the off-centre painted nose. Keep the nose at its original impact anchor.
    u = (0, 90, 132, 153, 174, 193, 210, 223, 237, 246, 256)
    x = (0, 75, 106, 127, 150, 174, 195, 214, 233, 246, 256)
    span = (1, 1, .97, .96, .96, .95, .86, .70, .50, .38, .38)
    edges = np.arange(257)
    sx, scale = np.interp(edges, x, u), np.interp(edges, x, span)
    axis = 138
    top, bottom = axis - axis / scale, axis + (256 - axis) / scale
    mesh = [((i, 0, i+1, 256), (sx[i], top[i], sx[i], bottom[i],
                                 sx[i+1], bottom[i+1], sx[i+1], top[i+1])) for i in range(256)]
    return tile.convert('RGBa').transform(tile.size, Image.Transform.MESH, mesh,
                                          Image.Resampling.BICUBIC).convert('RGBA')


def grade_atlas(source, output):
    swatches = dict(re.findall(r"(\w+):'#([0-9A-F]{6})'", PALETTE.read_text(encoding='utf-8')))
    def colours(roles):
        return np.array([[int(swatches[role][i:i+2], 16) for i in (0, 2, 4)] for role in roles])
    flame = colours(ROLES)
    # Retain the archived amber linework. The top two reference swatches come from the marked flame root.
    seal = colours(('shadow', 'ember', 'body', 'flame', 'sealGold', 'sealCore', 'core'))
    with Image.open(source) as image:
        original = np.array(image.convert('RGBA'))
    if original.shape != (1024, 1024, 4):
        raise ValueError('Expected the 1024 × 1024 player fire atlas.')

    result = original.copy()
    for tile in range(16):
        x, y = (tile % 4) * 256, (tile // 4) * 256
        colour = original[y:y+256, x:x+256, :3].astype(np.float32)
        red, green, blue = np.moveaxis(colour, -1, 0)
        # Warm pixels share the ramp. Keep grey smoke and rock in their original colours.
        fire = np.clip((red - blue - 9) / 48, 0, 1)
        if tile == 11:
            fire *= .34
        value = (.44 * red + .44 * green + .12 * blue) * VALUE_SCALE.get(tile, 1)
        stops, ramp = ((15, 62, 95, 113, 129, 143, 158), seal) if tile == 2 else (VALUES, flame)
        if tile == 2:
            fire *= np.clip((value - 61) / 66, 0, 1)
        if tile == 1:
            # Each quadrant is a jet frame. Only the painted, bright threads near its foot turn gold-white.
            v = ((np.arange(256) % 128) / 127)[:, None]
            root = np.clip((v - .44) / .34, 0, 1)
            value += 53 * root * np.clip((value - 90) / 76, 0, 1)
        remapped = np.stack([np.interp(value, stops, ramp[:, channel]) for channel in range(3)], axis=-1)
        graded = colour + (remapped - colour) * fire[..., None]
        if tile == 15:
            # The source already contains five vent openings in a fractured bed of basalt.
            # Use its warm pigment as the melt mask; the neutral rock must still break up the flow.
            heat = np.clip((red - blue - 11) / 61, 0, 1) * np.clip((red - 27) / 58, 0, 1)
            halo = np.asarray(Image.fromarray(np.rint(heat * 255).astype('uint8'))
                              .filter(ImageFilter.GaussianBlur(2)), dtype=np.float32) / 255
            melt = np.clip(heat ** .64 + .80 * halo, 0, 1)
            hot_value = np.interp(value, (15, 35, 60, 85, 115, 152), (42, 101, 153, 182, 207, 230))
            lava = np.stack([np.interp(hot_value, VALUES, flame[:, c]) for c in range(3)], axis=-1)
            graded += (lava - graded) * melt[..., None]
            # Thin out the broad painted soot apron so the real ground shows around each mouth.
            result[y:y+256, x:x+256, 3] = np.rint(original[y:y+256, x:x+256, 3] * (.45 + .55*melt))
        result[y:y+256, x:x+256, :3] = np.rint(graded).astype(np.uint8)

    atlas = Image.fromarray(result)
    rock = (0, 256, 256, 512)
    atlas.paste(taper_meteor(atlas.crop(rock)), rock)
    atlas.save(output, optimize=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Grade the original fire atlas and soften the soot around the five vents.')
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error('Use separate source and output paths.')
    grade_atlas(args.source, args.output)

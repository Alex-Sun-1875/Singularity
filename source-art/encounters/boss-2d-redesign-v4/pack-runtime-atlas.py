"""Pack the approved six-skill board's transparent layers for Cocos."""

import json
import uuid
from math import floor, pi, sin
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


source = Path(__file__).resolve().parent
production = source.parents[2] / "src/cocos/assets/resources/vfx/production"
atlas = Image.new("RGBA", (1024, 2560))
atlas.paste(Image.open(production / "boss-materials-v4.png"), (0, 0))
atlas.paste((255, 255, 255, 255), (1016, 504, 1020, 508))


def cell(index):
    with Image.open(source / "signature-rgba.png") as sheet:
        x, y = index % 3 * 512, index // 3 * 512
        return sheet.crop((x, y, x + 512, y + 512)).convert("RGBA")


def paste(image, box):
    x, y, width, height = box
    bounds = image.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    pic = image.crop(bounds).resize((width - 2, height - 2), Image.Resampling.LANCZOS)
    atlas.paste(pic, (x + 1, y + 1))


def beast_layers(image):
    jade_support = Image.new("L", image.size)
    jade_support.putdata([
        255 if a > 8 and g - r > 6 and b > r - 5 else 0
        for r, g, b, a in image.get_flattened_data()
    ])
    # Extend through each painted white core while preserving the separate
    # ivory contact flash and sand strokes below the claws.
    jade_support = jade_support.filter(ImageFilter.MaxFilter(19)).filter(ImageFilter.GaussianBlur(2))
    alpha = image.getchannel("A")
    claws, sand = image.copy(), image.copy()
    claws.putalpha(ImageChops.multiply(alpha, jade_support))
    sand.putalpha(ImageChops.multiply(alpha, ImageOps.invert(jade_support)))
    return claws, sand


# The former first signature cell has no runtime consumer. Keep both new
# strips within this cell so the neighboring materials retain their UVs.
with Image.open(source / "captain-fracture-strips.png") as strips:
    atlas.paste(strips, (8, 522))
paste(cell(1), (262, 518, 244, 244))
paste(cell(3), (518, 518, 244, 244))
paste(cell(4), (774, 518, 244, 244))
paste(Image.open(source.parent / "boss-2d-redesign-v3/roadblock-slash-translucent.png").convert("RGBA"), (518, 774, 244, 244))
claws, sand = beast_layers(cell(5))
paste(claws, (774, 774, 244, 244))
paste(sand, (500, 6, 208, 134))

# Keep the painted edges and aspect ratios when fitting the new effect layers.
def paste_fracture(image, box):
    x, y, width, height = box
    bounds = image.getchannel("A").point(lambda a: 255 if a > 14 else 0).getbbox()
    cropped = image.crop(bounds)
    alpha = cropped.getchannel("A").point(lambda a: 0 if a < 8 else a)
    stone = ImageOps.colorize(ImageOps.grayscale(cropped), "#171614", "#f1eee7").convert("RGBA")
    stone.putalpha(alpha)
    tile = ImageOps.contain(stone, (width - 4, height - 4), Image.Resampling.LANCZOS)
    atlas.paste(tile, (x + (width - tile.width) // 2, y + (height - tile.height) // 2))


with Image.open(source / "fracture-layers-source.png") as sheet:
    half = sheet.height // 2
    paste_fracture(sheet.crop((0, 0, sheet.width, half)), (8, 778, 488, 104))
    paste_fracture(sheet.crop((0, half, sheet.width, sheet.height)), (8, 886, 280, 130))

with Image.open(production / "ribbon-soft-v1.png") as ribbon:
    atlas.paste(ribbon.convert("RGBA").resize((32, 64), Image.Resampling.LANCZOS), (304, 893))


def release_cell(image, index):
    image = image.convert("RGBA")
    alpha = image.getchannel("A")
    bounds = alpha.point(lambda a: 255 if a >= 48 else 0).getbbox()
    if not bounds:
        raise ValueError(f"Missing Boss release texture in cell {index}")
    left, top, right, bottom = bounds
    sample = image.crop((max(0, left - 6), max(0, top - 6), min(image.width, right + 6), min(image.height, bottom + 6)))
    sample = sample.resize((236, 144), Image.Resampling.LANCZOS)
    alpha = sample.getchannel("A")
    edge = Image.new("L", sample.size)
    edge.putdata([round(255 * min(1, min(x, 235-x) / 16, min(y, 143-y) / 13)) for y in range(144) for x in range(236)])
    sample.putalpha(ImageChops.multiply(alpha, edge))
    atlas.paste(sample, (10 + (index % 4) * 252, 1034 + (index // 4) * 160))


with Image.open(source / "release-materials-source.png") as sheet:
    width, height = sheet.width // 3, sheet.height // 3
    for index in range(9):
        x, y = (index % 3) * width, (index // 3) * height
        release_cell(sheet.crop((x, y, x + width, y + height)), index)

with Image.open(production / "boss-brushwork-v7.png") as sheet:
    release_cell(sheet.crop((10, 777, 502, 1015)), 9)
    release_cell(sheet.crop((522, 521, 1014, 759)), 10)

silver = atlas.crop((518, 774, 762, 1018))
silver_edge = ImageOps.colorize(ImageOps.grayscale(silver), "#1d232a", "#f3f6f7").convert("RGBA")
silver_edge.putalpha(silver.getchannel("A"))
release_cell(silver_edge, 11)


def signature_cell(image, index):
    alpha = image.getchannel("A")
    bounds = alpha.point(lambda a: 255 if a >= 52 else 0).getbbox()
    if not bounds:
        raise ValueError(f"Missing review material in cell {index}")
    left, top, right, bottom = bounds
    sample = image.crop((max(0, left - 5), max(0, top - 5), min(image.width, right + 5), min(image.height, bottom + 5)))
    sample.putalpha(sample.getchannel("A").point(lambda a: max(0, round((a - 16) * 255 / 239))))
    if index in (0, 1, 4, 5):
        color = ImageOps.colorize(ImageOps.grayscale(sample), "#1e1d1c", "#e5dfd2").convert("RGBA")
        color.putalpha(sample.getchannel("A"))
        sample = Image.blend(sample, color, 0.62)
    if index == 2:
        sample = ImageOps.flip(sample)
    tile = ImageOps.contain(sample, (316, 108), Image.Resampling.LANCZOS)
    x = 8 + index % 3 * 342 + (320 - tile.width) // 2
    y = 1544 + index // 3 * 120 + (112 - tile.height) // 2
    atlas.paste(tile, (x, y))


with Image.open(source / "review-signatures-source.png") as sheet:
    for index in range(6):
        column, row = index % 3, index // 3
        signature_cell(sheet.crop((column * sheet.width // 3, row * sheet.height // 2,
                                   (column + 1) * sheet.width // 3, (row + 1) * sheet.height // 2)), index)


with Image.open(source / "review-signatures-matched-source.png") as sheet:
    for index in range(4):
        column, row = index % 2, index // 2
        sample = sheet.crop((column * sheet.width // 2, row * sheet.height // 2,
                             (column + 1) * sheet.width // 2, (row + 1) * sheet.height // 2))
        bounds = sample.getchannel("A").point(lambda a: 255 if a > 25 else 0).getbbox()
        if not bounds:
            raise ValueError(f"Missing matched Boss material in cell {index}")
        sample = sample.crop(bounds)
        sample.putalpha(sample.getchannel("A").point(lambda a: max(0, round((a - 12) * 255 / 243))))
        if index in (1, 2):
            sample = ImageOps.flip(sample)
        # Use the whole UV region. Earlier strips lost useful depth to empty padding.
        tile = sample.resize((366, 112), Image.Resampling.LANCZOS)
        atlas.paste(tile, (10 + column * 512, 1802 + row * 128))

def low_crosscut_relief(track, face_compression):
    """Lower the painted slab faces while keeping the authored alpha footprint."""
    alpha = track.getchannel("A")
    opacity = alpha.load()
    pixels = track.load()
    soft_light = ImageChops.multiply(track.convert("L"), alpha).filter(ImageFilter.GaussianBlur(5))
    soft_alpha = alpha.filter(ImageFilter.GaussianBlur(5))
    broad_light, broad_alpha = soft_light.load(), soft_alpha.load()
    adjusted = track.copy()
    output = adjusted.load()
    # Match the arena's grey cast while preserving the warm component of pale stone.
    tint = (-4.5, 4.5, 3.5)
    for x in range(track.width):
        solid = [y for y in range(track.height) if opacity[x, y] >= 224]
        first, last = (solid[0], solid[-1]) if solid else (0, 0)
        relief = face_compression * min(1, x / (track.width * .36))
        for y in range(track.height):
            a = opacity[x, y]
            if not a:
                continue
            source_y = y
            if first < y < last:
                height = last - first
                position = (y - first) / height
                source_y -= relief * height * sin(pi * position) ** 2
            sample = floor(source_y)
            fraction = source_y - sample
            upper = pixels[x, sample]
            lower = pixels[x, min(sample + 1, track.height - 1)]
            ambient = broad_light[x, y] * 255 / max(1, broad_alpha[x, y])
            shadow_lift = min(24, max(-5, 139 - ambient) * .52) * (a / 255)
            channels = [round(max(0, min(255, top + (bottom - top) * fraction + shadow_lift + grade)))
                        for top, bottom, grade in zip(upper, lower, tint)]
            output[x, y] = (*channels, a)
    return adjusted


with Image.open(source.parents[1] / "chapters/chapter-01/bosses/grey-captain/vfx/captain-crosscut-design-decals.png") as strips:
    strip_height = strips.height // 2
    for row in range(2):
        track = strips.crop((0, row * strip_height, strips.width, (row + 1) * strip_height))
        atlas.paste(low_crosscut_relief(track, .065 if row == 0 else .075), (12, 2060 + row * 256))

# Keep the captain's broad contact dust in the same cool stone palette as the decals.
captain_dust_source = atlas.crop((8, 352, 488, 496))
captain_dust = captain_dust_source.resize((108, 108), Image.Resampling.LANCZOS)
grey_dust = ImageOps.colorize(ImageOps.grayscale(captain_dust), "#302f2a", "#a49f92").convert("RGBA")
alpha = captain_dust.getchannel("A")
scattered_dust = alpha.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(4))
grey_dust.putalpha(ImageChops.lighter(alpha, scattered_dust.point(lambda a: round(a * .72))))
atlas.paste(grey_dust, (394, 1798))

# A second pass of the dust painting breaks up the long radial streaks of the sweep.
sweep_light = ImageOps.grayscale(captain_dust)
limestone_dust = ImageOps.colorize(sweep_light, "#34302b", "#b5ad98").convert("RGBA")
limestone_dust.putalpha(alpha.point(lambda a: round(a * .96)))
diffuse_light = ImageOps.mirror(sweep_light).rotate(18, resample=Image.Resampling.BICUBIC)
diffuse_dust = ImageOps.colorize(diffuse_light.filter(ImageFilter.GaussianBlur(2)), "#8c7f69", "#e6ddc9").convert("RGBA")
diffuse_alpha = ImageOps.mirror(scattered_dust).rotate(18, resample=Image.Resampling.BICUBIC)
diffuse_dust.putalpha(diffuse_alpha.point(lambda a: round(a * .47)))
atlas.paste(Image.alpha_composite(diffuse_dust, limestone_dust), (394, 1926))

# Lift the original painted dust and isolate three of its stone faces for the sweep.
front = captain_dust_source.resize((120, 112), Image.Resampling.LANCZOS)
front_color = ImageOps.colorize(ImageOps.grayscale(front), "#352e28", "#e0d6bf").convert("RGBA")
front_color.putalpha(front.getchannel("A"))
atlas.paste(front_color, (896, 1802))

chip_silhouettes = [
    [(137, 78), (145, 77), (152, 81), (157, 89), (159, 95), (151, 98), (143, 96), (136, 90), (135, 84)],
    [(327, 82), (331, 74), (339, 69), (348, 65), (352, 69), (353, 75), (347, 80), (337, 86), (330, 86)],
    [(351, 114), (355, 105), (364, 101), (374, 99), (381, 98), (382, 101), (377, 108), (369, 115), (361, 118), (355, 119)],
]
for index, silhouette in enumerate(chip_silhouettes):
    mask = Image.new("L", captain_dust_source.size)
    ImageDraw.Draw(mask).polygon(silhouette, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(.45))
    bounds = mask.getbbox()
    chip = ImageOps.colorize(captain_dust_source.crop(bounds).convert("L"), "#3f3731", "#d8cdb4").convert("RGBA")
    chip.putalpha(mask.crop(bounds))
    chip.thumbnail((31, 31), Image.Resampling.LANCZOS)
    atlas.paste(chip, (894 + index * 40 + (36-chip.width)//2, 1924 + (36-chip.height)//2))

# The original branching arc becomes a short electrical fork along a water crest.
filament = atlas.crop((262, 518, 506, 762)).transpose(Image.Transpose.ROTATE_90)
filament = filament.crop(filament.getchannel("A").getbbox()).resize((120, 80), Image.Resampling.LANCZOS)
filament_color = ImageOps.colorize(filament.convert("L"), "#577a96", "#e0f1ff").convert("RGBA")
filament_color.putalpha(filament.getchannel("A"))
atlas.paste(filament_color, (896, 1964))

name = "boss-signatures-v4"
atlas.save(source / f"{name}.png", optimize=True)
meta = json.loads((production / "boss-materials-v4.png.meta").read_text(encoding="utf-8"))
asset_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "singularity/vfx/production/boss-signatures-v4"))
encoded = json.dumps(meta, indent=2).replace(meta["uuid"], asset_id).replace("boss-materials-v4", name)
(source / f"{name}.png.meta").write_text(encoded + "\n", encoding="utf-8")

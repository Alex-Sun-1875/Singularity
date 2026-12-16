"""Pack the approved Third Cup exterior into one mip-safe street texture."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

here = Path(__file__).resolve().parent
terrain = here.parents[3] / 'src/cocos/assets/resources/flat2d/terrain-v1'
sheet = Image.open(here / 'facades.png').convert('RGBA')
kit = Image.open(terrain / 'stonebridge-house-kit.jpg').convert('RGBA')
atlas = Image.new('RGBA', (2048, 1024))


def pack(x, y, w, h, source):
    # Duplicate edge texels for the reduced mip levels on both sides of seams.
    image = source.resize((w, h), Image.Resampling.LANCZOS)
    border = np.pad(np.asarray(image), ((8, 8), (8, 8), (0, 0)), mode='edge')
    atlas.paste(Image.fromarray(border), (x - 8, y - 8))


def cutout(rect):
    # Remove cyan just from the two isolated props, retaining the teal cloth.
    rgb = np.asarray(sheet.crop(rect), dtype=np.float32)[:, :, :3]
    cyan = np.minimum(rgb[:, :, 1], rgb[:, :, 2]) - rgb[:, :, 0]
    alpha = np.clip((183 - cyan) / 126, 0, 1)
    rgb = (rgb - (1 - alpha[:, :, None]) * [0, 248, 246]) / np.maximum(.1, alpha[:, :, None])
    rgb[alpha < .45] = [72, 38, 15]
    return Image.fromarray(np.dstack((rgb.clip(0, 255), alpha * 255)).astype('uint8'))


pack(8, 8, 1536, 328, sheet.crop((0, 1, 1536, 339)))
pack(8, 352, 1536, 328, sheet.crop((0, 342, 1536, 680)))
pack(8, 696, 408, 320, cutout((558, 683, 976, 1009)))
pack(432, 696, 480, 320, cutout((1027, 702, 1515, 1017)))
pack(928, 696, 432, 304, sheet.crop((2, 715, 432, 1012)))
pack(1376, 696, 160, 160, kit.crop((512, 0, 768, 256)))
pack(1376, 872, 160, 144, kit.crop((256, 0, 512, 256)))
pack(1560, 8, 256, 256, kit.crop((0, 0, 256, 256)))
# Rectify the foreshortened brass rose on the approved gable.
rose = Image.open(here / 'exterior.png').convert('RGBA').transform(
    (128, 128), Image.Transform.QUAD, (1167, 379, 1167, 475, 1255, 438, 1255, 342),
    Image.Resampling.BICUBIC)
mask = Image.new('L', rose.size)
ImageDraw.Draw(mask).ellipse((3, 3, 124, 124), fill=255)
rose.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
pack(1832, 8, 128, 128, rose)
atlas.save(terrain / 'third-cup-exterior.png')

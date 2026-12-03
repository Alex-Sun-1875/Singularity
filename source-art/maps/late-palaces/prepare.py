from pathlib import Path
from PIL import Image

source = Path(__file__).resolve().parent
runtime = source.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
atlas = Image.new('RGB', (1024, 1024))


def add_sheet(name, columns, start):
    sheet = Image.open(source / name).convert('RGB')
    w, h = sheet.size
    for i in range(columns * columns):
        col, row = i % columns, i // columns
        tile = sheet.crop((col*w//columns+2, row*h//columns+2, (col+1)*w//columns-2, (row+1)*h//columns-2))
        index = start + i
        x, y = index % 4 * 256, round((index // 4) * 1024 / 5)
        height = round((index // 4 + 1) * 1024 / 5) - y
        atlas.paste(tile.resize((256, height), Image.Resampling.LANCZOS), (x, y))


add_sheet('palace-surfaces-source.png', 4, 0)
add_sheet('vault-reliefs-source.png', 2, 16)
atlas.save(runtime / 'palace-finishes.jpg', quality=91, subsampling=0, optimize=True)

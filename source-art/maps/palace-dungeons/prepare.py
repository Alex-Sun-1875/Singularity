from pathlib import Path
from PIL import Image, ImageOps

source = Path(__file__).resolve().parent
runtime = source.parents[2] / 'src/cocos/assets/resources/flat2d/terrain-v1'
with Image.open(source / 'masonry-source.png') as walls:
    atlas = Image.new('RGB', (1024, 1024))
    # Inset each generated swatch before resizing to avoid hairline seams.
    for row in range(4):
        for col in range(4):
            x, y = walls.size
            sample = walls.crop((round(col*x/4)+2, round(row*y/4)+2,
                                 round((col+1)*x/4)-2, round((row+1)*y/4)-2))
            if row == 0 and col in (0, 2, 3):
                # Basalt, bedding and the cut-rock shadow share neutral mineral
                # colours. Preserve the silver in the mirror fittings.
                stone = ImageOps.colorize(sample.convert('L'), '#050504', '#e9e4dc')
                sample = Image.blend(sample.convert('RGB'), stone, .8)
            atlas.paste(sample.resize((256,256), Image.Resampling.LANCZOS), (col*256,row*256))
    atlas.save(runtime / 'dungeon-masonry.jpg', quality=92, subsampling=0, optimize=True)

with Image.open(source / 'relics-source.png') as props:
    for col, kind in enumerate(('armory','mirror','command')):
        tile = props.crop((round(col*props.width/3),0,round((col+1)*props.width/3),props.height))
        bounds = tile.getchannel('A').point(lambda v: 255 if v>24 else 0).getbbox()
        cut = tile.crop((max(0,bounds[0]-2), max(0,bounds[1]-2),
                         min(tile.width,bounds[2]+2), min(tile.height,bounds[3]+2)))
        cut.thumbnail((500,500), Image.Resampling.LANCZOS)
        sprite = Image.new('RGBA',(512,512))
        sprite.paste(cut,((512-cut.width)//2,508-cut.height))
        sprite.save(runtime / ('dungeon-relic-'+kind+'.png'),optimize=True)

with Image.open(source / 'stone-faces-source.png') as floors:
    floor_atlas=Image.new('RGB',(1024,1024))
    for i in range(4):
        c,r=i%2,i//2
        sample=floors.crop((c*floors.width//2+2,r*floors.height//2+2,
                            (c+1)*floors.width//2-2,(r+1)*floors.height//2-2))
        floor_atlas.paste(sample.resize((512,512),Image.Resampling.LANCZOS),(512*c,512*r))
    floor_atlas.save(runtime/'dungeon-floors.jpg',quality=90,subsampling=0,optimize=True)

for name in ('fractured-bed','salvaged-flags'):
    with Image.open(source/(name+'-source.png')) as rock:
        rgb=rock.convert('RGB')
        soot=ImageOps.colorize(rgb.convert('L'), '#080809', '#c1c1be')
        Image.blend(rgb,soot,.76).resize((1024,1024),Image.Resampling.LANCZOS).save(
            runtime/('crypt-'+name+'.jpg'),quality=89,subsampling=0,optimize=True)

with Image.open(source/'midnight-bed-source.png') as bed:
    bed.convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS).save(
        runtime/'crypt-midnight-bed.jpg',quality=91,subsampling=0,optimize=True)

with Image.open(source/'furnishings-source.png') as sheet:
    for k,kind in enumerate(('armory','mirror','command')):
        pair=Image.new('RGBA',(1024,512))
        for j in range(2):
            i=k*2+j
            tile=sheet.crop((i%3*sheet.width//3,i//3*sheet.height//2,
                             (i%3+1)*sheet.width//3,(i//3+1)*sheet.height//2))
            bounds=tile.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox()
            cut=tile.crop(bounds)
            cut.thumbnail((500,496),Image.Resampling.LANCZOS)
            pair.paste(cut,(j*512+(512-cut.width)//2,508-cut.height))
        pair.save(runtime/('dungeon-furnishings-'+kind+'.png'),optimize=True)

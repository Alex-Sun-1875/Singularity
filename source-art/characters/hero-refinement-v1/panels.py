"""Prepare Blender comparisons outside the project, preserving the painted UI."""
from pathlib import Path
from PIL import Image,ImageDraw
import sys
here=Path(__file__).resolve().parent
renders=here.parents[3]/'Singularity-asset-archive/work/casting-stride/review'
if '--output' in sys.argv:renders=Path(sys.argv[sys.argv.index('--output')+1]).resolve()
root=(renders/'panels').resolve()
if root.is_relative_to(here.parents[2]):
    raise SystemExit('Use a review directory outside the project.')
ui=root/'ui/quiet-bronze'
hud=root/'portraits'
for folder in (ui,hud):folder.mkdir(parents=True,exist_ok=True)
L=Image.Resampling.LANCZOS
def publish(im,p):
    assert im.mode=='RGBA'
    if p.exists():assert Image.open(p).size==im.size
    im.save(p,optimize=True)
for style in ('dante','nero','vergil','curly'):
    full=Image.open(renders/(style+'-figure.png')).convert('RGBA')
    assert full.size==(664,1350)
    # The same square is composited onto both the full costume and the collar.
    # Leave a small overlap below the ears for bilinear filtering in Cocos.
    assert full.getbbox()[0] >= 74 and full.getbbox()[2] <= 594
    top=full.crop((239,58,429,248))
    assert top.getbbox()[1]>0
    publish(top.resize((256,256),L),ui/('appearance-hair-'+style+'.png'))
    if style=='dante':
        frame=(74,64,594,1329)
        publish(full.crop(frame).resize((369,1024),L),ui/'prep-dressing-hero-v2.png')
        body=full.copy()
        body.paste((0,0,0,0),(239,58,429,239))
        publish(body.crop(frame).resize((369,1024),L),ui/'opening-attire.png')
        publish(body.crop((221,55,453,280)).resize((213,207),L),ui/'opening-collar.png')
    face=Image.open(renders/(style+'-bust.png')).convert('RGBA')
    portrait=Image.new('RGBA',(640,640),(192,179,166,255))
    portrait.alpha_composite(face)
    mask=Image.new('L',(640,640)); ImageDraw.Draw(mask).ellipse((0,0,639,639),fill=255)
    portrait.putalpha(mask)
    publish(portrait.resize((502,502),L),hud/('raphael-hair-'+style+'-v1.png'))

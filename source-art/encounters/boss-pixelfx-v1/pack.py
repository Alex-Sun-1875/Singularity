"""Register six painted brush strips and eight baked PixelFX hit frames."""
from pathlib import Path
from PIL import Image
import sys

here = Path(__file__).resolve().parent
output = here.parents[2]/'src/cocos/assets/resources/shared/vfx/boss-ground/pixelfx.png'
source = Image.open(here/'blade-source.png').convert('RGBA')
hits = Image.open(sys.argv[1] if len(sys.argv)>1 else here/'impact.png').convert('RGBA')
assert source.size == (1536,1024) and hits.size == (136,576)
sheet = Image.new('RGBA',(272,720))
# Align the cutting edge at the same height in the light, dense and trailing art.
for i,y in enumerate([107,266,440,584,728,893]):
    line = source.crop((0,y-49,1536,y+103))
    line.putalpha(line.getchannel('A').point(lambda a: 0 if a<9 else min(255, a*1.15)))
    line = line.resize((264,64), Image.Resampling.LANCZOS)
    sheet.paste(line,(4,72*i+4))
for i in range(8):
    sheet.paste(hits.crop((0,i*72,136,i*72+72)),(i%2*136,432+i//2*72))
sheet.save(output,optimize=True)

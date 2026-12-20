"""Encode unchanged Cocos frames. Preview GIF samples every second game frame."""
from pathlib import Path
import sys
import json
from fractions import Fraction
import av
from PIL import Image,ImageOps

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work

out=Path(__file__).resolve().parent
follow='--follow' in sys.argv
shallow='--shallow' in sys.argv
fan=shallow or '--fan' in sys.argv
refit=fan or '--refit' in sys.argv
if shallow:out=out.parent/'warrior-ultimate-shallow-fan'
elif fan:out=out.parent/'warrior-ultimate-halfmoon-fan'
elif refit:out=out.parent/'warrior-ultimate-halfmoon-reference-fit'
out=art_work.directory(out.relative_to(art_work.REPO))
tmp=art_work.path(('halfmoon-shallow-fan-range' if shallow else 'halfmoon-fan-range' if fan else 'halfmoon-refit-range' if refit else 'halfmoon-training-20261205')+('' if follow else '-front'))
name='training-follow' if follow else 'training-rank5'
paths=sorted(tmp.glob('[0-9][0-9][0-9].png'))
report=json.loads((out/('training-follow.json' if follow else 'training.json')).read_text('utf8'))
assert len(paths)==report['frames']
fps=report['fps']
with Image.open(paths[0]) as img:
    size=img.size
with av.open(str(out/(name+'.mp4')),'w',options={'movflags':'+faststart'}) as video:
    stream=video.add_stream('libx264',rate=fps,options={'crf':'17','preset':'fast'})
    stream.width,stream.height=size; stream.pix_fmt='yuv420p'
    for p in paths:
        with Image.open(p) as im:
            frame=av.VideoFrame.from_image(im.convert('RGB'))
        for packet in stream.encode(frame):video.mux(packet)
    for packet in stream.encode():video.mux(packet)
with av.open(str(out/(name+'.mp4'))) as video:
    decoded=sum(1 for _ in video.decode(video=0))
assert decoded==len(paths)
if follow:
    print('follow camera',decoded,size);sys.exit(0)
shots=[Image.open(p).convert('RGB').resize((844,390),Image.Resampling.LANCZOS) for p in paths[::2]]
atlas=Image.new('RGB',(211*9,98*((len(shots)+8)//9)))
for i,im in enumerate(shots):
    atlas.paste(im.resize((211,98)),(211*(i%9),98*(i//9)))
pal=atlas.quantize(256,method=Image.Quantize.MEDIANCUT)
gif=[f.quantize(palette=pal,dither=Image.Dither.NONE) for f in shots]
times=[(round((i+1)*100/30)-round(i*100/30))*10 for i in range(len(shots))]
gif[0].save(out/(name+'.gif'),save_all=True,append_images=gif[1:],duration=times,loop=0,optimize=False,disposal=1)
print('mp4',decoded,size,'GIF duration',sum(times))

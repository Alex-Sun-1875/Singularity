from pathlib import Path
from PIL import Image
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import art_work
ART_OUT = art_work.output(__file__)

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
(HERE/'inputs').mkdir(parents=True,exist_ok=True)
(HERE/'raw').mkdir(exist_ok=True)
(art_work.directory(ART_OUT, 'media')).mkdir(exist_ok=True)
src=art_work.path('fire-kit-showcase-v19/current/FIR_03/000.jpg')
Image.open(src).crop((210,60,660,450)).save(HERE/'inputs/native-player-crop.png')
print(HERE/'inputs/native-player-crop.png')

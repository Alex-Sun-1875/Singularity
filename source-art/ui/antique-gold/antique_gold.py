"""Shared metal swatches sampled from the original double-gold-frame-v6 painting."""
from pathlib import Path
from PIL import Image

REFERENCE = Path(__file__).resolve().parents[3] / 'src/cocos/assets/resources/ui/quiet-bronze/double-gold-frame-v6.png'
with Image.open(REFERENCE) as art:
    face = art.convert('RGB')
    GROOVE = face.getpixel((5, 256))
    SHADE, INNER, BODY, METAL, CREST = [face.getpixel((256, y)) for y in (1, 12, 5, 2, 3)]

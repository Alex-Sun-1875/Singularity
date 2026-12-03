"""Supply the offline shore and cave tracer with filtered RGB from the original art."""
import sys
from pathlib import Path

from PIL import Image, ImageFilter

if __name__ == "__main__":
    source_dir = Path(__file__).resolve().parents[3] / "source-art/maps/landscape-palette/atlas-masters"
    for sheet in ("stonebridge", "highlands", "undercity"):
        with Image.open(source_dir / (sheet + ".png")) as source:
            field = source.convert("RGB").filter(ImageFilter.GaussianBlur(1.7))
            field = field.resize((240, 160), Image.Resampling.LANCZOS)
            sys.stdout.buffer.write(field.quantize(64).convert("RGB").tobytes())

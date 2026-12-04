"""Export full weapon paintings with spare background for different sidebar shapes."""
from pathlib import Path
from PIL import Image
import numpy as np

here = Path(__file__).resolve().parent
out = here.parents[2] / "src/cocos/assets/resources/ui/skill-paintings"
out.mkdir(parents=True, exist_ok=True)
sheet = Image.open(here / "weapon-sheet.png").convert("RGB")
w, h = sheet.width // 2, sheet.height // 2
for i, family in enumerate(("war", "bow", "fir", "thu")):
    x, y = i % 2 * w, i // 2 * h
    core = sheet.crop((x, y, x+w, y+h)).resize((480, 360), Image.Resampling.LANCZOS)
    # Only extend the outermost background pixels. The full central panel stays intact.
    padded = np.pad(np.asarray(core), ((140, 140), (144, 144), (0, 0)), mode="edge")
    yy, xx = np.ogrid[:640, :768]
    dx = np.maximum(0, np.maximum(144-xx, xx-623)) / 144
    dy = np.maximum(0, np.maximum(140-yy, yy-499)) / 140
    weight = (1 - np.minimum(1, np.hypot(dx, dy)))[:, :, None]
    matte = np.array([22, 17, 14])
    Image.fromarray(np.rint(matte + (padded-matte) * weight).astype("uint8")).save(out / (family+".png"), optimize=True)

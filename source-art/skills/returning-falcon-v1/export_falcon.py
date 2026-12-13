"""Export the silver-white and teal portrait and the continuous in-flight painting."""
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image


HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[2] / "src/cocos/assets/resources/vfx/production/returning-falcon-v1.png"
ICON = HERE.parents[1] / "ui/rounded-skill-icons/originals/rpg-bow-06-painted-v5.png"


def silver_teal(image):
    """Tone silver feathers and pale wind together, retaining the gold eye and rim."""
    rgba = np.asarray(image.convert("RGBA")).copy()
    rgb = rgba[:, :, :3].astype(np.float32)
    y = np.asarray(image.convert("L"))
    # Strongest colour in the midtones. Keep the tips and speculars near silver.
    palette = [(0, 0, 0), (23, 36, 40), (44, 74, 79), (72, 113, 117),
               (106, 152, 152), (148, 188, 185), (199, 220, 219),
               (238, 245, 245), (255, 255, 255)]
    levels = [0, 32, 64, 96, 128, 160, 192, 224, 255]
    ramp = np.stack([np.interp(np.arange(256), levels, c) for c in zip(*palette)], axis=1)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    weight = np.clip((67 - chroma) / 43, 0, 1) * np.clip(y / 44, 0, 1)
    rgba[:, :, :3] = np.rint(rgb + (ramp[y] - rgb) * weight[:, :, None])
    return Image.fromarray(rgba)


if __name__ == "__main__":
    manifest = HERE / "provenance.json"
    data = json.loads(manifest.read_text(encoding="utf-8"))
    with Image.open(HERE / "silver-dive.png") as image:
        if image.mode != "RGBA" or image.size != (1536, 1024):
            raise ValueError("Expected the full 1536 x 1024 RGBA painting")
        silver_teal(image.resize((768, 512), Image.Resampling.LANCZOS)).save(OUTPUT, optimize=True)
    with Image.open(HERE / "returning-falcon.png") as sheet:
        portrait = sheet.crop(data["iconCrop"]).resize((256, 256), Image.Resampling.LANCZOS)
        silver_teal(portrait).save(ICON, optimize=True)
    data["activeArt"].update(
        method="Full-frame Lanczos downsample, silver-white highlights and soft teal shadows, original alpha. Single painting.",
        sha256=hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
        iconSha256=hashlib.sha256(ICON.read_bytes()).hexdigest(),
    )
    manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

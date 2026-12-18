"""Resize stock photos for the Sundance site and save WebP (quality 80) plus JPG.

Usage:
  1. Put the original downloads in sundance/images/src/ named
     hero.jpg, architectural.jpg, class4.jpg, metal.jpg
  2. Run from the repo root:  python3 tools/process-photos.py
  3. Swap each placeholder slot in sundance/index.html for the <picture>
     snippet in sundance/CREDITS.md.

Requires Pillow (pip install Pillow).
"""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sundance" / "images" / "src"
OUT = ROOT / "sundance" / "images"

# name: (aspect width, aspect height, output widths in px)
# Widths cover each slot at 1x and 2x across the 375, 768 and 1280 layouts.
JOBS = {
    "hero": (4, 5, [400, 760, 1380]),
    "architectural": (16, 10, [400, 800, 1240]),
    "class4": (16, 10, [400, 800, 1240]),
    "metal": (16, 10, [400, 800, 1240]),
}


def crop_to_ratio(img, rw, rh):
    w, h = img.size
    target = rw / rh
    if w / h > target:
        new_w = round(h * target)
        left = (w - new_w) // 2
        return img.crop((left, 0, left + new_w, h))
    new_h = round(w / target)
    top = (h - new_h) // 2
    return img.crop((0, top, w, top + new_h))


def main():
    for name, (rw, rh, widths) in JOBS.items():
        src = next((p for p in SRC.glob(name + ".*")), None)
        if not src:
            print(f"skip {name}: no file in {SRC}")
            continue
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        img = crop_to_ratio(img, rw, rh)
        for w in widths:
            if w > img.width:
                print(f"note {name}: source is {img.width}px wide, {w}px output is upscaled")
            h = round(w * rh / rw)
            out = img.resize((w, h), Image.LANCZOS)
            out.save(OUT / f"{name}-{w}.webp", "WEBP", quality=80, method=6)
            out.save(OUT / f"{name}-{w}.jpg", "JPEG", quality=80, optimize=True, progressive=True)
            print(f"wrote {name}-{w}.webp and .jpg ({w}x{h})")


if __name__ == "__main__":
    main()

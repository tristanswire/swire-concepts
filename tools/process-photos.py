"""Resize stock photos for the concept sites and save WebP plus JPG.

Usage:
  1. Put the original downloads in <site>/images/src/:
       sundance: hero.jpg, architectural.jpg, class4.jpg, metal.jpg
       coffee:   hero.jpg, cafe.jpg, crossing.png, clearfork.png, slowwater.png
  2. Run from the repo root. The site name comes first and defaults to
     sundance when left out:
       python3 tools/process-photos.py                    (every sundance output)
       python3 tools/process-photos.py hero metal         (only those sundance outputs)
       python3 tools/process-photos.py coffee             (every coffee output)
       python3 tools/process-photos.py coffee hero-wide   (one coffee output)
  3. Each slot in <site>/index.html already points at these file names.

JPG is saved at quality 80. WebP starts at quality 80 and steps down by 5
for any file where the WebP would be larger than its JPG.

Requires Pillow (pip install Pillow).
"""
import io
import sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent

# Each output: source file, crop ratio, widths in px, focus point and zoom.
# Focus is the point the crop centers on, as a fraction of width and height.
# Zoom is the crop size as a fraction of the largest crop that fits; below 1
# it crops in, which lets an off-center subject sit in the middle.
# Widths cover each slot at 1x and 2x across the 375, 768 and 1280 layouts.
SITES = {
    "sundance": {
        # Phones and desktop: 4:5 beside or under the hero text.
        "hero": dict(src="hero", ratio=(4, 5), widths=[400, 760, 1380], focus=(0.636, 0.325), zoom=0.72),
        # Tablets (600 to 1023px): full-width 16:10 under the hero text.
        "hero-wide": dict(src="hero", ratio=(16, 10), widths=[760, 1200, 1900], focus=(0.636, 0.325), zoom=0.72),
        "architectural": dict(src="architectural", ratio=(16, 10), widths=[400, 800, 1240], focus=(0.5, 0.52), zoom=1),
        "class4": dict(src="class4", ratio=(16, 10), widths=[400, 800, 1240], focus=(0.3, 0.66), zoom=0.6),
        "metal": dict(src="metal", ratio=(16, 10), widths=[400, 800, 1240], focus=(0.5, 0.5), zoom=1),
    },
    "coffee": {
        # Phones and desktop: 4:5 beside or under the hero text.
        "hero": dict(src="hero", ratio=(4, 5), widths=[400, 800, 1120], focus=(0.5, 0.52), zoom=1),
        # Tablets (600 to 1023px): full-width 16:10, centered on the kettle and filter.
        "hero-wide": dict(src="hero", ratio=(16, 10), widths=[760, 1200, 1900], focus=(0.5, 0.41), zoom=1),
        # Cafe: 5:4 beside the cafe text, or full width below 1024px.
        "cafe": dict(src="cafe", ratio=(5, 4), widths=[480, 800, 1200, 1600], focus=(0.5, 0.58), zoom=0.9),
        # Product cards: 4:5, 280 to 560px wide (one column up to 663px,
        # then two, then three from 1028px). The originals are 1122px wide.
        "crossing": dict(src="crossing", ratio=(4, 5), widths=[400, 800, 1120], focus=(0.5, 0.5), zoom=1),
        "clearfork": dict(src="clearfork", ratio=(4, 5), widths=[400, 800, 1120], focus=(0.5, 0.5), zoom=1),
        "slowwater": dict(src="slowwater", ratio=(4, 5), widths=[400, 800, 1120], focus=(0.5, 0.5), zoom=1),
    },
}

JPG_QUALITY = 80
WEBP_START = 80
WEBP_FLOOR = 40


def crop(img, rw, rh, fx, fy, zoom):
    w, h = img.size
    target = rw / rh
    if w / h > target:
        cw, ch = h * target, h
    else:
        cw, ch = w, w / target
    cw, ch = round(cw * zoom), round(ch * zoom)
    left = max(0, min(w - cw, round(w * fx - cw / 2)))
    top = max(0, min(h - ch, round(h * fy - ch / 2)))
    return img.crop((left, top, left + cw, top + ch))


def encode(img, fmt, **opts):
    buf = io.BytesIO()
    img.save(buf, fmt, **opts)
    return buf.getvalue()


def main(site, names):
    jobs = SITES[site]
    src_dir = ROOT / site / "images" / "src"
    out_dir = ROOT / site / "images"
    for name in names:
        job = jobs[name]
        src = next((p for p in src_dir.glob(job["src"] + ".*")), None)
        if not src:
            print(f"skip {name}: no {job['src']} file in {src_dir}")
            continue
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        rw, rh = job["ratio"]
        img = crop(img, rw, rh, *job["focus"], job["zoom"])
        for w in job["widths"]:
            if w > img.width:
                print(f"note {name}: crop is {img.width}px wide, {w}px output is upscaled")
            h = round(w * rh / rw)
            out = img.resize((w, h), Image.LANCZOS)
            jpg = encode(out, "JPEG", quality=JPG_QUALITY, optimize=True, progressive=True)
            q = WEBP_START
            webp = encode(out, "WEBP", quality=q, method=6)
            while len(webp) > len(jpg) and q > WEBP_FLOOR:
                q -= 5
                webp = encode(out, "WEBP", quality=q, method=6)
            (out_dir / f"{name}-{w}.jpg").write_bytes(jpg)
            (out_dir / f"{name}-{w}.webp").write_bytes(webp)
            print(f"{name}-{w} ({w}x{h}): jpg {len(jpg) / 1024:.1f} KB, webp q{q} {len(webp) / 1024:.1f} KB")


if __name__ == "__main__":
    args = sys.argv[1:]
    site = args.pop(0) if args and args[0] in SITES else "sundance"
    wanted = args or list(SITES[site])
    unknown = [n for n in wanted if n not in SITES[site]]
    if unknown:
        sys.exit(f"unknown {site} output(s): {', '.join(unknown)}. Choose from: {', '.join(SITES[site])}")
    main(site, wanted)

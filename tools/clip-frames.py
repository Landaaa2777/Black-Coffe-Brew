"""Black Coffee Brew: cut a stretch of a Gemini video into scroll frames (images/seq/<name>/0001.webp ...).

    python tools/clip-frames.py <frames folder> images/seq/world --first 22 --last 173 --width 1280

Frames come from tools/video-frames.py (f0001.png ...). --first..--last are kept in order; --step 2 keeps
every second one. End --last where everything has settled, so the scrub ends on a still picture.
For a picture that fills the screen, sharpen the frames with tools/upscale.py first, cut them from
that folder at --width 1920 and pass --sharpen 0 (Real-ESRGAN has already sharpened them).
Needs Pillow.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument("source")
ap.add_argument("out")
ap.add_argument("--first", type=int, required=True)
ap.add_argument("--last", type=int, required=True)
ap.add_argument("--step", type=int, default=1)
ap.add_argument("--width", type=int, default=1280)
ap.add_argument("--quality", type=int, default=78)
ap.add_argument("--sharpen", type=int, default=30, help="unsharp mask strength in percent; 0 for none")
args = ap.parse_args()

src, out = Path(args.source), Path(args.out)
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("*.webp"):
    old.unlink()
total = 0
picks = list(range(args.first, args.last + 1, args.step))
for k, i in enumerate(picks, 1):
    im = Image.open(src / f"f{i:04d}.png").convert("RGB")
    if im.width != args.width:
        im = im.resize((args.width, round(im.height * args.width / im.width)), Image.LANCZOS)
    if args.sharpen:
        im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=args.sharpen, threshold=2))
    path = out / f"{k:04d}.webp"
    im.save(path, quality=args.quality, method=5)
    total += path.stat().st_size
print(f"{len(picks)} frames -> {out}  ({total / 1e6:.1f} MB)")

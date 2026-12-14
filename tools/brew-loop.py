"""Black Coffee Brew: turn a Gemini video of a brew method into a frame loop (images/seq/loop_<name>/).

    1. python tools/brew-loop.py prep  <frames folder> <still.webp> <square folder> --x0 280 --start 40 --len 96 --fade 12
    2. python tools/upscale.py <square folder> <sharp folder> <RealESRGAN_x4plus.pth>
    3. python tools/brew-loop.py build <sharp folder> <out folder> --page --edge --start 40 --len 96 --fade 12
       (--warp x0,y0,x1,y1 when one part sways, so its two positions never dissolve into a double)

The video was made from tools/pad-still.py's 16:9 version of the still, so its square (starting at --x0) is the
same picture as the still. `prep` cuts that square, lines it up with the still (a small shift and scale found
by correlation) and matches its brightness, so there is no jump when the loop takes over from the still.
`build` shrinks the sharpened frames to --size and makes the loop seamless: the last --fade frames dissolve
into the frames that came before the first one. With --once nothing is dissolved: the clip simply runs from
--start for --len frames (a plunger that goes down and stays there).

Needs Pillow, numpy, scipy. Frames come from tools/video-frames.py (f0001.png ...).
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument("mode", choices=["prep", "build"])
ap.add_argument("source")
ap.add_argument("a")                      # prep: the still;  build: the output folder
ap.add_argument("b", nargs="?")           # prep: the output folder
ap.add_argument("--x0", type=int, default=280)
ap.add_argument("--start", type=int, default=40)
ap.add_argument("--len", type=int, default=96, dest="length")
ap.add_argument("--fade", type=int, default=12)
ap.add_argument("--once", action="store_true")
ap.add_argument("--size", type=int, default=960)
ap.add_argument("--quality", type=int, default=80)
ap.add_argument("--page", action="store_true", help="build: match the backdrop to the page as tools/process-renders.py does for the stills")
ap.add_argument("--edge", action="store_true", help="build: pull the backdrop near the edges onto the page colour (tools/flatten-edges.py)")
ap.add_argument("--edge-all", action="store_true", help="build: with --edge, the whole backdrop, not only near the edges")
ap.add_argument("--glow", help="build: with --edge-all, x0,y1 of a corner whose light halo is evened out too (tools/flatten-edges.py)")
ap.add_argument("--warp", help="build: x0,y0,x1,y1[;...] (0-1, the first box is measured) of a part that sways (the V60 kettle): during the dissolve it slides "
                               "from where it is at the end to where it is at the start, so the two copies never show side by side")
args = ap.parse_args()

SRC = 720
LUMA = np.array([0.3, 0.59, 0.11], np.float32)
tail = 0 if args.once else args.fade
first = args.start - tail
last = args.start + args.length - 1
if first < 1:
    raise SystemExit("--start must be at least --fade")


def grey(a):
    return a @ LUMA


def highpass(g):
    return g - ndimage.gaussian_filter(g, 6)


def phase(a, b):
    """Shift (dx, dy) that moves b onto a, and how sharp the match is."""
    win = np.outer(np.hanning(a.shape[0]), np.hanning(a.shape[1]))
    fa, fb = np.fft.fft2(a * win), np.fft.fft2(b * win)
    r = fa * np.conj(fb)
    r /= np.abs(r) + 1e-6
    corr = np.fft.ifft2(r).real
    iy, ix = np.unravel_index(np.argmax(corr), corr.shape)
    h, w = corr.shape
    return (ix - w if ix > w // 2 else ix), (iy - h if iy > h // 2 else iy), corr.max()


def subpixel_shift(a, b):
    """(dy, dx) that moves b onto a, to a tenth of a pixel."""
    win = np.outer(np.hanning(a.shape[0]), np.hanning(a.shape[1]))
    r = np.fft.fft2(highpass(a) * win) * np.conj(np.fft.fft2(highpass(b) * win))
    corr = np.fft.ifft2(r / (np.abs(r) + 1e-6)).real
    h, w = corr.shape
    y, x = np.unravel_index(np.argmax(corr), corr.shape)

    def sub(m, c, p):
        d = m - 2 * c + p
        return 0.0 if d == 0 else 0.5 * (m - p) / d
    dy = y + sub(corr[y - 1, x], corr[y, x], corr[(y + 1) % h, x])
    dx = x + sub(corr[y, x - 1], corr[y, x], corr[y, (x + 1) % w])
    return np.array([dy - h if dy > h / 2 else dy, dx - w if dx > w / 2 else dx])


def smooth_fit(d, ok):
    """Low-order polynomial through d (H, W, 3) over the pixels in ok: a slow brightness correction."""
    h, w, _ = d.shape
    step = 6
    ys, xs = np.mgrid[0:h:step, 0:w:step]
    u, v = xs / w * 2 - 1, ys / h * 2 - 1
    basis = np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], -1).reshape(-1, 6)
    sel = ok[::step, ::step].reshape(-1)
    gy, gx = np.mgrid[0:h, 0:w]
    gu, gv = gx / w * 2 - 1, gy / h * 2 - 1
    fb = np.stack([np.ones_like(gu), gu, gv, gu * gu, gu * gv, gv * gv], -1)
    out = np.zeros_like(d)
    for c in range(3):
        y = d[::step, ::step, c].reshape(-1)
        out[..., c] = fb @ np.linalg.lstsq(basis[sel], y[sel], rcond=None)[0]
    return out


def match(arr, still, flat):
    """Bring the video's backdrop to the still's: a smooth correction fitted on the bare backdrop
    (flat parts of the still), first loosely, then only where it already fits."""
    d = ndimage.gaussian_filter(still, (2, 2, 0)) - ndimage.gaussian_filter(arr, (2, 2, 0))
    fit = smooth_fit(d, flat & (np.abs(d).max(-1) < 45))
    fit = smooth_fit(d, flat & (np.abs(d - fit).max(-1) < 6))
    return arr + fit


def flat_parts(still):
    g = ndimage.gaussian_filter(grey(still), 2)
    edge = ndimage.gaussian_filter(np.hypot(ndimage.sobel(g, 0), ndimage.sobel(g, 1)), 4)
    return edge < 6


def prep():
    frames, still_path, out = Path(args.source), args.a, Path(args.b)
    out.mkdir(parents=True, exist_ok=True)
    still = np.asarray(Image.open(still_path).convert("RGB").resize((SRC, SRC), Image.LANCZOS), np.float32)

    def read(i):
        return Image.open(frames / f"f{i:04d}.png").convert("RGB")

    sample = range(args.start, last + 1, 8)
    mean = np.mean([np.asarray(read(i).crop((args.x0, 0, args.x0 + SRC, SRC)), np.float32) for i in sample], 0)
    ref = highpass(grey(still))
    best = None
    for scale in np.arange(0.96, 1.0401, 0.005):
        m = (1 / scale, 0, SRC / 2 * (1 - 1 / scale), 0, 1 / scale, SRC / 2 * (1 - 1 / scale))
        warped = np.asarray(Image.fromarray(mean.astype(np.uint8)).transform((SRC, SRC), Image.AFFINE, m, Image.BICUBIC), np.float32)
        dx, dy, peak = phase(ref, highpass(grey(warped)))
        if best is None or peak > best[0]:
            best = (peak, scale, dx, dy)
    peak, scale, dx, dy = best
    print(f"alignment: scale {scale:.3f}  shift {dx},{dy}  (match {peak:.2f})")
    c = SRC / 2
    tx, ty = c - (c + dx) / scale, c - (c + dy) / scale
    flat = flat_parts(still)
    for i in range(first, last + 1):
        img = read(i).transform((SRC, SRC), Image.AFFINE, (1 / scale, 0, tx + args.x0, 0, 1 / scale, ty), Image.BICUBIC)
        arr = match(np.asarray(img, np.float32), still, flat)
        Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8)).save(out / f"f{i:04d}.png")
    print(f"{last - first + 1} squares -> {out}")
    print("upscale:", " ".join(str(i) for i in range(first, last + 1)))


def build():
    sharp, out = Path(args.source), Path(args.a)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.webp"):
        old.unlink()
    S = args.size
    matched = None
    if args.page:                    # the same backdrop correction the stills had (images/renders/*.webp)
        import importlib.util
        spec = importlib.util.spec_from_file_location("renders", Path(__file__).with_name("process-renders.py"))
        renders = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(renders)
        matched = renders                # set to one gain for the whole loop below
    if args.edge:                    # no visible box where the picture meets the page
        import importlib.util
        spec = importlib.util.spec_from_file_location("edges", Path(__file__).with_name("flatten-edges.py"))
        edges = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(edges)

    def raw(i):
        im = Image.open(sharp / f"f{i:04d}.png").convert("RGB").resize((S, S), Image.LANCZOS)
        return np.asarray(im, np.float32)

    gain = None
    if matched:                      # the backdrop is fitted once, on the median frame: fitted per frame, a shiny
        med = np.median([raw(i) for i in range(first, last + 1, 4)], 0)    # object near the edge pulls the fit
        gain = renders.PAGE / np.clip(renders.backdrop(med), 60, 255)      # and the picture flickers
        if args.edge_all:            # and even out the backdrop's light inside the picture as well
            gain = gain * edges.relight(np.clip(med * gain, 0, 255), glow=args.glow and [float(v) for v in args.glow.split(",")])

    def load(i):
        arr = raw(i)
        return np.clip(arr * gain, 0, 255) if gain is not None else arr

    wgt = None
    if args.edge:                    # one weight for the whole loop: a pixel is pulled onto the page only if it
        d = None                     # is near the page colour in every frame, so nothing flickers
        for i in range(first, last + 1):
            di = edges.deviation(load(i))
            d = di if d is None else np.maximum(d, di)
        wgt = edges.edge_weight(d, everywhere=args.edge_all)

    def read(i):
        arr = load(i)
        return edges.flatten_edges(arr, wgt) if args.edge else arr

    warp = None
    if args.warp:                    # "x0,y0,x1,y1;...": the first box is measured, every box is moved
        boxes = [[float(v) for v in b.split(",")] for b in args.warp.split(";")]
        px = [(int(y0 * S), int(x0 * S), int(y1 * S), int(x1 * S)) for x0, y0, x1, y1 in boxes]
        m = np.zeros((S, S), np.float32)
        for y0, x0, y1, x1 in px:
            m[y0:y1, x0:x1] = 1
        m = np.clip(ndimage.gaussian_filter(m, S * 0.008), 0, 1)       # a soft edge a few pixels wide
        warp = {"box": px[0], "mask": m[..., None]}

    total = 0
    for k in range(args.length):
        i = args.start + k
        img = read(i)
        if tail and k >= args.length - tail:
            t = (k - (args.length - tail) + 1) / (tail + 1)        # 0 -> 1 across the tail
            nxt = read(i - args.length)                             # towards the frame that precedes the start
            if warp is not None:             # the swaying part meets halfway instead of showing twice
                y0, x0, y1, x1 = warp["box"]
                s = subpixel_shift(grey(nxt)[y0:y1, x0:x1], grey(img)[y0:y1, x0:x1])   # moves img onto nxt
                a = ndimage.shift(img, (*(s * t), 0), order=3, mode="nearest")
                b = ndimage.shift(nxt, (*(-s * (1 - t)), 0), order=3, mode="nearest")
                m = warp["mask"]
                img = (img * (1 - t) + nxt * t) * (1 - m) + (a * (1 - t) + b * t) * m
            else:
                img = img * (1 - t) + nxt * t
        im = Image.fromarray(np.clip(img + 0.5, 0, 255).astype(np.uint8))
        im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=25, threshold=2))
        path = out / f"{k + 1:04d}.webp"
        im.save(path, quality=args.quality, method=5)
        total += path.stat().st_size
    print(f"{args.length} frames -> {out}  ({total / 1e6:.1f} MB)")


prep() if args.mode == "prep" else build()

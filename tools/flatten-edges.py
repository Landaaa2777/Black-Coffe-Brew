"""Black Coffee Brew: take the visible "box" off a picture that sits on the page.

    python tools/flatten-edges.py <in.webp> <out.webp> [--quality 90] [--all [--glow 0.6,0.5]]

Near the edges of the picture, backdrop pixels that are only a few levels away from the page colour are
pulled onto it exactly, so the edge of the picture can no longer be seen against the page. Objects, their
shadows and everything in the middle of the picture are left alone. tools/brew-loop.py build --edge does
the same to every frame of a loop.
"""
import argparse

import numpy as np
from PIL import Image
from scipy import ndimage

PAGE = np.array([234, 220, 198], np.float32)        # --cream-2, as in tools/process-renders.py


def relight(arr, sigma=0.06, glow=None):
    """Gain (H x W x 3) that evens out the backdrop's light (a glow in the middle, a darker band at an edge):
    the backdrop is the flat, page-coloured part (shadows, darker than the page, are left out), smoothed
    into a surface and divided out. sigma is a fraction of the width. glow=(x0, y1), fractions: in the corner
    right of x0 and above y1, flat pixels brighter than the page count as backdrop too (a light halo behind
    an object; elsewhere a flat bright pixel may be white ceramic, so it is left out)."""
    g = arr.mean(-1)
    flat = ndimage.gaussian_filter(np.hypot(ndimage.sobel(ndimage.gaussian_filter(g, 2), 0),
                                            ndimage.sobel(ndimage.gaussian_filter(g, 2), 1)), 3) < 8
    diff = arr - PAGE
    near = (diff.mean(-1) > -12) & (np.abs(diff).max(-1) < 30) & (np.ptp(diff, -1) < 10)
    if glow:
        h, w = g.shape
        ys, xs = np.mgrid[0:h, 0:w]
        near |= (xs > glow[0] * w) & (ys < glow[1] * h) & (diff.mean(-1) > -12) & (diff.mean(-1) < 40)
    m = (flat & near).astype(np.float32)
    s = sigma * arr.shape[1]
    weight = ndimage.gaussian_filter(m, s)
    surface = np.stack([ndimage.gaussian_filter(arr[..., c] * m, s) for c in range(3)], -1) / np.maximum(weight, 1e-3)[..., None]
    trust = np.clip(weight / 0.3, 0, 1)[..., None]      # where little backdrop is around, change little
    gain = PAGE / np.clip(surface, 60, 255)
    return 1 + trust * (gain - 1)


def deviation(arr):
    """How far each pixel is from the page colour (levels, max over the channels, lightly blurred)."""
    return np.abs(ndimage.gaussian_filter(arr, (3, 3, 0)) - PAGE).max(-1)


def edge_weight(d, inner=0.22, outer=0.06, near=4.0, far=16.0, everywhere=False):
    """d: H x W deviation from the page. Full effect within `outer` of an edge, none past `inner`; full for
    pixels within `near` levels of the page, none past `far` levels. everywhere: the whole backdrop, not only
    near the edges (a backdrop with a glow in the middle still shows a box)."""
    h, w = d.shape
    tone = np.clip((far - d) / (far - near), 0, 1)
    if everywhere:
        return ndimage.gaussian_filter(tone, 4)[..., None]
    ys, xs = np.mgrid[0:h, 0:w]
    r = np.minimum(np.minimum(xs / w, 1 - xs / w), np.minimum(ys / h, 1 - ys / h))
    edge = np.clip((inner - r) / (inner - outer), 0, 1)
    return ndimage.gaussian_filter(tone * edge, 4)[..., None]


def flatten_edges(arr, wgt=None, everywhere=False):
    """arr: H x W x 3 float. wgt: a weight from edge_weight(); for a loop pass one weight for every frame
    (from the largest deviation over all of them), or a shiny object near the edge flickers as its
    reflections pass through the page colour."""
    if wgt is None:
        wgt = edge_weight(deviation(arr), everywhere=everywhere)
    return arr + wgt * (PAGE - arr)

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--quality", type=int, default=90)
    ap.add_argument("--all", action="store_true", help="the whole backdrop, not only near the edges")
    ap.add_argument("--glow", help="with --all: x0,y1 of a corner whose light halo is evened out too, e.g. 0.6,0.5")
    a = ap.parse_args()
    img = np.asarray(Image.open(a.src).convert("RGB"), np.float32)
    if a.all:
        img = np.clip(img * relight(img, glow=a.glow and [float(v) for v in a.glow.split(",")]), 0, 255)
    Image.fromarray(np.clip(flatten_edges(img, everywhere=a.all) + 0.5, 0, 255).astype(np.uint8)).save(a.out, quality=a.quality, method=6)
    print("->", a.out)

"""Black Coffee Brew: turn the frames of a Gemini video into a scroll scene.

    python tools/process-scene.py <frames folder> <scene> <count> <width> <height>
    (frames from tools/video-frames.py; needs Pillow, numpy, scipy)

Each frame gets its studio backdrop matched to the page colour and removed
(transparent, so the giant word still shows behind the object). Soft things,
the water, glints and floor shadows, keep partial transparency.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
PAGE = np.array([243, 234, 219], np.float32)          # #F3EADB, the page behind the scenes

# Parts that never move and are too pale to cut automatically: always opaque, the
# dripper and the glass server with their handles. Coordinates, here and in
# WATER, are pixels of the 1280 wide video; they are scaled to the frames given.
STATIC = {
    "pour": [
        [(522,295),(527.5,290.5),(550,287),(575,285),(600,281.5),(610,278.5),(620,280),(630,282.5),(660,284),(690,285.5),(715,287.5),(730,291),(739.5,295.5),(740,300),(737.5,303.8),(736.5,309),(738.8,313),(737.5,318),(732.5,325.5),(725,342.5),(717.5,357.5),(710,372.5),(703.8,386.2),(694.5,404),(687.5,415),(682.5,425),(677.5,432),(695,434),(712.5,438),(727.5,446),(732.5,452.5),(731,460),(720,467.5),(705,472.5),(675,477),(640,478.5),(605,477.5),(575,474.5),(550,469.5),(535,463),(529.5,457),(529.5,452.5),(533.8,446.5),(547.5,440),(570,435.5),(585,435),(580,422.5),(572.5,407.5),(562.5,390),(550,370),(537.5,350),(527.5,330),(522.5,317.5),(519.5,310),(520,306.5),(523,304),(522,300)],
        [(731.2,332.5),(735,320),(742.5,320.5),(760,323),(772.5,330),(778.5,340),(778,352),(772.5,362.5),(760,372.5),(745,382.5),(730,391.2),(715,397),(697.5,404.5),(700,395),(707.5,390),(720,386.2),(737.5,379.5),(752.5,370),(765,358.8),(770,347.5),(768.5,340),(762.5,334),(750,330),(740,328)],
        [(534.5,477),(540,468),(553.8,470.5),(567.5,476.2),(605,481.2),(650,482.5),(690,480),(703,472.5),(706.2,472),(707.5,485),(710,505),(712.5,520),(716.2,528.8),(718,542.5),(723.8,557.5),(727.5,570),(728.8,585),(735,595),(738.8,607.5),(740,622.5),(735,635),(720,650),(700,665),(662.5,673),(612.5,675),(575,670),(550,660),(530,645),(523.8,630),(526.2,620),(531.2,610),(532.5,602.5),(541.2,595),(541.2,570),(548.8,557.5),(551.2,545),(550,537.5),(551.2,530),(557.5,512.5),(559.5,495),(555.5,490),(555.5,485),(550,481.2),(535,478)],
        [(710,485),(723.8,483.8),(745,482.5),(760,486.2),(772.5,497.5),(780,512.5),(785,530),(787,545),(785,560),(775,577.5),(762.5,590),(750,598.8),(740.5,605),(736.2,592.5),(747.5,588.8),(760,581.2),(771.2,567.5),(777,555),(777,535),(772.5,520),(762.5,502.5),(750,495),(735,492),(713,496.2)],
    ],
}

# Where clear water falls (left, top, right, bottom). It barely differs from the
# backdrop, so it is picked out by its thin outlines instead.
WATER = {"pour": (550, 120, 730, 288)}


def backdrop_basis(w, h, x, y):
    u, v = x / w * 2 - 1, y / h * 2 - 1
    return np.stack([u**i * v**j for i in range(6) for j in range(6 - i)], -1)


def fit_backdrop(img):
    """Smooth model of the backdrop, fitted to the pixels that look like it."""
    h, w, _ = img.shape
    step = max(1, w // 320)
    small = img[::step, ::step]
    yy, xx = np.mgrid[0:h:step, 0:w:step]
    a = backdrop_basis(w, h, xx, yy)
    keep = np.zeros(xx.shape, bool)
    edge = max(2, xx.shape[1] // 8)
    keep[: edge // 2], keep[:, :edge] = True, True
    keep[-3:] = True
    for limit in (12, 9, 7, 6, 6):
        coef = [np.linalg.lstsq(a[keep], small[..., c][keep], rcond=None)[0] for c in range(3)]
        fit = np.stack([a @ k for k in coef], -1)
        keep = np.abs(small - fit).max(-1) < limit
    fy, fx = np.mgrid[0:h, 0:w]
    full = backdrop_basis(w, h, fx, fy)
    return np.stack([full @ k for k in coef], -1).astype(np.float32)


def opaque_mask(shape, polygons, f):
    mask = Image.new("L", (shape[1], shape[0]), 0)
    for points in polygons:
        ImageDraw.Draw(mask).polygon([(x * f, y * f) for x, y in points], fill=255)
    return ndimage.gaussian_filter(np.asarray(mask, np.float32) / 255, 0.8 * f)


def size(f, n):
    """A pixel count meant for a 1280 wide frame, at scale f."""
    return max(1, round(n * f))


def water_mask(matched, box, f):
    """The thin clear stream inside box: its outlines, closed and filled."""
    left, top, right, bottom = (round(v * f) for v in box)
    part = matched[top:bottom, left:right]
    grey = ndimage.gaussian_filter(part.mean(-1), 0.9 * f)
    labels, n = ndimage.label(np.abs(part - PAGE).max(-1) > 38)    # big strong shapes: metal, grounds
    sizes = ndimage.sum(labels > 0, labels, range(1, n + 1)) if n else []
    solid = ndimage.binary_dilation(np.isin(labels, 1 + np.nonzero(np.asarray(sizes) > 400 * f * f)[0]), iterations=size(f, 2))
    free = (~solid).astype(np.float32)
    near = ndimage.gaussian_filter(grey * free, 5 * f) / np.maximum(ndimage.gaussian_filter(free, 5 * f), 1e-3)
    detail = np.abs(grey - near) * free      # local contrast, ignoring the metal so it leaves no halo
    found = ndimage.binary_opening(detail > 3.2, structure=np.ones((size(f, 2), size(f, 2))))
    long = size(f, 21) | 1
    slant = np.eye(long, dtype=bool) | np.eye(long, k=1, dtype=bool)  # join the gaps along the falling stream
    pad = long + 3
    found = ndimage.binary_closing(np.pad(found, pad), structure=np.ones((size(f, 7) | 1,) * 2))
    found |= ndimage.binary_closing(found, structure=slant[:, ::-1]) | ndimage.binary_closing(found, structure=np.ones((long, 1)))
    found = found[pad:-pad, pad:-pad]
    found = ndimage.binary_fill_holes(found)
    labels, n = ndimage.label(found)
    if n:                                              # keep the stream, not video noise
        sizes = ndimage.sum(found, labels, range(1, n + 1))
        found = np.isin(labels, 1 + np.nonzero(sizes > 40 * f * f)[0])
    mask = np.zeros(matched.shape[:2], np.float32)
    mask[top:bottom, left:right] = found
    return ndimage.gaussian_filter(mask, 0.9 * f)


def matte(img, bg, static, water=None):
    f = img.shape[1] / 1280
    matched = np.clip(img * (PAGE / np.clip(bg, 60, 255)), 0, 255)
    distance = np.abs(matched - PAGE).max(-1)
    diff = ndimage.gaussian_filter(distance, 0.7 * f)

    grey = ndimage.gaussian_filter(matched.mean(-1), f)
    edges = np.hypot(ndimage.sobel(grey, 0), ndimage.sobel(grey, 1))
    solid = ((diff > 12) & (edges > 30 / f)) | (diff > 55)
    solid = ndimage.binary_closing(solid, iterations=size(f, 2))
    holes = ndimage.binary_fill_holes(solid) & ~solid
    labels, n = ndimage.label(holes)
    if n:                                              # fill the insides of objects, not see-through gaps
        means = ndimage.mean(diff, labels, range(1, n + 1))
        solid |= np.isin(labels, 1 + np.nonzero(means > 9)[0])
    solid = ndimage.binary_opening(solid, iterations=size(f, 2))
    core = ndimage.gaussian_filter(ndimage.binary_erosion(solid, iterations=size(f, 1)).astype(np.float32), f)

    # away from any object only shadows and steam are left: smooth them well, or
    # video noise draws them with a ragged edge
    near = ndimage.maximum_filter((solid | (static > 0.5)).astype(np.float32), size(f, 13))
    near = ndimage.gaussian_filter(near, 4 * f)
    diff = near * diff + (1 - near) * ndimage.gaussian_filter(distance, 5 * f)
    smooth = np.stack([ndimage.gaussian_filter(matched[..., c], 4 * f) for c in range(3)], -1)
    sharp = matched                                    # the water is found, and shown, unsmoothed
    matched = near[..., None] * matched + (1 - near[..., None]) * smooth
    soft = np.clip((diff - 5) / 28, 0, 1)
    soft = soft * soft * (3 - 2 * soft)

    alpha = np.maximum(np.maximum(soft, core), static)
    alpha[alpha < 0.03] = 0
    labels, n = ndimage.label(alpha > 0)                # drop lone specks in the backdrop
    if n:
        sizes = ndimage.sum(alpha > 0, labels, range(1, n + 1))
        alpha[np.isin(labels, 1 + np.nonzero(sizes < 400 * f * f)[0])] = 0
    if water:                                          # after the speck removal, so no drop is lost
        stream = water_mask(sharp, water, f)
        alpha = np.maximum(alpha, 0.88 * stream)
        matched = matched + stream[..., None] * (sharp - matched)
    colour = (matched - (1 - alpha[..., None]) * PAGE) / np.maximum(alpha[..., None], 0.03)
    return np.clip(colour, 0, 255), alpha, (diff > 55) | (static > 0.5)   # last: the objects, not their shadows


def main():
    folder, scene = Path(sys.argv[1]), sys.argv[2]
    count, width, height = (int(v) for v in sys.argv[3:6])
    files = sorted(folder.glob("*.png"))
    picks = [files[int(round(i))] for i in np.linspace(0, len(files) - 1, count)]
    load = lambda p: np.asarray(Image.open(p).convert("RGB"), np.float32)

    first = load(picks[0])
    bg = fit_backdrop(first)
    patch = (slice(0, first.shape[0] // 5), slice(0, first.shape[1] // 4))   # empty in every frame
    reference = first[patch].reshape(-1, 3).mean(0)

    f = first.shape[1] / 1280
    static = opaque_mask(first.shape, STATIC.get(scene, []), f)
    cut, union = [], None
    for p in picks:
        img = load(p)
        img *= reference / img[patch].reshape(-1, 3).mean(0)                 # steady exposure
        colour, alpha, solid = matte(img, bg, static, WATER.get(scene))
        h, w = alpha.shape
        x = np.arange(w, dtype=np.float32)
        alpha = alpha * np.clip(np.minimum(x, w - 1 - x) / (w * 0.06), 0, 1)[None, :]   # shadows must not end on a hard line
        labels, n = ndimage.label(solid)
        if n:
            sizes = ndimage.sum(solid, labels, range(1, n + 1))
            solid = np.isin(labels, 1 + np.nonzero(sizes > 600 * f * f)[0])
        solid = ndimage.binary_opening(solid, structure=np.ones((size(f, 5),) * 2))
        solid[:, int(w * 0.92):] = False                  # a dark shadow reaching the edge must not steer the framing
        union = solid if union is None else union | solid
        cut.append(np.dstack([colour, alpha * 255]).astype(np.uint8))

    ys, xs = np.nonzero(union)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    box_w = max((xs.max() - xs.min()) / 0.84, (ys.max() - ys.min()) / 0.9 * width / height)
    box_h = box_w * height / width
    box = tuple(int(round(v)) for v in (cx - box_w / 2, cy - box_h / 2, cx + box_w / 2, cy + box_h / 2))
    print("objects", (xs.min(), ys.min(), xs.max(), ys.max()), "crop", box)

    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    ramp = lambda v: np.clip(v, 0, 1)
    fade = ramp(xx / (width * 0.07)) * ramp((width - 1 - xx) / (width * 0.07)) * ramp(yy / (height * 0.03)) * ramp((height - 1 - yy) / (height * 0.07))

    out = ROOT / "images" / "seq" / scene
    for i, rgba in enumerate(cut):
        im = Image.fromarray(rgba, "RGBA").crop(box).resize((width, height), Image.LANCZOS)
        arr = np.array(im)
        arr[..., 3] = (arr[..., 3] * fade).astype(np.uint8)
        Image.fromarray(arr, "RGBA").save(out / f"{i + 1:04d}.webp", quality=82, method=5)
    print(count, "frames ->", out)


if __name__ == "__main__":
    main()

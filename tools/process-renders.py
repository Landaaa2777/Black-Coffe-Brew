"""Black Coffee Brew: turn the Gemini renders (gemini/renders/*.jpg) into web images.

    python tools/process-renders.py            (needs Pillow, numpy, scipy)

- brew methods and latte: the studio backdrop is matched to the page colour
  behind them, so no rectangle shows
- beans: cut out on transparency, all five with the same crop
- latte loop (images/seq/latte): the liquid of the new still swirls; the glass,
  the drops and the ice edges stay put
Then run: node tools/place-callouts.mjs
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "gemini" / "renders"
OUT = ROOT / "images" / "renders"
LOOP = ROOT / "images" / "seq" / "latte"
PAGE = np.array([234, 220, 198], np.float32)          # #EADCC6, the surface under the renders
METHODS = ["espresso", "v60", "press", "aeropress", "moka", "coldbrew"]
BEANS = ["bean-raw", "bean-dry", "bean-cinnamon", "bean-medium", "bean-dark"]
LATTE_BOX = (241, 440, 241 + 1053, 440 + 2150)        # slot ratio 240:490 around the glass


def load(name):
    return np.asarray(Image.open(SRC / f"{name}.jpg").convert("RGB"), np.float32)


def backdrop(img):
    """Smooth model of the studio backdrop: cubic surface fitted to backdrop pixels."""
    h, w, _ = img.shape
    step = max(1, w // 256)
    small = img[::step, ::step]
    yy, xx = np.mgrid[0:h:step, 0:w:step]

    def basis(x, y):
        u, v = x / w * 2 - 1, y / h * 2 - 1
        return np.stack([u**i * v**j for i in range(5) for j in range(5 - i)], -1)

    a = basis(xx, yy)
    keep = np.zeros(xx.shape, bool)
    edge = max(2, xx.shape[1] // 20)
    keep[:edge], keep[:, :edge], keep[:, -edge:], keep[-edge:] = True, True, True, True
    for limit in (14, 9, 7, 6):
        coef = [np.linalg.lstsq(a[keep], small[..., c][keep], rcond=None)[0] for c in range(3)]
        fit = np.stack([a @ k for k in coef], -1)
        keep = np.abs(small - fit).max(-1) < limit
    fy, fx = np.mgrid[0:h, 0:w]
    full = basis(fx, fy)
    return np.stack([full @ k for k in coef], -1).astype(np.float32)


def matched(img):
    return np.clip(img * (PAGE / np.clip(backdrop(img), 60, 255)), 0, 255)


def image(arr):
    return Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8))


def methods():
    for name in METHODS:
        image(matched(load(name))).resize((1200, 1200), Image.LANCZOS).save(OUT / f"{name}.webp", quality=86, method=6)
        print(name)


def beans():
    cut = {}
    for name in BEANS:
        img = load(name)
        diff = np.abs(img - backdrop(img)).max(-1)
        # the bean has a hard edge; its floor shadow is soft and faint, so edge strength separates them
        grey = ndimage.gaussian_filter(img.mean(-1), 2)
        edges = np.hypot(ndimage.sobel(grey, 0), ndimage.sobel(grey, 1))
        solid = (diff > 30) | ((diff > 14) & (edges > 25))
        solid = ndimage.binary_closing(solid, iterations=6)
        solid = ndimage.binary_fill_holes(solid)
        solid = ndimage.binary_opening(solid, iterations=4)
        labels, n = ndimage.label(solid)
        sizes = ndimage.sum(solid, labels, range(1, n + 1))
        bean = ndimage.binary_erosion(labels == 1 + int(np.argmax(sizes)), iterations=2)
        alpha = ndimage.gaussian_filter(bean.astype(np.float32), 1.6)
        cut[name] = (img, alpha)
    ys, xs = np.nonzero(np.max([a for _, a in cut.values()], 0) > 0.5)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    height = (ys.max() - ys.min()) / 0.9
    width = max(height * 600 / 720, (xs.max() - xs.min()) / 0.9)
    height = width * 720 / 600
    box = tuple(int(round(v)) for v in (cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2))
    for name, (img, alpha) in cut.items():
        rgba = image(img).convert("RGBA")
        rgba.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
        rgba.crop(box).resize((600, 720), Image.LANCZOS).save(OUT / f"{name}.webp", quality=90, method=6)
        print(name, "covers", round(float((alpha > 0.5).mean()) * 100, 1), "% of the source")


def latte():
    still = image(matched(load("latte"))).crop(LATTE_BOX).resize((600, 1225), Image.LANCZOS)
    still.save(OUT / "latte.webp", quality=90, method=6)

    base = np.asarray(still, np.float32)
    h, w, _ = base.shape
    # liquid only (source coordinates mapped into the crop), with soft borders
    sx, sy = w / (LATTE_BOX[2] - LATTE_BOX[0]), h / (LATTE_BOX[3] - LATTE_BOX[1])
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def ramp(v, a, b):
        t = np.clip((v - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    left, right = (440 - LATTE_BOX[0]) * sx, (1085 - LATTE_BOX[0]) * sx
    top, bottom = (1010 - LATTE_BOX[1]) * sy, (2250 - LATTE_BOX[1]) * sy
    mask = (ramp(xx, left, left + 45) * (1 - ramp(xx, right - 45, right))
            * ramp(yy, top, top + 70) * (1 - ramp(yy, bottom - 90, bottom)))
    smooth = np.stack([ndimage.median_filter(base[..., c], 9) for c in range(3)], -1)
    detail = base - smooth                              # drops and sharp glints stay where they are

    LOOP.mkdir(parents=True, exist_ok=True)
    tau = 2 * np.pi
    for i in range(72):
        t = i / 72
        dx = (7.0 * np.sin(tau * (yy / 190 - t) + xx / 70)
              + 3.5 * np.sin(tau * (yy / 93 + xx / 160 + 2 * t)))
        dy = (9.0 * np.sin(tau * (xx / 230 + t) + yy / 120)
              + 3.0 * np.sin(tau * (yy / 140 - 2 * t) - xx / 55))
        coords = [yy + dy * mask, xx + dx * mask]
        warped = np.stack([ndimage.map_coordinates(smooth[..., c], coords, order=1, mode="nearest") for c in range(3)], -1)
        image(warped + detail).save(LOOP / f"{i + 1:04d}.webp", quality=80, method=4)
    print("latte + 72 loop frames")


if __name__ == "__main__":
    methods()
    beans()
    latte()

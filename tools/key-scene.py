"""Black Coffee Brew: key a Gemini video shot on a blue screen into the SIP scroll scene.

    python tools/key-scene.py <frames folder>
    (frames from tools/video-frames.py, sharpened by tools/upscale.py;
    needs Pillow, numpy, scipy)

The camera moves in this shot, so the backdrop is found again on every frame by
its blue. Soft things (steam, drops, edges) keep partial transparency and the
blue shadows under the saucer become brown shadows on the page.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SHADOW = np.array([42, 26, 16], np.float32)          # --espresso
SIZE = (1920, 1080)

# Which video frames to keep: (first, last, how many). Fewer while only the steam
# moves, more for the drop and the camera move.
PLAN = [(25, 45, 8), (46, 115, 40), (116, 240, 48)]


def basis(u, v):
    return np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], -1)


def backdrop(img, last):
    """Smooth model of the lit blue screen (shadows left out), or the last one."""
    h, w, _ = img.shape
    small = img[::4, ::4]
    blueness = small[..., 2] - np.maximum(small[..., 0], small[..., 1])
    blue = blueness > 70
    if blue.mean() < 0.12:                              # too little screen left to fit
        return last
    yy, xx = np.mgrid[0:h:4, 0:w:4]
    a = basis(xx / w * 2 - 1, yy / h * 2 - 1)
    keep = blue & (blueness > np.percentile(blueness[blue], 40))
    for limit in (22, 14, 10, 9):
        coef = [np.linalg.lstsq(a[keep], small[..., c][keep], rcond=None)[0] for c in range(3)]
        fit = np.stack([a @ k for k in coef], -1)
        keep = blue & (np.abs(small - fit).max(-1) < limit)
    fy, fx = np.mgrid[0:h, 0:w]
    full = basis(fx / w * 2 - 1, fy / h * 2 - 1)
    full = np.stack([full @ k for k in coef], -1).astype(np.float32)
    middle = np.median(small[keep], axis=0)
    return np.clip(full, middle - 30, middle + 30)      # no wild guesses behind the cup


def solid_core(alpha, blueness, reference, shadow, f):
    """The inside of cup and saucer: fully opaque, whatever blue they reflect."""
    solid = (alpha > 0.6) & ~shadow                    # a deep shadow is screen, not object
    holes = ndimage.binary_fill_holes(solid) & ~solid
    labels, n = ndimage.label(holes)
    if n:                                              # keep the handle's see-through gap open
        means = ndimage.mean(blueness / reference, labels, range(1, n + 1))
        solid |= np.isin(labels, 1 + np.nonzero(means < 0.55)[0])
    solid = ndimage.binary_opening(solid, iterations=max(1, round(2 * f)))
    solid = ndimage.binary_erosion(solid, iterations=max(1, round(2 * f)), border_value=1)
    return ndimage.gaussian_filter(solid.astype(np.float32), 0.8 * f)


def despill(channel, limit, weight, f):
    """Take off what channel has above limit, as a smooth field so grain is not amplified."""
    excess = np.maximum(channel - limit, 0) * weight
    smooth = ndimage.gaussian_filter(excess, 2 * f) / np.maximum(ndimage.gaussian_filter(weight, 2 * f), 1e-3)
    return channel - smooth


def key(img, screen):
    f = img.shape[1] / 1280                            # pixel sizes below are for a 1280 wide frame
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    blueness = b - np.maximum(r, g)
    reference = np.maximum(screen[..., 2] - np.maximum(screen[..., 0], screen[..., 1]), 60)
    raw = np.clip((1 - blueness / reference - 0.07) / 0.83, 0, 1)
    # shadow: the same blue as the screen, only darker
    hue = img[..., :2] / np.maximum(b, 1)[..., None]
    hue_screen = screen[..., :2] / screen[..., 2:]
    distance = ndimage.gaussian_filter(np.abs(hue - hue_screen).max(-1), 1.5 * f)
    is_shadow = np.clip((0.17 - distance) / 0.08, 0, 1) * np.clip((b - 30) / 30, 0, 1)
    # dark saturated blue is neither ceramic nor coffee: it is screen in deep shade
    navy = np.clip(((b - r) / np.maximum(b, 1) - 0.65) / 0.15, 0, 1) * np.clip((170 - b) / 30, 0, 1)
    is_shadow = np.maximum(is_shadow, navy)
    core = solid_core(raw, blueness, reference, is_shadow > 0.5, f)
    alpha = np.maximum(np.clip((ndimage.gaussian_filter(raw, 0.6 * f) - 0.08) / 0.92, 0, 1), core)
    is_shadow *= 1 - core
    dark = np.clip((1 - b / screen[..., 2] - 0.05) * 0.7, 0, 0.6)
    spread = ndimage.gaussian_filter(is_shadow, 7 * f)
    dark = ndimage.gaussian_filter(dark * is_shadow, 7 * f) / np.maximum(spread, 0.25)   # soft, without blotches
    dark = np.clip(dark, 0, 0.6)

    colour = (img - (1 - alpha[..., None]) * screen) / np.maximum(alpha, 0.05)[..., None]
    colour = np.clip(colour, 0, 255)
    weight = (alpha > 0.3).astype(np.float32)
    colour[..., 2] = despill(colour[..., 2], colour[..., 1], weight, f)     # take the blue spill out
    colour[..., 1] = despill(colour[..., 1], colour[..., 0], weight, f)
    colour[..., 2] = despill(colour[..., 2], colour[..., 1], weight, f)
    colour *= np.array([1.015, 1.0, 0.962], np.float32)                  # and warm it to the page's light
    # thin bright things (steam) are white; unmixing them from blue tints them pink
    luma = colour.mean(-1)
    steam = np.clip((0.7 - alpha) / 0.3, 0, 1) * np.clip((luma - 110) / 60, 0, 1)
    colour = colour + steam[..., None] * (np.array([255, 252, 246], np.float32) - colour)
    colour = np.clip(colour, 0, 255)

    w = is_shadow[..., None]
    colour = colour * (1 - w) + SHADOW * w
    alpha = alpha * (1 - is_shadow) + dark * is_shadow
    alpha[alpha < 0.03] = 0
    return np.dstack([colour, alpha * 255]).astype(np.uint8)


def main():
    folder = Path(sys.argv[1])
    picks = [int(round(i)) for first, last, n in PLAN for i in np.linspace(first, last, n)]
    out = ROOT / "images" / "seq" / "sip"
    screen = None
    for n, index in enumerate(picks, 1):
        img = np.asarray(Image.open(folder / f"f{index:04d}.png").convert("RGB"), np.float32)
        screen = backdrop(img, screen)
        cut = Image.fromarray(key(img, screen), "RGBA").convert("RGBa").resize(SIZE, Image.LANCZOS)
        cut.convert("RGBA").save(out / f"{n:04d}.webp", quality=86, method=5)
    print(len(picks), "frames ->", out)


if __name__ == "__main__":
    main()

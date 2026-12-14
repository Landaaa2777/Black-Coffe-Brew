"""Black Coffee Brew: cut a Gemini video shot on a cream backdrop into the GRIND scroll scene.

    python tools/key-grind.py <frames folder> [out folder]
    (frames from tools/video-frames.py, sharpened by tools/upscale.py;
    needs Pillow, numpy, scipy)

The video's own pixels are kept, so Gemini's light and shadows stay as they are.
The backdrop is matched to the page colour and made transparent wherever nothing
differs from it. Bright steel is nearly the colour of the backdrop, so the motor
body (which never moves) is held by a traced outline. The camera is still.
All pixel numbers below belong to the 720-wide video; larger frames scale them.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
PAGE = np.array([243, 234, 219], np.float32)         # --cream
LUMA = np.array([0.3, 0.59, 0.11], np.float32)
CROP = (62, 0, 662, 1232)
SIZE = (840, 1725)

# Which video frames to keep: (first, last, how many). Few while nothing moves,
# many while the beans fall, the lid closes and the parts separate.
PLAN = [(1, 22, 4), (26, 114, 50), (116, 124, 3), (125, 150, 20), (151, 200, 29), (210, 240, 4)]

# The motor body, cup and base, with the open rim that shows once the parts lift.
BODY = [(198, 606), (205, 598), (225, 591), (280, 584), (362, 582), (445, 584), (500, 591), (518, 598),
        (525, 606), (524, 760), (521, 980), (518, 1100), (507, 1125), (508, 1130), (515, 1186),
        (512, 1196), (505, 1205), (222, 1206), (213, 1198), (210, 1188), (217, 1130), (212, 1120),
        (203, 1100), (201, 980), (198, 760)]
COLLAR = (232, 548, 488, 598)                        # walnut ring under the hopper, followed up and down


def basis(u, v):
    return np.stack([np.ones_like(u), u, v, u * u, u * v, v * v, u ** 3, v ** 3, u * u * v, u * v * v], -1)


def plate(img):
    """Smooth model of the bare backdrop (objects and their shadows left out)."""
    h, w, _ = img.shape
    step = max(4, w // 180)
    small = img[::step, ::step]
    yy, xx = np.mgrid[0:h:step, 0:w:step]
    a = basis(xx / w * 2 - 1, yy / h * 2 - 1)
    keep = (small @ LUMA > 195) & (small[..., 0] - small[..., 2] < 45)
    for limit in (20, 12, 8, 6):
        coef = [np.linalg.lstsq(a[keep], small[..., c][keep], rcond=None)[0] for c in range(3)]
        fit = np.stack([a @ k for k in coef], -1)
        keep = np.abs(small - fit).max(-1) < limit
    fy, fx = np.mgrid[0:h, 0:w]
    full = basis(fx / w * 2 - 1, fy / h * 2 - 1)
    full = np.stack([full @ k for k in coef], -1).astype(np.float32)
    middle = np.median(small[keep], axis=0)
    return np.clip(full, middle - 18, middle + 18)


def follow(grey, patch, box, start):
    """How far (dx, dy) the patch of the first frame has moved, searched around start."""
    x0, y0, x1, y1 = box

    def error(dx, dy):
        part = grey[y0 + dy:y1 + dy, x0 + dx:x1 + dx]
        return np.abs((part - part.mean()) - (patch - patch.mean())).mean()

    dy = min(range(start - 30, start + 31), key=lambda d: error(0, d))
    return min(((x, y) for x in range(-4, 5) for y in range(dy - 2, dy + 3)), key=lambda m: error(*m))


def outline(points, f, size):
    """Anti-aliased mask of a traced outline."""
    big = Image.new("L", (size[0] * 2, size[1] * 2))
    ImageDraw.Draw(big).polygon([(x * f * 2, y * f * 2) for x, y in points], fill=255)
    return np.asarray(big.resize(size, Image.BOX), np.float32) / 255


def dehaze(out, collar_y, f):
    """Through the side of the glass the beans come out pale and washed: take the
    veil off, as much as even the darkest pixels nearby have been lifted."""
    top, bottom = max(int((collar_y - 195) * f), 0), int((collar_y - 8) * f)
    left, right = int(205 * f), int(518 * f)
    part = out[top:bottom, left:right]
    luma = part @ LUMA
    pile = ndimage.gaussian_filter(luma, 4 * f) < 182
    pile = ndimage.binary_opening(ndimage.binary_fill_holes(pile), iterations=round(3 * f))
    weight = ndimage.gaussian_filter(pile.astype(np.float32), 3 * f)
    floor = ndimage.gaussian_filter(ndimage.minimum_filter(luma, round(11 * f)), 6 * f)
    veil = (np.clip((floor - 48) / 115, 0, 0.52) * weight)[..., None]
    colour = np.array([196, 180, 160], np.float32)
    out[top:bottom, left:right] = np.clip((part - veil * colour) / (1 - veil), 0, 255)


def key(img, collar_move=(0, 0)):
    h, w, _ = img.shape
    f = w / 720
    yy, xx = np.mgrid[0:h, 0:w]
    out = np.clip(img * (PAGE / plate(img)), 0, 255)            # backdrop becomes the page colour
    collar_y = COLLAR[1] + collar_move[1]

    distance = ndimage.gaussian_filter(np.sqrt(((out - PAGE) ** 2).sum(-1)), 0.8 * f)
    body = outline(BODY, f, (w, h))

    # solid things (walnut, beans, burr, knob): enclosed gaps filled unless the backdrop shows in them
    solid = distance > 38
    holes = ndimage.binary_fill_holes(solid) & ~solid
    labels, n = ndimage.label(holes)
    if n:
        means = ndimage.mean(distance, labels, range(1, n + 1))
        solid |= np.isin(labels, 1 + np.nonzero(means > 16)[0])
    solid = ndimage.binary_opening(solid, iterations=round(2 * f))
    core = ndimage.gaussian_filter(solid.astype(np.float32), 0.9 * f)

    dehaze(out, collar_y, f)

    # everything else (glass, soft edges, shadows): as visible as it differs from the page
    # (a wide blur keeps faint glass from turning blotchy in front of the giant word)
    broad = ndimage.gaussian_filter(distance, 3.5 * f)
    soft = np.maximum(np.minimum(np.clip((broad - 4) / 20, 0, 1), np.clip(distance / 9, 0, 1)),     # no halo
                      np.clip((distance - 11) / 16, 0, 1))
    alpha = np.maximum.reduce([core, soft, body])

    # nothing but the grinder, its beans and its shadow: drop strays beside it
    x, y = xx / f, yy / f
    alpha *= np.clip((np.where(y > 400, 529.0, 540.0) - x) / 3, 0, 1)
    alpha[(y > collar_y - 80) & (y < collar_y + 22) & (x > 504)] = 0     # beside the neck of the hopper
    alpha *= np.maximum(np.clip((x - 182) / 12, 0, 1), np.clip((y - 990) / 90, 0, 1))   # left: floor shadow only
    alpha *= np.clip((x - 66) / 110, 0, 1)                      # which fades out before the edge
    alpha *= np.clip(y / 60, 0, 1)                              # beans and lid fade in from the top
    alpha *= np.clip((1232 - y) / 14, 0, 1)
    alpha[alpha < 0.02] = 0
    return np.dstack([out, alpha * 255]).astype(np.uint8)


class Tracker:
    """Follows the hopper's walnut ring from frame to frame (feed in order)."""

    def __init__(self, first):
        self.patch = self.small(first)[COLLAR[1]:COLLAR[3], COLLAR[0]:COLLAR[2]].copy()
        self.move = (0, 0)

    @staticmethod
    def small(img):
        grey = Image.fromarray((img @ LUMA).astype(np.uint8))
        return np.asarray(grey.resize((720, 1280), Image.BOX), np.float32)

    def __call__(self, img):
        self.move = follow(self.small(img), self.patch, COLLAR, self.move[1])
        return self.move


def read(folder, index):
    return np.asarray(Image.open(folder / f"f{index:04d}.png").convert("RGB"), np.float32)


def cut(img, move):
    f = img.shape[1] / 720
    box = tuple(round(v * f) for v in CROP)
    rgba = Image.fromarray(key(img, move), "RGBA").crop(box)
    return rgba.convert("RGBa").resize(SIZE, Image.LANCZOS).convert("RGBA")


def main():
    folder = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "images" / "seq" / "grind"
    out.mkdir(parents=True, exist_ok=True)
    picks = [int(round(i)) for first, last, n in PLAN for i in np.linspace(first, last, n)]
    track = Tracker(read(folder, picks[0]))
    for n, index in enumerate(picks, 1):
        img = read(folder, index)
        cut(img, track(img)).save(out / f"{n:04d}.webp", quality=86, method=5)
    print(len(picks), "frames ->", out)


if __name__ == "__main__":
    main()

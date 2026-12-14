"""Black Coffee Brew: put a square brew still in the middle (or at one side) of a 16:9 canvas, so Gemini
animates it without re-framing it. The empty sides continue the backdrop.

    python tools/pad-still.py <still.jpg> <out.jpg> [left|center|right]
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

src, dst = sys.argv[1], sys.argv[2]
side = sys.argv[3] if len(sys.argv) > 3 else "center"
H, W = 720, 1280
still = Image.open(src).convert("RGB").resize((H, H), Image.LANCZOS)
x0 = {"left": 0, "center": (W - H) // 2, "right": W - H}[side]
canvas = np.zeros((H, W, 3), np.float32)
art = np.asarray(still, np.float32)
canvas[:, x0:x0 + H] = art
# the sides continue the backdrop: edge columns, smoothed along the edge
if x0 > 0:
    edge = ndimage.gaussian_filter1d(art[:, :12].mean(1), 25, axis=0)
    canvas[:, :x0] = edge[:, None, :]
if x0 + H < W:
    edge = ndimage.gaussian_filter1d(art[:, -12:].mean(1), 25, axis=0)
    canvas[:, x0 + H:] = edge[:, None, :]
canvas += np.random.default_rng(1).normal(0, 1.2, canvas.shape)        # same grain as the photo
Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8)).save(dst, quality=95)
print(dst, x0)

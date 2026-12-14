"""Black Coffee Brew: sharpen video frames with Real-ESRGAN (x4) and keep them at x2.

    python tools/upscale.py <frames in> <frames out> <model.pth> [numbers...]
    (needs torch and scipy; the model is RealESRGAN_x4plus.pth)

With numbers, only those frames (f0058.png is 58); otherwise every PNG.
Frames already written are skipped, so an interrupted run carries on.
"""
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from scipy import ndimage
from torch import nn
from torch.nn import functional as F


class Dense(nn.Module):
    def __init__(self, n=64, g=32):
        super().__init__()
        for i in range(1, 6):
            setattr(self, f"conv{i}", nn.Conv2d(n + (i - 1) * g, g if i < 5 else n, 3, 1, 1))

    def forward(self, x):
        parts = [x]
        for i in range(1, 5):
            parts.append(F.leaky_relu(getattr(self, f"conv{i}")(torch.cat(parts, 1)), 0.2))
        return x + 0.2 * self.conv5(torch.cat(parts, 1))


class RRDB(nn.Module):
    def __init__(self):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = Dense(), Dense(), Dense()

    def forward(self, x):
        return x + 0.2 * self.rdb3(self.rdb2(self.rdb1(x)))


class Net(nn.Module):
    """The Real-ESRGAN x4plus network (RRDBNet, 23 blocks)."""

    def __init__(self):
        super().__init__()
        self.conv_first = nn.Conv2d(3, 64, 3, 1, 1)
        self.body = nn.Sequential(*[RRDB() for _ in range(23)])
        self.conv_body = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_up1 = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_up2 = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_hr = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_last = nn.Conv2d(64, 3, 3, 1, 1)

    def forward(self, x):
        x = self.conv_first(x)
        x = x + self.conv_body(self.body(x))
        for up in (self.conv_up1, self.conv_up2):
            x = F.leaky_relu(up(F.interpolate(x, scale_factor=2, mode="nearest")), 0.2)
        return self.conv_last(F.leaky_relu(self.conv_hr(x), 0.2))


def load(path):
    net = Net().eval()
    net.load_state_dict(torch.load(path, map_location="cpu", weights_only=True)["params_ema"])
    device = "cuda" if torch.cuda.is_available() else "cpu"
    return net.to(device), device


def plain_screen(part):
    """True for a tile of nothing but blue screen: the network is not needed there."""
    p = part.astype(np.int16)
    return (p[..., 2] - np.maximum(p[..., 0], p[..., 1]) > 85).mean() > 0.999


def flat(part):
    """True for a tile of bare backdrop or soft shadow: nothing there to sharpen."""
    grey = ndimage.uniform_filter(part.mean(-1, dtype=np.float32), 3)
    return max(np.abs(np.diff(grey, axis=0)).max(), np.abs(np.diff(grey, axis=1)).max()) < 4


def keep_colour(out, base, window=65):
    """The network tints what it sharpens by a level or two, which shows as faint
    rectangles on a plain backdrop: keep its detail, take the colour from base."""
    delta = base - out
    done = ndimage.maximum_filter(np.abs(delta).sum(-1), 9) > 0      # where the network ran
    weight = ndimage.uniform_filter(done.astype(np.float32), window)
    for c in range(3):
        low = ndimage.uniform_filter(delta[..., c] * done, window) / np.maximum(weight, 1e-3)
        out[..., c] += low * done
    return np.clip(out, 0, 255)


def upscale(net, device, img, tile=128, pad=12):
    """uint8 HxWx3 in, the same picture at twice the size out."""
    x = torch.from_numpy(img.copy()).permute(2, 0, 1)[None].float().to(device) / 255
    h, w = img.shape[:2]
    base = F.interpolate(x.cpu(), scale_factor=2, mode="bicubic").clamp(0, 1)
    out = base.clone()
    with torch.inference_mode():
        for top in range(0, h, tile):
            for left in range(0, w, tile):
                t, l = max(top - pad, 0), max(left - pad, 0)
                b, r = min(top + tile + pad, h), min(left + tile + pad, w)
                if plain_screen(img[t:b, l:r]) or flat(img[t:b, l:r]):
                    continue
                big = net(x[..., t:b, l:r]).clamp(0, 1)
                small = F.interpolate(big, scale_factor=0.5, mode="area").cpu()
                th, tw = (min(top + tile, h) - top) * 2, (min(left + tile, w) - left) * 2
                y, z = (top - t) * 2, (left - l) * 2
                out[..., top * 2:top * 2 + th, left * 2:left * 2 + tw] = small[..., y:y + th, z:z + tw]
    out, base = (v[0].permute(1, 2, 0).numpy() * 255 for v in (out, base))
    return (keep_colour(out, base) + 0.5).astype(np.uint8)


def main():
    source, target, model = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
    names = [f"f{int(n):04d}.png" for n in sys.argv[4:]] or sorted(p.name for p in source.glob("*.png"))
    target.mkdir(parents=True, exist_ok=True)
    net, device = load(model)
    print("on", device, flush=True)
    for i, name in enumerate(names, 1):
        if (target / name).exists():
            continue
        start = time.time()
        img = np.asarray(Image.open(source / name).convert("RGB"))
        Image.fromarray(upscale(net, device, img)).save(target / name)
        print(f"{i}/{len(names)} {name} {time.time() - start:.0f}s", flush=True)


if __name__ == "__main__":
    main()

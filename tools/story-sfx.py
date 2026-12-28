"""The sounds of the story (the drive, the tower, the arrivals, the file), cut from CC0 packs by
Kenney (kenney.nl): Impact Sounds, Sci-Fi Sounds, RPG Audio, Interface Sounds, Music Jingles.

    python3 tools/story-sfx.py <folder with the packs>

Writes kitchen/assets/sfx/<name>.mp3. Loops are baked like the others (kitchen/sound.js): crossfaded
on themselves and padded by PAD on both ends. Needs ffmpeg and numpy.
"""
import glob, os, subprocess, sys
import numpy as np

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'kitchen', 'assets', 'sfx')
RATE, PAD = 44100, 0.12

def find(name):
    hits = glob.glob(os.path.join(SRC, '**', name), recursive=True)
    if not hits: raise SystemExit(f'not found: {name}')
    return hits[0]

def read(name, filters=None):
    cmd = ['ffmpeg', '-v', 'error', '-i', find(name)] + (['-af', filters] if filters else []) + ['-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-']
    return np.frombuffer(subprocess.run(cmd, check=True, capture_output=True).stdout, dtype=np.float32).reshape(-1, 2).copy()

def write(name, x, peak=0.89):
    x = x * (peak / max(1e-6, np.abs(x).max()))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', '-', '-codec:a', 'libmp3lame', '-q:a', '4', os.path.join(OUT, f'{name}.mp3')], input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name}.mp3  {len(x) / RATE:.2f} s')

def loop(x, length, fade=0.5):
    n, f, p = int(length * RATE), int(fade * RATE), int(PAD * RATE)
    w = np.linspace(0, 1, f)[:, None]
    body = x[:n].copy()
    body[:f] = x[n:n + f] * (1 - w) + x[:f] * w
    return np.concatenate([body[-p:], body, body[:p]])

def mix(*parts):
    out = np.zeros((max(len(x) + int(at * RATE) for x, at, _ in parts), 2), dtype=np.float32)
    for x, at, gain in parts:
        a = int(at * RATE)
        out[a:a + len(x)] += x * gain
    return out

def tail(x, secs=0.05):
    f = min(len(x), int(secs * RATE))
    x[-f:] *= np.linspace(1, 0, f)[:, None]
    return x

# Loops (their lengths are in kitchen/sound.js › LOOPS).
write('car', loop(read('space_engine_low_000.ogg', 'lowpass=f=700,highpass=f=35'), 4.4))
write('tower_hum', loop(read('computer_noise_000.ogg', 'lowpass=f=1400'), 4.4))
# The blow: a punch, something soft falling, and a low rumble under both.
write('blow', tail(mix((read('impact_punch_heavy_000.ogg'), 0, 1), (read('impact_soft_heavy_000.ogg'), 0.05, 0.8), (read('low_frequency_explosion_000.ogg', 'lowpass=f=160'), 0, 0.9))))
write('rumble', tail(read('low_frequency_explosion_001.ogg', 'lowpass=f=220,atempo=0.7'), 0.3))
write('door', tail(read('door_open_1.ogg')))
write('bell', tail(read('impact_bell_heavy_000.ogg'), 0.2))
write('ding', tail(read('confirmation_002.wav'), 0.1))
write('screen', tail(mix((read('maximize_002.wav'), 0, 1), (read('force_field_000.ogg', 'lowpass=f=2500'), 0.05, 0.5)), 0.15))
write('paper', tail(read('book_flip_1.ogg')))
write('pin', tail(read('book_place_1.ogg')))
write('sting', tail(read('jingles_pizzi_7.ogg'), 0.2))

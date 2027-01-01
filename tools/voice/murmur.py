"""The talk of the tables: people speaking at once, far enough that no word is understood.

    python tools/voice/murmur.py        (what record.py needs, and nothing else running)

Every line of it is one of the game's own recordings (kitchen/assets/voice), in its three languages and
in several voices at a time, so that what is heard is people and never a sentence. Writes
kitchen/assets/sfx/murmur.mp3: a loop of SECS, with PAD more on both ends (kitchen/sound.js › LOOPS).
"""
import random, subprocess
from pathlib import Path
import numpy as np
from record import read_lines

ROOT = Path(__file__).resolve().parents[2]
VOICE, OUT = ROOT / 'kitchen/assets/voice', ROOT / 'kitchen/assets/sfx/murmur.mp3'
RATE, SECS, PAD, TABLES = 32000, 24, 0.12, 5
PCM = ['-f', 'f32le', '-ac', '2', '-ar', str(RATE)]
# Those whose voice carries an effect, or who would be known by it, do not sit at these tables.
PEOPLE = ('lucho', 'carmen', 'anselmo', 'rosa', 'tomas', 'ofelia', 'beto', 'ines')


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    return x * 0.1 / (np.sqrt((x ** 2).mean()) + 1e-9)


def main():
    dice = random.Random(7)
    lines = [VOICE / lang / f'{id}.mp3' for lang in ('es', 'pt', 'en') for id in [l['id'] for l in read_lines() if l['who'] in PEOPLE]
             if (VOICE / lang / f'{id}.mp3').exists()]
    n = SECS * RATE
    mix = np.zeros((n, 2), np.float32)
    for table in range(TABLES):
        at, side = dice.randrange(n), dice.uniform(0.2, 0.8)
        end = at + n
        while at < end:
            x = read(dice.choice(lines))
            x *= dice.uniform(0.5, 1.0)
            where = (at + np.arange(len(x))) % n            # round the loop: it has no seam
            np.add.at(mix[:, 0], where, x * np.cos(side * np.pi / 2)); np.add.at(mix[:, 1], where, x * np.sin(side * np.pi / 2))
            at += len(x) + int(dice.uniform(0.3, 2.6) * RATE)
    # Across the room: no low rumble, no sharp consonants, and the walls answering a little. Three turns of the
    # loop go through it and the middle one is kept, so that its ends still meet.
    far = 'highpass=f=170,lowpass=f=2200,aecho=0.9:0.6:23|41|67:0.35|0.25|0.18'
    raw = subprocess.run(['ffmpeg', '-v', 'error', *PCM, '-i', '-', '-af', far, *PCM, '-'], input=np.tile(mix, (3, 1)).tobytes(), check=True, capture_output=True).stdout
    pad = int(PAD * RATE)
    loop = np.frombuffer(raw, np.float32).reshape(-1, 2)[n - pad:2 * n + pad]
    loop = loop * (0.7 / np.abs(loop).max())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *PCM, '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '64k', OUT], input=loop.astype(np.float32).tobytes(), check=True)
    print(f'{OUT.name}  {len(loop) / RATE:.2f} s  {OUT.stat().st_size // 1024} KB  {len(lines)} lines to choose from')


if __name__ == '__main__':
    main()

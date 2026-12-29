"""The sounds of walking about and of the panels, cut from CC0 packs by Kenney (kenney.nl):
Impact Sounds, RPG Audio, Interface Sounds.

    python3 tools/play-sfx.py <folder with the packs>

Writes kitchen/assets/sfx/<name>.mp3 (kitchen/sound.js). Needs ffmpeg.
"""
import glob, os, subprocess, sys

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'kitchen', 'assets', 'sfx')
# name -> (file in the packs, ffmpeg filters)
TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB,afade=t=out:st={end}:d=0.05,atrim=0:{len}'
CUTS = {
    **{f'step_{i + 1}': (f'footstep_wood_00{i}.ogg', 0.32) for i in range(5)},
    **{f'step_soft_{i + 1}': (f'footstep_carpet_00{i}.ogg', 0.32) for i in range(3)},
    **{f'cloth_{i + 1}': (f'cloth_{i + 1}.ogg', 0.7) for i in range(3)},
    'chair_1': ('impact_wood_light_000.ogg', 0.35), 'chair_2': ('impact_wood_light_002.ogg', 0.35),
    'panel_open': ('open_001.wav', 0.4), 'panel_close': ('close_001.wav', 0.4),
    'select': ('select_002.wav', 0.25), 'deny': ('switch_005.wav', 0.25), 'page': ('book_flip_2.ogg', 0.6),
}
for name, (src, length) in CUTS.items():
    hit = glob.glob(os.path.join(SRC, '**', src), recursive=True)
    if not hit: raise SystemExit(f'not found: {src}')
    af = TRIM.format(end=length - 0.05, len=length) + ',loudnorm=I=-18:TP=-2'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', hit[0], '-af', af, '-ac', '2', '-ar', '44100', '-codec:a', 'libmp3lame', '-q:a', '4', os.path.join(OUT, f'{name}.mp3')], check=True)
    print(name)

"""Records the voices of the story on this machine and for free, with two open models (Apache-2.0).

VoxCPM2 makes each voice up from its description in cast.json: nobody's voice is copied. It is
kept as a short clip in tools/voice/people/<lang>/<who>.mp3. ZONOS3-Mini, which is much faster,
then says every line with that clip's voice, accent and way of speaking, so a character sounds
the same in the whole game and in the lines written later.

Every take is listened to by a speech recogniser. A take that does not say its line is thrown
away and said again; what never comes out right is left out and listed at the end. With --accent
so is a take in English that sounds like a native speaker: nobody in this story is one. The
acting, and which accent it is, take a person.

  llama-server -m VoxCPM2-Q8_0.gguf -mm mmproj-VoxCPM2-BF16.gguf --port 9931     (llama.cpp, for people)
  zonos3-server gguf/backbone-ptq.gguf --batch 2 --port 1919   (github.com/Zyphra/ZONOS3-Mini, for lines)
  python tools/voice/record.py people [--lang es] [--who rosa] [--tries 3]   the voices themselves
  python tools/voice/record.py keep   --lang es --who rosa --seed 2          the try that stays
  python tools/voice/record.py lines  [--lang es] [--who rosa] [--id x]      what is missing or changed
  ... lines --lang en --accent DIR    DIR: dima806/multiple_accent_classification, from Hugging Face
Needs: pip install faster-whisper soundfile scipy num2words (and torch transformers, for --accent) · ffmpeg · node
"""
import argparse
import difflib
import fcntl
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'kitchen/assets/voice'
PEOPLE = HERE / 'people'
CAST = json.loads((HERE / 'cast.json').read_text('utf8'))
# How a line is said, by the face that goes with it in story.js: doses of the controls of ZONOS3-Mini.
# Small ones: more fear or more anger takes a voice up an octave and it is no longer theirs.
TALK = {'delivery.conversational': 2.0, 'disfluency.disfluent': 1.5}      # spoken, not read
FACES = {
    'calm': {},
    'worried': {'emotions.scared': 2.0, 'mood.valence': -1.0, 'mood.arousal': -1.5},     # lower and slower
    'angry': {'mood.dominance': 2.0, 'mood.valence': -1.0},         # firm, held back
    'shout': {'delivery.loud': 1.5, 'mood.arousal': 2.0},
}
EVEN = {'brandt', 'building', 'news', 'advert'}         # they never change their tone, and never hesitate
TELLS = {'narrator': {'delivery.conversational': 1.0}}   # he tells it: near, but he does not hesitate either
CODES = {'es': 'es', 'pt': 'pt_br', 'en': 'en_gb'}      # how the text is read: numbers, abbreviations
VOICE = {'es': 'es', 'pt': 'pt', 'en': 'es'}     # whose voice: English is said with the Spanish one, or it comes out of the United States
ACCENT = {'en': (1.0, 1.25, 2.0, 1.1, 1.5, 3.0)}   # how tightly each try follows the voice: low, a few lose their accent in English; high, it can stop half way
LOOSE = {'guest-woman', 'guest-man'}   # in English these two stop half way with the Spanish voice held that tightly: the Portuguese one, held less
NATIVE = 0.5                          # from here on, a take in English sounds like a native speaker
EDGE = 14                             # letters at each end of a line that have to be there
RIGHT = 0.9                           # how much of a line the recogniser has to hear in a take


def node(code):
    return subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, check=True, capture_output=True, text=True).stdout


def read_lines():
    return json.loads(node("import { lines, takes, good, LANGS } from './tools/voice/lines.mjs'; const t = takes();"
                           "console.log(JSON.stringify(lines().map((l) => ({ ...l, done: LANGS.filter((g) => good(t, g, l)) }))))"))


def spoken(text):
    """The text as it is sent to be said: plain apostrophes, no signs that are only for the eyes."""
    return re.sub(r'\s+', ' ', text.replace('’', "'").replace('«', '').replace('»', '').replace('“', '').replace('”', '')).strip()


def ask(url, body):
    req = urllib.request.Request(url, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    # The server fails now and then on a line it can say a moment later: one of those must not stop the rest.
    for left in (2, 1, 0):
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=900) as r:
                wav, rate = sf.read(io.BytesIO(r.read()), dtype='float32')
            break
        except OSError as e:
            if not left or (isinstance(e, urllib.error.HTTPError) and left < 2):
                raise
            time.sleep(3)
    return (wav if wav.ndim == 1 else wav.mean(1)), rate


def make_up(a, text, seed):
    """A voice from its description, in brackets before what it says."""
    return ask(f'{a.maker}/tts', {'input': text, 'seed': seed})


def say(a, text, lang, who, face, seed, hold=1.0):
    how = {} if who in EVEN else TELLS.get(who) or {**TALK, **FACES[face]}
    body = {'text': text, 'language': CODES[lang], 'seed': seed, 'stream': False, 'format': 'wav', 'speaker_mode': 'reference', 'speaker_cfg_scale': hold,
            'speaker_reference_codes': np.load(PEOPLE / ('pt' if lang == 'en' and who in LOOSE else VOICE[lang]) / f'{who}.codes.npy').tolist()}
    if how:
        body['controls'] = how
    return ask(f'{a.host}/v2/generate', body)


def trim(wav, rate):
    """Cuts the silence of both ends and leaves a little air."""
    n = int(rate * 0.02)
    level = np.sqrt(np.convolve(wav ** 2, np.ones(n) / n, 'same'))
    loud = np.flatnonzero(level > max(0.004, level.max() * 0.03))
    if not len(loud):
        return wav
    a, b = max(0, loud[0] - int(rate * 0.06)), min(len(wav), loud[-1] + int(rate * 0.18))
    cut = wav[a:b].copy()
    f = int(rate * 0.012)
    cut[:f] *= np.linspace(0, 1, f)
    cut[-f * 4:] *= np.linspace(1, 0, f * 4)
    return cut


def words(text):
    flat = unicodedata.normalize('NFKD', text.lower()).encode('ascii', 'ignore').decode()
    return re.findall(r'[a-z0-9]+', flat)


class Ear:
    def __init__(self, size):
        from faster_whisper import WhisperModel
        self.model = WhisperModel(size, device='cpu', compute_type='int8', cpu_threads=2)

    def heard(self, wav, rate, lang):
        from scipy.signal import resample_poly
        small = resample_poly(wav, 16000, rate).astype('float32')
        parts, _ = self.model.transcribe(small, language=lang, beam_size=2, condition_on_previous_text=False)
        return ' '.join(p.text.strip() for p in parts)


class Origin:
    """Where a voice that speaks English comes from: how likely it is that English is its first language."""
    def __init__(self, folder):
        import torch
        from transformers import AutoModelForAudioClassification
        torch.set_num_threads(2)
        self.torch, self.model = torch, AutoModelForAudioClassification.from_pretrained(folder).eval()
        self.at = next(int(i) for i, name in self.model.config.id2label.items() if name == 'english')

    def native(self, wav, rate):
        from scipy.signal import resample_poly
        x = resample_poly(wav, 16000, rate).astype('float32')
        x = self.torch.from_numpy((x - x.mean()) / (x.std() + 1e-7))[None]
        with self.torch.no_grad():
            return float(self.torch.softmax(self.model(x).logits, -1)[0, self.at])


def match(said, heard, lang):
    """How much of the line was heard, by letters: 1 is all of it and nothing else. A take that starts late or stops early is never right."""
    from num2words import num2words        # the recogniser writes 30 where the line says thirty, and the other way round
    spell = lambda s: re.sub(r'\d+', lambda m: f' {num2words(int(m[0]), lang={"pt": "pt_BR"}.get(lang, lang))} ', re.sub(r'(?<=\d)[.,](?=\d{3})', '', s))
    said, heard = spell(said), spell(heard)
    a, b = ''.join(words(said)), ''.join(words(heard))
    alike = lambda x, y: difflib.SequenceMatcher(None, x, y, autojunk=False).ratio()
    whole = min(alike(a[:EDGE], b[:EDGE]), alike(a[-EDGE:], b[-EDGE:])) >= 0.6
    return alike(a, b) - (0 if whole else 0.3)


def write_mp3(path, wav, rate, quality='5'):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        sf.write(tmp.name, wav, rate)
        # The same loudness for everybody, and no rumble.
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp.name, '-af', 'highpass=f=70,loudnorm=I=-18:TP=-1.5:LRA=11', '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-q:a', quality, '-map_metadata', '-1', str(path)], check=True)
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], check=True, capture_output=True, text=True).stdout)


def describe(who, lang):
    p = CAST['people'][who]
    return f"{p['voice']}, {p.get('accent', CAST['accent'])[lang]}"


def people(a, ear):
    all_lines = read_lines()
    for lang in a.lang:
        for who in a.who or CAST['people']:
            # What they say to be known by: their own first lines, for about ten seconds.
            text, own = '', [l for l in all_lines if l['who'] == who and l['face'] != 'shout']
            for l in own:
                if len(text) > 110:
                    break
                text = f'{text} {spoken(l[lang])}'.strip()
            for n in range(a.tries):
                t0 = time.time()
                wav, rate = make_up(a, f'({describe(who, lang)}){text}', a.seed + n)
                wav = trim(wav, rate)
                took, heard = time.time() - t0, ear.heard(wav, rate, lang)
                name = PEOPLE / 'tries' / lang / f'{who}-{a.seed + n}.mp3'
                secs = write_mp3(name, wav, rate, '3')
                print(f'{lang} {who:9} #{a.seed + n}  match {match(text, heard, lang):.2f}  {secs:5.1f}s  ({took:.0f}s)  {heard[:90]}', flush=True)


def keep(a):
    """Leaves one try as the voice of each of them, and the codes ZONOS3-Mini reads it from."""
    for lang in a.lang:
        for who in a.who:
            clip = PEOPLE / lang / f'{who}.mp3'
            clip.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(PEOPLE / 'tries' / lang / f'{who}-{a.seed}.mp3', clip)
            subprocess.run([a.encoder, f'{a.gguf}/zac-encoder.gguf', f'{a.gguf}/ssl-teacher.gguf', '--audio', clip, clip.with_suffix('.codes.npy'), '--cpu'], check=True, capture_output=True)
            print(f'{lang} {who}: #{a.seed}', flush=True)


def record(a, ear, origin):
    todo = [(lang, l) for lang in a.lang for l in read_lines()
            if (not a.who or l['who'] in a.who) and (not a.id or l['id'] in a.id) and (a.again or lang not in l['done'])]
    print(f'{len(todo)} to record', flush=True)
    bad, native = [], []
    for k, (lang, l) in enumerate(todo):
        text, best = spoken(l[lang]), None
        for n in range(a.tries):
            # A face can take the accent away: after three tries the line is said without it.
            face = 'calm' if origin and lang == 'en' and n > 2 else l['face']
            holds = (1.0,) if l['who'] in LOOSE else ACCENT.get(lang, (1.0,))
            try:
                wav, rate = say(a, text, lang, l['who'], face, a.seed + n, holds[n % len(holds)])
            except urllib.error.HTTPError as e:
                # Some lines cannot be said one way, and always fail: the next try says it another way.
                print(f'  try {n + 1} of {lang}/{l["id"]}: {e}', flush=True)
                continue
            wav = trim(wav, rate)
            pace = len(text) / (len(wav) / rate)
            good = match(text, ear.heard(wav, rate, lang), lang) - (0.3 if not 5 < pace < 28 else 0)
            home = origin.native(wav, rate) if origin and lang == 'en' else 0
            # First that the words are right, then that the accent is theirs.
            rank = (good >= RIGHT, home < NATIVE, good)
            if not best or rank > best[0]:
                best = (rank, good, home, wav, rate)
            if good >= 0.95 and home < NATIVE:
                break
        if not best:
            bad.append((lang, l['id'], 0, text))
            print(f'  left out  {lang}/{l["id"]}  not said', flush=True)
            continue
        _, good, home, wav, rate = best
        if good < RIGHT:
            bad.append((lang, l['id'], round(good, 2), text))
            print(f'  left out  {lang}/{l["id"]}  {good:.2f}', flush=True)
            continue
        if home >= NATIVE:
            native.append(l['id'])
        secs = write_mp3(OUT / lang / f"{l['id']}.mp3", wav, rate)
        # Kept one by one, so a stop loses nothing; and one at a time, so two recorders can work at once.
        with open(Path(tempfile.gettempdir()) / 'voice-takes.lock', 'w') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            node("import { takes, keep, mark, lines } from './tools/voice/lines.mjs'; const t = takes();"
                 f"const l = lines().find((x) => x.id === {json.dumps(l['id'])}); t[{json.dumps(lang + '/' + l['id'])}] = {{ mark: mark(l[{json.dumps(lang)}]), secs: {secs:.2f} }}; keep(t);")
        print(f'{k + 1}/{len(todo)}  {lang}/{l["id"]}  {good:.2f}  {secs:.1f}s' + (f'  native {home:.2f}, try {n + 1}' if origin else ''), flush=True)
    node("import { writeIndex } from './tools/voice/lines.mjs'; writeIndex();")
    print(f'left out: {len(bad)}')
    for b in bad:
        print(' ', *b)
    if origin:
        print(f'kept, but they sound native: {len(native)}', *native)
    return not bad


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('what', choices=['people', 'keep', 'lines'])
    p.add_argument('--lang', nargs='*')
    p.add_argument('--who', nargs='*')
    p.add_argument('--id', nargs='*')
    p.add_argument('--tries', type=int, default=3)
    p.add_argument('--seed', type=int, default=1)
    p.add_argument('--again', action='store_true', help='record them even if they are right')
    p.add_argument('--host', default='http://127.0.0.1:1919')
    p.add_argument('--maker', default='http://127.0.0.1:9931')
    p.add_argument('--ear', default='small', help='the size of the recogniser')
    p.add_argument('--accent', help='the folder of the model that tells a native speaker of English')
    p.add_argument('--gguf', default='gguf', help='where the files of ZONOS3-Mini are')
    p.add_argument('--encoder', default='zac-encoder-cli')
    args = p.parse_args()
    args.lang = args.lang or (['es', 'pt', 'en'] if args.what == 'lines' else ['es', 'pt'])
    if args.what == 'keep':
        sys.exit(keep(args))
    if args.what == 'people':
        sys.exit(people(args, Ear(args.ear)))
    sys.exit(0 if record(args, Ear(args.ear), Origin(args.accent) if args.accent else None) else 1)

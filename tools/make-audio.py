# Crate Night's sounds, music and ambience, synthesised in code (M5).
# Run: python3 tools/make-audio.py   (needs numpy, and ffmpeg with libvorbis for the .ogg loops)
#
# Every sound is made here from sine partials, filtered noise and envelopes
# with fixed seeds, so the files are the same on every run and the script is
# their source (CREDITS.md). Effects are 22,050 Hz mono WAV; the music and
# ambience loops are Ogg Vorbis, rendered so their end runs into their start.
import json, os, struct, subprocess, tempfile, wave
import numpy as np

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'content', 'sounds')
os.makedirs(OUT, exist_ok=True)


def t_axis(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def env(t, attack, decay):
    a = np.minimum(1.0, t / attack) if attack > 0 else 1.0
    return a * np.exp(-t / decay)


def lowpass(x, k):
    # One-pole low-pass, k in (0, 1]: smaller is darker.
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += k * (v - acc)
        y[i] = acc
    return y


def bandpass(x, lo_k, hi_k):
    return lowpass(x, hi_k) - lowpass(x, lo_k)


def norm(x, peak=0.85):
    m = np.max(np.abs(x))
    return x / m * peak if m > 0 else x


def write_wav(path, x, rate=RATE):
    data = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(data)


def write_meta(name, file, meta):
    with open(os.path.join(OUT, f'{name}.json'), 'w') as f:
        f.write(json.dumps({'file': file, **meta}, indent=2) + '\n')


def effect(name, x, meta):
    write_wav(os.path.join(OUT, f'{name}.wav'), norm(x))
    write_meta(name, f'{name}.wav', meta)


def loop(name, x, meta, quality=3):
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, 'loop.wav')
        write_wav(src, norm(x, 0.8))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-c:a', 'libvorbis', '-q:a', str(quality), '-fflags', '+bitexact', '-flags:a', '+bitexact', '-map_metadata', '-1', os.path.join(OUT, f'{name}.ogg')], check=True)
    write_meta(name, f'{name}.ogg', meta)


def wrap(buf, length):
    # Fold everything after `length` back onto the start, so the loop is seamless.
    out = buf[:length].copy()
    tail = buf[length:]
    out[: len(tail)] += tail
    return out


rng = np.random.default_rng(2026)
noise = lambda n: rng.uniform(-1, 1, n)

# --- Effects (M2 and M4 cues, same IDs and settings as before) ---------------------------

# A brass hand bell: inharmonic partials with a fast strike and a long shimmer.
t = t_axis(1.6)
bell = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(880, 1, 0.6), (2112, 0.6, 0.35), (3190, 0.35, 0.22), (4400, 0.2, 0.12), (1320, 0.3, 0.5)])
effect('snd_call_bell', bell * np.minimum(1, t / 0.002) * (1 + 0.08 * np.sin(2 * np.pi * 5 * t)), {'volume': 0.7, 'positional': False})


def clack(pitch, seconds=0.09):
    t = t_axis(seconds)
    body = np.sin(2 * np.pi * pitch * t) * np.exp(-t / 0.018) + 0.5 * np.sin(2 * np.pi * pitch * 2.7 * t) * np.exp(-t / 0.008)
    return lowpass(body + 0.7 * noise(len(t)) * np.exp(-t / 0.004), 0.6)


effect('snd_tick', clack(760), {'volume': 0.5, 'positional': False})
effect('snd_tick_fast', clack(1180, 0.07), {'volume': 0.5, 'positional': False})

# A floorboard creak: a slow rough glide.
t = t_axis(0.45)
creak = np.sin(2 * np.pi * (150 * t + 90 * t * t) + 2.5 * np.sin(2 * np.pi * 37 * t)) * (0.6 + 0.4 * (noise(len(t)) > 0.2))
effect('snd_step_out', lowpass(creak * env(t, 0.03, 0.16), 0.25), {'volume': 0.6, 'range': 10})

# The gavel: a hard wooden knock on a block, with a short room tail.
t = t_axis(0.5)
knock = np.sin(2 * np.pi * 120 * t) * np.exp(-t / 0.06) + 0.6 * np.sin(2 * np.pi * 310 * t) * np.exp(-t / 0.03) + noise(len(t)) * np.exp(-t / 0.006)
room = lowpass(noise(len(t)) * np.exp(-t / 0.12), 0.1) * 0.25
effect('snd_gavel', lowpass(knock, 0.5) + room, {'volume': 0.9, 'positional': False})

# Splintering crate: a creak, then a burst of cracks and falling boards.
t = t_axis(0.8)
cracks = np.zeros(len(t))
for start in sorted(rng.uniform(0.05, 0.5, 18)):
    i = int(start * RATE)
    n = min(len(t) - i, int(0.05 * RATE))
    cracks[i : i + n] += noise(n) * np.exp(-np.arange(n) / (0.008 * RATE)) * rng.uniform(0.5, 1)
thud = np.where(t > 0.45, np.sin(2 * np.pi * 90 * (t - 0.45)) * np.exp(-(t - 0.45) / 0.08), 0)
effect('snd_crack', lowpass(cracks, 0.7) + 0.6 * thud, {'volume': 0.8, 'range': 16})


def crowd(seconds, swell, voices, lo, hi, seed):
    r = np.random.default_rng(seed)
    t = t_axis(seconds)
    mix = np.zeros(len(t))
    for _ in range(voices):
        f = r.uniform(lo, hi)
        vib = 1 + 0.02 * np.sin(2 * np.pi * r.uniform(4, 7) * t + r.uniform(0, 6))
        phase = 2 * np.pi * np.cumsum(f * vib) / RATE
        voice = np.sign(np.sin(phase)) * 0.3 + np.sin(phase) + 0.5 * np.sin(2 * phase)
        mix += voice * np.clip(swell(t - r.uniform(0, 0.12)), 0, None)
    breath = bandpass(r.uniform(-1, 1, len(t)), 0.02, 0.4) * swell(t) * voices * 0.4
    return lowpass(mix, 0.25) + breath


effect('snd_cheer', crowd(1.8, lambda t: np.minimum(1, np.maximum(t, 0) / 0.12) * np.exp(-np.maximum(0, t - 0.6) / 0.5), 14, 260, 520, 1), {'volume': 0.7, 'positional': False})
effect('snd_groan', crowd(1.6, lambda t: np.minimum(1, np.maximum(t, 0) / 0.3) * np.exp(-np.maximum(0, t - 0.6) / 0.4), 12, 110, 190, 2), {'volume': 0.7, 'positional': False})
effect('snd_gasp', bandpass(noise(int(0.7 * RATE)), 0.05, 0.6) * env(t_axis(0.7), 0.04, 0.22), {'volume': 0.7, 'positional': False})

# Coins on a counter: bright clinks with a little ring, then a settle.
t = t_axis(0.8)
coins = np.zeros(len(t))
for k, start in enumerate(sorted(rng.uniform(0, 0.45, 7))):
    s = np.maximum(t - start, 0)
    f = 2600 + 370 * k
    coins += (t >= start) * (np.sin(2 * np.pi * f * s) + 0.5 * np.sin(2 * np.pi * f * 2.4 * s)) * np.exp(-s / 0.05)
effect('snd_coin', coins, {'volume': 0.6, 'range': 8})

# A muffled rattle inside a crate: knocks through wood.
t = t_axis(0.8)
rattle = np.zeros(len(t))
for start in rng.uniform(0, 0.6, 10):
    s = np.maximum(t - start, 0)
    rattle += (t >= start) * np.sin(2 * np.pi * rng.uniform(180, 420) * s) * np.exp(-s / 0.025)
effect('snd_inspect', lowpass(rattle, 0.15), {'volume': 0.8, 'positional': False})

# Paper unfolding: soft rustles.
t = t_axis(0.7)
rustle = np.zeros(len(t))
for start in rng.uniform(0, 0.5, 6):
    s = np.maximum(t - start, 0)
    rustle += (t >= start) * np.minimum(1, s / 0.01) * np.exp(-s / 0.05)
effect('snd_note', bandpass(noise(len(t)), 0.1, 0.7) * rustle, {'volume': 0.6, 'positional': False})

# A lock clicks twice, then a spring lid twangs open.
t = t_axis(0.9)
clicks = sum((t >= c) * noise(len(t)) * np.exp(-np.maximum(t - c, 0) / 0.004) for c in (0.0, 0.07))
s = np.maximum(t - 0.18, 0)
twang = (t >= 0.18) * np.sin(2 * np.pi * (480 * s - 70 * s * s)) * np.exp(-s / 0.2) * (1 + 0.4 * np.sin(2 * np.pi * 21 * s))
effect('snd_strongbox', clicks + twang, {'volume': 0.7, 'positional': False})

# --- Music -------------------------------------------------------------------------------

NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
freq = lambda midi: 440.0 * 2 ** ((midi - 69) / 12)


def piano(f, seconds, vel=1.0):
    t = t_axis(seconds + 0.6)
    tone = sum((0.9 ** k) / k * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * np.exp(-t * (1.2 + 0.9 * k)) for k in range(1, 7))
    return vel * tone * np.minimum(1, t / 0.004)


def brass(f, seconds, vel=1.0):
    t = t_axis(seconds + 0.15)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.25)
    phase = 2 * np.pi * f * np.cumsum(vib) / RATE
    bright = np.minimum(1, t / 0.06)
    tone = sum((1 / k) * (bright if k > 2 else 1) * np.sin(k * phase) for k in range(1, 9))
    shape = np.minimum(1, t / 0.04) * np.where(t > seconds, np.exp(-(t - seconds) / 0.05), 1.0)
    return vel * lowpass(tone * shape, 0.35)


def reed(f, seconds, vel=1.0):
    # Accordion-like: two slightly detuned reeds, a soft square-ish tone, bellows swell.
    t = t_axis(seconds + 0.2)
    tone = 0
    for detune in (1.0, 1.004):
        phase = 2 * np.pi * f * detune * t
        tone = tone + sum((1 / k) * np.sin(k * phase) for k in (1, 3, 5, 7)) + 0.3 * np.sin(2 * phase)
    shape = np.minimum(1, t / 0.08) * np.where(t > seconds, np.exp(-(t - seconds) / 0.08), 1.0) * (1 + 0.06 * np.sin(2 * np.pi * 0.7 * t))
    return vel * lowpass(tone * shape, 0.3)


def add(buf, at, sound):
    i = int(at * RATE)
    n = min(len(buf) - i, len(sound))
    if n > 0:
        buf[i : i + n] += sound[:n]


def chord_tones(root, minor):
    return [root, root + (3 if minor else 4), root + 7]


def melody_phrase(r, scale, length, start):
    # A singable line: mostly steps, sometimes a skip, landing on a chord tone.
    notes, i = [], start
    for _ in range(length):
        i = int(np.clip(i + r.choice([-2, -1, -1, 0, 1, 1, 2, 3]), 0, len(scale) - 1))
        notes.append(scale[i])
    return notes


def hall_music():
    # Jaunty, 132 bpm, 4/4: stride piano and a brass tune over C - Am - Dm - G, AABA, about 90 s.
    r = np.random.default_rng(7)
    beat = 60 / 132
    bars = 48
    length = int(bars * 4 * beat * RATE)
    buf = np.zeros(length + RATE * 2)
    prog = [(0, False), (9, True), (2, True), (7, False), (5, False), (0, False), (2, True), (7, False)]
    bridge = [(5, False), (5, False), (0, False), (9, True), (2, True), (2, True), (7, False), (7, False)]
    scale = [60 + s for s in (0, 2, 4, 5, 7, 9, 11, 12, 14, 16)]
    a = [melody_phrase(r, scale, 8, 4) for _ in range(8)]
    b = [melody_phrase(r, scale, 8, 6) for _ in range(8)]
    rhythm_a = [1, 0.5, 0.5, 1, 1, 1.5, 0.5, 1, 1, 0.5, 0.5, 2]
    for bar in range(bars):
        section = (bar // 8) % 6
        chords = bridge if section == 3 else prog
        root, minor = chords[bar % 8]
        t0 = bar * 4 * beat
        tones = chord_tones(48 + root, minor)
        # Stride: bass on 1 and 3, chord on 2 and 4.
        for k in range(4):
            if k % 2 == 0:
                add(buf, t0 + k * beat, piano(freq(36 + root + (7 if k == 2 else 0)), beat * 0.9, 0.9))
            else:
                for n in tones:
                    add(buf, t0 + k * beat, piano(freq(n + 12), beat * 0.5, 0.35))
        # The tune: brass in the A sections, piano right hand in the bridge; rests in the first bars.
        if bar < 4:
            continue
        line = (b if section == 3 else a)[bar % 8]
        tt = t0
        for j, n in enumerate(line):
            d = rhythm_a[(j + bar) % len(rhythm_a)] * beat
            if tt + d > t0 + 4 * beat:
                break
            if section == 3:
                add(buf, tt, piano(freq(n + 12), d, 0.5))
            else:
                add(buf, tt, brass(freq(n), d * 0.9, 0.45))
            tt += d
    return wrap(buf, length)


def quay_music():
    # Calm, 6/8 at 66 dotted-crotchets: an accordion over Dm - Bb - F - C, about 60 s.
    r = np.random.default_rng(11)
    bar = 60 / 66 * 2
    bars = 33
    length = int(bars * bar * RATE)
    buf = np.zeros(length + RATE * 2)
    prog = [(2, True), (10, False), (5, False), (0, False)]
    scale = [62 + s for s in (0, 2, 3, 5, 7, 8, 10, 12, 14)]
    phrases = [melody_phrase(r, scale, 6, 4) for _ in range(4)]
    for k in range(bars):
        root, minor = prog[k % 4]
        t0 = k * bar
        for n in chord_tones(50 + root, minor):
            add(buf, t0, reed(freq(n), bar * 0.95, 0.22))
        add(buf, t0, reed(freq(38 + root), bar * 0.45, 0.3))
        add(buf, t0 + bar / 2, reed(freq(45 + root if root < 5 else 33 + root), bar * 0.45, 0.25))
        if k % 8 >= 2:
            for j, n in enumerate(phrases[k % 4]):
                add(buf, t0 + j * bar / 6, reed(freq(n), bar / 6 * (1.8 if j % 3 == 2 else 0.9), 0.35))
    return wrap(buf, length)


loop('mus_hall', hall_music(), {'volume': 0.6, 'positional': False, 'channel': 'music'})
loop('mus_quay', quay_music(), {'volume': 0.6, 'positional': False, 'channel': 'music'})

# --- Ambience: the harbour at night (gulls, lapping water, a rope creaking) -------------------

seconds = 32
length = seconds * RATE
t = t_axis(seconds + 2)
water = bandpass(noise(len(t)), 0.01, 0.12) * (0.55 + 0.45 * np.sin(2 * np.pi * t / 4.0) ** 2) * (0.8 + 0.2 * np.sin(2 * np.pi * t / 7.3))
amb = water * 0.8
for start in (3.1, 11.8, 12.6, 22.4, 27.9):
    s = t_axis(0.5)
    f = 2100 - 900 * s / 0.5 + 120 * np.sin(2 * np.pi * 18 * s)
    call = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.minimum(1, s / 0.03) * np.exp(-s / 0.22)
    add(amb, start, 0.35 * call)
for start in (6.5, 18.2, 29.0):
    s = t_axis(0.9)
    creak = np.sin(2 * np.pi * (95 * s + 30 * s * s) + 2 * np.sin(2 * np.pi * 23 * s)) * np.sin(np.pi * s / 0.9)
    add(amb, start, 0.3 * lowpass(creak, 0.2))
loop('amb_harbour', wrap(amb, length), {'volume': 0.5, 'positional': False, 'channel': 'ambient'})

print('wrote', len([f for f in os.listdir(OUT) if f.endswith(('.wav', '.ogg'))]), 'sound files to', os.path.normpath(OUT))

# Writes the placeholder M2 and M4 sounds into content/sounds/ (a .wav and its .json each).
# Run: python3 tools/make-sounds.py
# Synthesised here (sine tones, filtered noise, envelopes) with a fixed seed: replace in M5 with sourced sounds.
import json, math, os, random, struct, wave

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'content', 'sounds')
rng = random.Random(2026)

def env(t, attack, decay):
    return min(1.0, t / attack) * math.exp(-t / decay) if attack > 0 else math.exp(-t / decay)

def noise():
    return rng.uniform(-1, 1)

def render(seconds, f):
    return [f(i / RATE) for i in range(int(seconds * RATE))]

def lowpass(samples, k):
    out, y = [], 0.0
    for x in samples:
        y += k * (x - y)
        out.append(y)
    return out

def write(name, samples, meta):
    peak = max(1e-9, max(abs(s) for s in samples))
    data = b''.join(struct.pack('<h', int(max(-1, min(1, s / peak * 0.8)) * 32767)) for s in samples)
    with wave.open(os.path.join(OUT, f'{name}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(data)
    with open(os.path.join(OUT, f'{name}.json'), 'w') as f:
        f.write(json.dumps({'file': f'{name}.wav', **meta}, indent=2) + '\n')

os.makedirs(OUT, exist_ok=True)
# A hand bell: two inharmonic partials, long ring.
write('snd_call_bell', render(1.2, lambda t: env(t, 0.003, 0.35) * (math.sin(2*math.pi*1320*t) + 0.5*math.sin(2*math.pi*3170*t) + 0.25*math.sin(2*math.pi*660*t))), {'volume': 0.7, 'positional': False})
# Wooden clacks: a short knock of filtered noise and a low tone.
clack = lambda pitch: (lambda t: env(t, 0.0005, 0.012) * (0.6*noise() + math.sin(2*math.pi*pitch*t)))
write('snd_tick', lowpass(render(0.08, clack(900)), 0.5), {'volume': 0.5, 'positional': False})
write('snd_tick_fast', lowpass(render(0.07, clack(1400)), 0.6), {'volume': 0.5, 'positional': False})
# Board creak: a sliding, rough tone.
write('snd_step_out', lowpass(render(0.35, lambda t: env(t, 0.02, 0.12) * math.sin(2*math.pi*(180 + 120*t)*t + 3*math.sin(2*math.pi*31*t)) * (0.7 + 0.3*noise())), 0.3), {'volume': 0.6, 'range': 10})
# Gavel: a hard low knock.
write('snd_gavel', lowpass(render(0.35, lambda t: env(t, 0.0005, 0.05) * (math.sin(2*math.pi*140*t) + 0.8*noise()*math.exp(-t/0.01))), 0.4), {'volume': 0.9, 'positional': False})
# Splintering crate: crackles of noise bursts.
bursts = [rng.uniform(0, 0.4) for _ in range(14)]
write('snd_crack', lowpass(render(0.6, lambda t: sum(math.exp(-(t - b)/0.015) for b in bursts if t >= b) * noise()), 0.6), {'volume': 0.8, 'range': 16})
# Crowd: many voices as band-passed noise with a swell; pitch of the swell sets the mood.
def crowd(seconds, swell, hi):
    base = lowpass(render(seconds, lambda t: noise()), hi)
    return [s * swell(i / RATE) for i, s in enumerate(base)]
write('snd_cheer', crowd(1.6, lambda t: min(1, t/0.15) * math.exp(-max(0, t-0.4)/0.5) * (1 + 0.3*math.sin(2*math.pi*7*t)), 0.35), {'volume': 0.7, 'positional': False})
write('snd_groan', [s * (1 + 0.5*math.sin(2*math.pi*(110 - 40*i/RATE)*i/RATE)) for i, s in enumerate(crowd(1.4, lambda t: min(1, t/0.3) * math.exp(-max(0, t-0.5)/0.4), 0.08))], {'volume': 0.7, 'positional': False})
write('snd_gasp', crowd(0.7, lambda t: min(1, t/0.05) * math.exp(-t/0.25), 0.5), {'volume': 0.7, 'positional': False})
# Coins on a counter: bright clinks.
clinks = [rng.uniform(0, 0.35) for _ in range(6)]
write('snd_coin', render(0.6, lambda t: sum(math.exp(-(t - c)/0.04) * math.sin(2*math.pi*(3000 + 400*k)*(t - c)) for k, c in enumerate(clinks) if t >= c)), {'volume': 0.6, 'range': 8})
# Muffled rattle inside a crate.
rattles = [rng.uniform(0, 0.5) for _ in range(9)]
write('snd_inspect', lowpass(render(0.7, lambda t: sum(math.exp(-(t - r)/0.02) for r in rattles if t >= r) * noise()), 0.08), {'volume': 0.8, 'positional': False})
# M4. Paper unfolding: a few soft rustles of filtered noise.
rustles = [rng.uniform(0, 0.45) for _ in range(5)]
write('snd_note', lowpass(render(0.6, lambda t: sum(math.exp(-(t - r)/0.05) * min(1, (t - r)/0.01) for r in rustles if t >= r) * noise()), 0.35), {'volume': 0.6, 'positional': False})
# M4. A lock clicks, then a spring lid twangs open.
write('snd_strongbox', render(0.8, lambda t: (math.exp(-t/0.01) * noise() if t < 0.05 else 0) + (math.exp(-(t - 0.15)/0.18) * math.sin(2*math.pi*(520 - 160*(t - 0.15))*(t - 0.15)) * (1 + 0.4*math.sin(2*math.pi*23*(t - 0.15))) if t >= 0.15 else 0)), {'volume': 0.7, 'positional': False})
print('wrote', len([f for f in os.listdir(OUT) if f.endswith('.wav')]), 'sounds to', os.path.normpath(OUT))

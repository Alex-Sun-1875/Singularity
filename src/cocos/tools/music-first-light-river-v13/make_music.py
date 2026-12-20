"""Render the river arrangement of First Light. Output is staged outside the game."""
from __future__ import annotations

import argparse
from functools import lru_cache
from pathlib import Path
import runpy
import subprocess
from types import SimpleNamespace

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path.cwd()  # Run from the repository root.
road = SimpleNamespace(**runpy.run_path(str(ROOT / 'src/cocos/tools/music-first-light-road-v12/make_music.py')))
music = road.music
shared = music.shared
helpers = music.helpers
RATE = music.RATE
BPM = road.BPM
BEAT = 60 / BPM
TITLE = '未熄的黎明 · 远路（晴川）'
RESOURCE = 'audio/music/first-light-road'
WORK = ROOT.parent / 'Singularity-asset-archive/work/first-light-clear-v14'

# A single voice carries a complete phrase. The middle voices leave the cadence
# open, so a new attack never needs to cut through an answering run.
HARP = 'folk-harp'
FLUTE = 'river-flute'
LOW = 'river-low-flute'
PHRASES = (
    (HARP, HARP, FLUTE, FLUTE, FLUTE, FLUTE, HARP, HARP),
    (FLUTE, FLUTE, FLUTE, FLUTE, HARP, HARP, HARP, HARP),
    (LOW, LOW, LOW, LOW, HARP, HARP, HARP, HARP),
    (HARP, HARP, HARP, HARP, FLUTE, FLUTE, FLUTE, FLUTE),
    (FLUTE, FLUTE, FLUTE, FLUTE, HARP, HARP, HARP, HARP),
    (FLUTE, FLUTE, FLUTE, FLUTE, HARP, HARP, HARP, HARP),
)
BARS = len(road.HARMONY)
SECONDS = BARS * 4 * BEAT

# Pivot on common tones in the quieter middle and keep the high answer in
# E-flat's pentatonic range. Each tuple is (offset, MIDI pitch, duration).
VARIATIONS = {
    1: ((.12, 63, 2.19),),
    3: ((.12, 62, 1.16), (1.66, 67, 1.54)),
    5: ((.07, 75, 1.13), (1.56, 74, .82), (2.68, 70, .98)),
    7: ((.22, 65, 1.18), (1.84, 62, 1.32)),
    11: ((.10, 68, 1.27), (1.70, 65, 1.36)),
    15: ((.18, 70, 2.10),),
    18: ((.31, 65, 2.46),),
    19: ((.14, 63, 2.42),),
    23: ((.22, 62, 1.75),),
    26: ((.26, 72, 1.52), (2.03, 68, 1.42)),
    31: ((.26, 65, 1.16), (1.72, 62, 1.32)),
    32: ((.48, 67, .89), (1.72, 72, 1.85)),
    33: ((.14, 75, 1.4), (1.79, 72, .75), (2.77, 70, .92)),
    34: ((.17, 65, .89), (1.45, 70, 1.10), (2.83, 72, .94)),
    35: ((.17, 67, 2.66),),
    39: ((.25, 65, 1.26), (1.92, 70, 1.0)),
    43: ((.17, 62, 1.26), (1.78, 67, 1.38)),
    47: ((.23, 62, 1.83),),
}


@lru_cache(maxsize=128)
def river_flute(pitch, held, variant):
    """A soft tongued entrance. Vibrato grows a little after the note settles."""
    low = pitch < 60
    tail = .35 if low else .25
    t = np.arange(round((held + tail)*RATE)) / RATE
    hz = 440 * 2**((pitch-69)/12)
    vibrato = np.sin(2*np.pi * (4.55 + .12*variant) * t + .4*variant)
    shape = 1 - np.exp(-t/.26)
    cents = -10*np.exp(-t/.047) + 9*vibrato*shape - 6*(t/(held+tail))**3
    phase = np.cumsum(hz * 2**(cents/1200)) * (2*np.pi/RATE)
    rng = np.random.default_rng(127 + 13*pitch + variant)
    air = shared.filtered_noise(rng, len(t), 610 if low else 960, 3900)
    exhale = np.sin(np.pi*t/(held+tail))
    colour = .69 + .32*exhale + .048*vibrato
    tone = (np.sin(phase) + colour * ((.23 if low else .15)*np.sin(2*phase)
            + .081*np.sin(3*phase) + .021*np.sin(4*phase))
            + (.054 + .11*np.exp(-31*t))*air)
    motion = .88 + .13*exhale - .21*(t/(held+tail)) + .042*vibrato*shape
    env = shared.fade_envelope(t, held, (.102 if low else .073) + variant*.008, tail)
    return (.44*tone*motion*env).astype(np.float32)


def instrument(name, pitch, held):
    kind, variant = name.split(':')
    if kind in (FLUTE, LOW):
        return river_flute(pitch, held, int(variant))
    y = road.scenes.instrument(name, pitch, held)
    if kind == HARP:
        # Shorten the sampler release to leave room for the next pitch.
        t = np.arange(len(y)) / RATE
        softened = sosfilt(butter(2, 2110, fs=RATE, output='sos'), y)
        return (softened * shared.fade_envelope(t, held, .022, .55)).astype(np.float32)
    if kind == 'cello-long':
        t = np.arange(len(y)) / RATE
        mellow = sosfilt(butter(2, 730, fs=RATE, output='sos'), y)
        return (mellow * shared.fade_envelope(t, held-.24, .53, .55)).astype(np.float32)
    return y


def score():
    notes = []
    for bar, (root, chord) in enumerate(road.HARMONY):
        section, local = divmod(bar, 8)
        lead = PHRASES[section][local]
        strength = (.94, 1, .85, .95, 1.02, .9)[section]
        phrase = VARIATIONS.get(bar, road.MELODY[bar])
        if bar == 18:
            root, chord = road.FM

        def add(kind, stem, pitch, offset, held, gain, pan=0., variant=0):
            notes.append(shared.Note(f'{kind}:{variant}', stem, pitch, round(bar*4+offset, 4),
                                     round(held, 4), round(gain*strength, 5), pan))

        for i, (offset, pitch, duration) in enumerate(phrase):
            if lead == LOW:
                pitch -= 12
            level = {FLUTE: .069, HARP: .15, LOW: .067}[lead]
            if pitch >= 70:
                level *= .75 if lead == HARP else .88
            if i:
                level *= .87 if i+1 == len(phrase) else .95
            held = duration * (.78 if lead == HARP else .97)
            add(lead, 'theme', pitch, offset, held, level, -.09 if lead == HARP else .06, (bar+i)%2)

        # Bass and wooden syncopation leave space between the phrases.
        add('bass-pulse', 'bass', root, .048, 2.05, .111)
        if section != 2 and local != 7:
            add('bass-pulse', 'bass', root, 3.05, .61, .054)
        if lead == FLUTE:
            add('wood-mallet', 'wood', chord[0], .09, 1.25, .076, -.25, bar%2)
            add(HARP, 'answer', chord[1], 1.56, 1.24, .064, -.18)
            if local not in (3, 7):
                add('wood-mallet', 'wood', chord[1], 2.61, 1.36, .054, .17)
        elif local != 7:
            add('wood-mallet', 'wood', chord[1], 1.56, 1.36, .072, .18, bar%2)
            if section != 2:
                add('wood-mallet', 'wood', chord[0], 2.58, 1.09, .049, -.23, (bar+1)%2)
        if len(phrase) == 1 and local != 7:
            add(HARP, 'answer', chord[2], 3.1, .64, .066, -.19)
        if bar in (4, 8, 12, 24, 28, 32, 34, 36, 40):
            add('original-drum', 'downbeat', 36, .025, .14, .042)

        # One sustained inner line, voiced below the theme.
        if bar%2 == 0:
            inner = (48, 51, 50, 55, 55, 53, 51, 58, 48, 48, 48, 55,
                     50, 51, 48, 55, 55, 50, 48, 58, 48, 51, 48, 55)[bar//2]
            add('cello-long', 'harmony', inner, .075, 7.94, .032 if section == 2 else .047, .24)
    return notes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--out', type=Path, default=WORK)
    args = parser.parse_args()
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    road.scenes.scene_music.prepare_library()
    helpers.BEAT = BEAT
    helpers.FRAMES = round(SECONDS * RATE)
    helpers.ROOM_SECONDS = 2.3
    helpers.ROOM_DECAY = 2.07
    helpers.ROOM_WET = .295
    notes = score()
    if any(n.held <= 0 or not 0 <= n.beat < BARS * 4 for n in notes):
        raise ValueError("Invalid note placement")
    pcm, wraps = helpers.render(SimpleNamespace(instrument=instrument), notes, 'road')
    if not np.isfinite(pcm).all():
        raise ValueError('Invalid render')
    raw = out / 'mix.wav'
    master = out / 'music-road-master.flac'
    mp3 = out / 'first-light-road.mp3'
    wavfile.write(raw, RATE, pcm)
    level = helpers.measure(args.ffmpeg, raw)
    gain = min(-24.1-float(level['input_i']), -3.5-float(level['input_tp']))
    wavfile.write(raw, RATE, pcm * 10**(gain/20))
    ffmpeg = [args.ffmpeg, '-v', 'error', '-nostdin', '-y']
    helpers.command([*ffmpeg, '-i', raw, '-c:a', 'flac', '-sample_fmt', 's32',
                     '-bits_per_raw_sample', 24, master])
    helpers.command([*ffmpeg, '-i', master, '-c:a', 'libmp3lame', '-b:a', '160k',
                     '-ar', RATE, '-metadata', 'title='+TITLE, mp3])
    encoded = helpers.measure(args.ffmpeg, mp3)
    binary = subprocess.check_output([*ffmpeg, '-i', mp3, '-f', 'f32le', '-'])
    decoded = np.frombuffer(binary, '<f4').reshape(-1, 2)
    boundary = float(np.max(np.abs(decoded[0] - decoded[-1])))
    if (decoded.shape != pcm.shape or float(encoded['input_tp']) > -1
            or not np.isfinite(decoded).all() or boundary > .02):
        raise ValueError('Check decoded duration, peak and seam')
    mono = np.sqrt(np.mean(decoded.mean(axis=1)**2) / np.mean(decoded**2))
    report = dict(title=TITLE, resourcePath=RESOURCE, sha256=music.digest(mp3),
                  masterSha256=music.digest(master), runtimeBytes=mp3.stat().st_size,
                  bpm=BPM, bars=BARS, seconds=round(SECONDS, 4), notes=len(notes),
                  tailWrappedNotes=wraps, integratedLufs=float(encoded['input_i']),
                  truePeakDbtp=float(encoded['input_tp']), pcm=music.legacy.audio_metrics(decoded),
                  monoFoldDownDb=round(float(20*np.log10(mono)), 3),
                  boundaryStep=boundary, maximumAdjacentStep=float(np.max(np.abs(np.diff(decoded, axis=0)))))
    helpers.write_json(out / 'encoded-check.json', report)
    print(report)


if __name__ == '__main__':
    main()

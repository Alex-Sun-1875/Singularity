"""Render the five original First Light cues with the existing Cocos audio pipeline."""

from __future__ import annotations

import argparse
from functools import lru_cache
import importlib.util
from pathlib import Path
import sys
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[4]
TOOLS = ROOT / 'src/cocos/tools'
OUT = ROOT / 'source-art/audio/first-light-v11'
spec = importlib.util.spec_from_file_location('scene_music', TOOLS / 'music-camp-v10/make_scene_music.py')
scene_music = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = scene_music
spec.loader.exec_module(scene_music)
music = scene_music.music

TITLE = '未熄的黎明'
BPM = 150
BEAT = 60 / BPM
BARS = 40
AFTERMATH_BPM = 128
AFTERMATH_BARS = 8
REFERENCE = 'https://www.douyin.com/note/7711732286903613858'
LABELS = {'town': '炉边', 'wild': '越岭', 'ruins': '石下余响', 'combat': '破晓之前', 'aftermath': '余热'}
TARGET_LUFS = {'town': -23, 'wild': -22, 'ruins': -24, 'combat': -21, 'aftermath': -23.5}
ROOM_WET = {'town': .23, 'wild': .21, 'ruins': .38, 'combat': .18}

# Each voicing keeps the common tones audible when the bass changes.
CM = (36, (48, 55, 62, 63))
AB = (44, (48, 55, 60, 63))
EB = (39, (51, 55, 62, 67))
EB_G = (43, (51, 55, 58, 63))
BB = (46, (53, 58, 60, 65))
BB_D = (38, (53, 58, 62, 65))
FM = (41, (48, 53, 56, 63))
CM_EB = (39, (48, 55, 60, 62))
CM_G = (43, (48, 55, 60, 63))
GSUS = (43, (50, 55, 60, 65))
G = (43, (50, 55, 59, 65))
HARMONY = (
    CM, AB, EB_G, BB, FM, CM_EB, AB, GSUS,
    CM, AB, EB, BB_D, FM, CM_G, AB, G,
    AB, EB_G, BB, CM, FM, AB, GSUS, G,
    EB, BB_D, CM, AB, FM, CM_G, AB, BB,
    CM, AB, EB_G, BB, FM, CM_EB, AB, GSUS,
)

# Offset, MIDI pitch and length, all measured against the shared beat grid.
MELODY = (
    ((.55, 67, 1.36), (2.15, 74, .7), (3.05, 72, .9)),
    ((.15, 67, 2.4), (3.1, 63, .66)),
    ((.35, 65, .88), (1.4, 67, 1.34), (3.05, 70, .70)),
    ((.1, 69, .75), (.95, 65, 2.75)),
    ((.55, 60, .8), (1.55, 68, 1.27), (3.04, 67, .73)),
    ((.15, 63, 2.25), (3.06, 62, .65)),
    ((.21, 60, 1.7), (2.12, 67, 1.35)),
    ((.15, 65, 1.5), (2.15, 62, 1.1)),
    ((.55, 67, 1.4), (2.25, 74, .68), (3.07, 72, .9)),
    ((.1, 67, 2.1), (2.6, 68, .55), (3.34, 70, .58)),
    ((.1, 74, 1.1), (1.42, 75, 2.6)),
    ((.4, 72, 1.35), (2.25, 70, 1.3)),
    ((.3, 68, 1.75), (2.4, 72, 1.3)),
    ((.3, 67, .9), (1.53, 63, 2.05)),
    ((.2, 67, .7), (1.04, 68, 1.55)),
    ((.7, 65, .85), (1.76, 62, .9), (2.9, 59, .7)),
    ((.26, 60, 1.48), (2.12, 67, 1.35)),
    ((.15, 70, 2.6), (3.15, 67, .7)),
    ((.14, 72, .95), (1.3, 74, 2.2)),
    ((.12, 75, 2.4), (2.92, 72, .8)),
    ((.32, 77, 1.4), (1.98, 75, 1.3)),
    ((.13, 72, 2.9),),
    ((.18, 74, 1.45), (1.88, 72, 1.45)),
    ((.15, 71, 1.45), (2.35, 74, 1.1)),
    ((.08, 79, 2.48), (2.8, 77, .98)),
    ((.14, 74, 1.85), (2.28, 70, 1.46)),
    ((.34, 72, 1.38), (2.15, 74, .52), (2.95, 75, .89)),
    ((.16, 72, 2.8),),
    ((.16, 77, 2.48), (3.05, 75, .74)),
    ((.13, 72, 2.5), (2.93, 67, .9)),
    ((.18, 70, 1.25), (1.74, 72, 1.9)),
    ((.14, 74, 2.57), (3.0, 70, .68)),
    ((.52, 67, 1.48), (2.26, 74, .64), (3.06, 72, .9)),
    ((.12, 67, 2.7),),
    ((.37, 65, 1.03), (1.63, 67, 1.65)),
    ((.16, 65, 2.0), (2.54, 58, .8)),
    ((.57, 60, 1.2), (2.03, 68, 1.05)),
    ((.2, 67, 1.5), (2, 63, 1.55)),
    ((.38, 60, 2.9),),
    ((.18, 62, 2.65),),
)

ENERGY = {
    'town': (.69, .79, .9, 1, .71),
    'wild': (.65, .84, 1.02, 1.22, .77),
    'ruins': (.58, .71, .81, .92, .62),
    'combat': (.89, 1.02, 1.11, 1.23, .92),
}
ARP = {
    'town': ((.08, 0), (1.52, 1), (2.56, 2), (3.51, 1)),
    'wild': ((.06, 0), (.56, 1), (1.56, 2), (2.55, 3), (3.04, 1), (3.57, 2)),
    'ruins': ((.22, 0), (1.79, 2), (3.08, 1)),
    'combat': ((.04, 0), (.51, 1), (1.02, 2), (1.54, 1), (2.04, 3), (2.54, 2), (3.08, 1), (3.55, 2)),
}
THEME_LEVEL = {'wood-mallet': .18, 'original-flute': .092, 'original-low-flute': .094, 'oboe': .22, 'horn-long': .23}


@lru_cache(maxsize=96)
def wood_mallet(pitch, held, variant):
    """Modal resonances of a struck wooden bar, with a soft rubber-mallet attack."""
    time = np.arange(round((held + .52) * music.RATE)) / music.RATE
    frequency = 440 * 2 ** ((pitch - 69) / 12)
    sound = np.zeros_like(time)
    for ratio, amplitude, damping in ((1, .32, 2.8), (4.02, .077, 14), (9.88, .019, 45)):
        sound += amplitude * np.sin(2 * np.pi * frequency * ratio * time) * np.exp(-time * (damping + variant * .12))
    sound *= music.shared.fade_envelope(time, held, .004, .52)
    return sound.astype(np.float32)


@lru_cache(maxsize=64)
def bass_pulse(pitch, held):
    """Rounded synth bass with a second harmonic that carries on small speakers."""
    release = .32
    time = np.arange(round((held + release) * music.RATE)) / music.RATE
    phase = time * (2 * np.pi * 440 * 2 ** ((pitch - 69) / 12))
    sound = .27 * np.sin(phase) + .12 * np.sin(2 * phase) + .035 * np.sin(3 * phase) * np.exp(-time * 6)
    sound *= music.shared.fade_envelope(time, held, .027, release) * np.exp(-time * 1.4)
    return sound.astype(np.float32)


def instrument(identifier, pitch, held):
    kind, _, variant = identifier.partition(':')
    if kind == 'wood-mallet':
        return wood_mallet(pitch, held, int(variant))
    if kind == 'bass-pulse':
        return bass_pulse(pitch, held)
    return scene_music.instrument(identifier, pitch, held)


def write_aftermath(add):
    closing = (CM, AB, EB_G, BB, FM, AB, GSUS, CM)
    for bar, (root, chord) in enumerate(closing):
        beat = bar * 4
        add('wood-mallet', 'closing-bass', root + 12, beat + .07, 2.5, .135, -.18)
        for i, pitch in enumerate(chord[1:3]):
            add('wood-mallet', 'closing-chords', pitch + 12, beat + .45 + i * .73, 2.5, .092 - .012 * i, .14, i)
    for bar, phrase in zip((0, 1, 2, 3, 4, 6), MELODY[:6]):
        offset, pitch, length = phrase[0]
        add('original-low-flute', 'farewell', pitch - 12, bar * 4 + offset, length + .45, .079, -.1)
    add('wood-mallet', 'farewell', 72, 28.2, 2.25, .18, .05)
    add('original-low-flute', 'closing-tonic', 48, 28.15, 2.45, .067, -.09)


def write_pulse(add, mode, bar, root, energy):
    section, local = divmod(bar, 8)
    if mode != 'combat' and (mode != 'wild' or section in (0, 4)):
        return
    beat = bar * 4
    # Three, three and two eighth notes against the slower two-beat phrase.
    if mode == 'wild':
        add('bass-pulse', 'soft-pulse', root, beat + .05, 1.15, .078 * energy, 0)
        if section >= 2:
            add('bass-pulse', 'soft-pulse', root, beat + 3.05, .58, .052 * energy, 0)
            add('original-shaker', 'light-pulse', 48, beat + 1.56, .08, .072 * energy, .24, bar)
        return

    for offset, weight in ((.035, 1), (1.54, .66), (3.04, .81)):
        add('bass-pulse', 'low-pulse', root, beat + offset, .7, .15 * energy * weight, 0)
    add('bass-drum', 'downbeat', 36, beat + .024, .20, .27 * energy, 0, bar)
    add('original-frame-drum', 'backbeat', 48, beat + 2.08, .12, .19 * energy, .12)
    if local % 2 == 0:
        add('war-drum', 'answering-pulse', 36, beat + 3.1, .14, .15 * energy, -.18, bar)
    if section in (2, 3):
        for offset in (1.03, 2.59, 3.55):
            add('wood-mallet', 'wood-pulse', root + 12, beat + offset, .27, .083 * energy, -.27, bar)
        for offset in (.56, 2.57):
            add('original-shaker', 'light-pulse', 48, beat + offset, .07, .088 * energy, .24, bar)


def score(mode):
    notes = []

    def add(kind, stem, pitch, beat, held, level, pan=0, variant=0):
        notes.append(music.shared.Note(f'{kind}:{variant % 2}', stem, pitch, round(beat, 4), held, round(level, 4), pan))

    if mode == 'aftermath':
        write_aftermath(add)
        return notes

    for bar, ((root, chord), phrase) in enumerate(zip(HARMONY, MELODY)):
        beat = bar * 4
        section, local = divmod(bar, 8)
        energy = ENERGY[mode][section]
        combat = mode == 'combat'
        ruins = mode == 'ruins'
        tones = (root + 12, chord[1], chord[2] + (0 if ruins else 12), chord[3])
        pattern = ARP[mode]
        if mode == 'wild' and section in (0, 4):
            pattern = pattern[::2]
        for i, (offset, degree) in enumerate(pattern):
            weight = (1, .72, .87, .67)[i % 4]
            add('wood-mallet', 'broken-chords', tones[degree], beat + offset, 1.25 + .15 * (i % 3),
                .11 * energy * weight, (-.24, -.04, .19, .09)[i % 4], bar + i)

        if mode != 'town' or section in (2, 3) or local in (2, 6):
            add('original-low-flute', 'bass', root + (12 if root < 41 else 0), beat + .06, 3.35, .050 * energy, -.19)
        if section in (2, 3) or combat or local % 4 == 0:
            add('original-flute', 'held-harmony', chord[2], beat + .21, 3.68, .032 * energy, .32)
            add('original-low-flute', 'held-harmony', chord[1], beat + .42, 3.48, .027 * energy, -.29)

        if mode == 'town':
            lead, octave = ('original-flute', 0) if section in (2, 3) else ('wood-mallet', 0)
        elif ruins:
            lead, octave = ('wood-mallet', 0) if section == 2 and local % 2 == 1 else ('original-low-flute', -12)
            if local % 4 == 3:
                phrase = phrase[:1]
        elif combat and local in (0, 1, 4, 5):
            lead, octave = 'horn-long', -12
        else:
            lead, octave = ('original-flute', 0) if mode == 'wild' and section in (0, 2, 4) else ('oboe', 0)
        level = THEME_LEVEL[lead]
        for i, (offset, pitch, held) in enumerate(phrase):
            add(lead, 'theme', pitch + octave, beat + offset, held, level * energy * (1 - .08 * i), .04)

        if mode == 'wild' and section in (1, 2, 3) and local % 4 in (0, 2):
            add('horn-long', 'ridge-answer', chord[1], beat + 1.8, 1.9, .10 * energy, -.24)
        if ruins and local in (0, 5):
            add('original-bronze', 'distant-ring', 60, beat + .17, .2, .035 * energy, .28)
        write_pulse(add, mode, bar, root, energy)
    return notes


def export_showcase(ffmpeg, renders):
    rate = music.RATE
    # Show the theme in its quiet and climactic forms before the final cadence.
    excerpts = [('town', 0, 8), ('wild', 8, 16), ('ruins', 16, 24), ('combat', 24, 32), ('aftermath', 0, 8)]
    preview = np.empty((0, 2), dtype=np.float32)
    markers = []
    overlap = round(1.25 * rate)
    ramp = np.linspace(0, 1, overlap, dtype=np.float32)[:, None]
    for mode, first, last in excerpts:
        start_at = len(preview) / rate
        excerpt_beat = 60 / AFTERMATH_BPM if mode == 'aftermath' else BEAT
        clip = renders[mode][round(first * 4 * excerpt_beat * rate):round(last * 4 * excerpt_beat * rate)]
        if len(preview):
            preview = np.concatenate((preview[:-overlap], preview[-overlap:] * (1 - ramp) + clip[:overlap] * ramp, clip[overlap:]))
            start_at -= overlap / rate
        else:
            preview = clip.copy()
        markers.append({'mode': mode, 'start': start_at, 'end': len(preview) / rate})
    preview[:round(.12 * rate)] *= np.linspace(0, 1, round(.12 * rate))[:, None]
    with tempfile.TemporaryDirectory(prefix='sword-fire-first-light-') as scratch:
        folder = OUT / 'audition'
        folder.mkdir(exist_ok=True)
        music.delivery.STUDY = OUT
        report = music.delivery.emit(ffmpeg, folder, 'first-light-scenes', TITLE, preview, Path(scratch))
    return report, markers


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', type=Path, default=music.helpers.DEFAULT_FFMPEG)
    args = parser.parse_args()
    if not args.ffmpeg.is_file():
        parser.error('Specify an installed FFmpeg with --ffmpeg')

    scene_music.prepare_library()
    OUT.mkdir(parents=True, exist_ok=True)
    music.OUT = OUT
    music.TITLE = TITLE
    music.TONALITY = 'C minor / E-flat major'
    music.BARS = BARS
    music.SECONDS = BARS * 4 * BEAT
    music.METER = '4/4'
    music.AFTERMATH_BARS = AFTERMATH_BARS
    music.AFTERMATH_SECONDS = AFTERMATH_BARS * 4 * (60 / AFTERMATH_BPM)
    music.TRACKS = {mode: f'first-light-{mode}' for mode in LABELS}
    music.MODE_LABELS = LABELS
    music.TARGET_LUFS = TARGET_LUFS
    music.score = score
    music.instrument = instrument
    music.helpers.ROOM_SECONDS = 2.6
    music.helpers.ROOM_DECAY = 1.9
    reports, renders = [], {}
    for mode in LABELS:
        music.BPM = AFTERMATH_BPM if mode == 'aftermath' else BPM
        music.BEAT = 60 / music.BPM
        music.helpers.ROOM_WET = ROOM_WET.get(mode, 0)
        report, renders[mode] = music.export(args.ffmpeg, mode)
        reports.append(report)
    preview, markers = export_showcase(args.ffmpeg, renders)
    music.helpers.write_json(OUT / 'manifest.json', {
        'title': TITLE, 'instrumental': True, 'arrangement': 'woodwinds, French horn, wooden mallets, synth bass and percussion',
        'tracks': reports, 'preview': preview, 'previewSections': markers,
        'runtimeBytes': sum(track['runtimeBytes'] for track in reports),
        'reference': {'title': 'Gravity of Our Departure', 'composer': '公孙隐白', 'platform': '汽水音乐', 'providedPlaybackPage': REFERENCE},
        'sourceManifests': [
            'source-art/audio/scene-music-v10/sources/source-manifest.json',
            'source-art/audio/iron-rally-v2/sources/vsco/source-manifest.json',
        ],
    })


if __name__ == '__main__':
    main()

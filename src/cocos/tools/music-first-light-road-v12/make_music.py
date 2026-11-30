"""Render the single First Light road loop with the existing instrumental sampler."""

from __future__ import annotations

import argparse
import importlib.util
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT / 'source-art/audio/first-light-road-v12'
spec = importlib.util.spec_from_file_location(
    'first_light_scenes', ROOT / 'src/cocos/tools/music-first-light-v11/make_music.py'
)
scenes = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = scenes
spec.loader.exec_module(scenes)
music = scenes.music

BPM = 150
BEAT = 60 / BPM
TITLE = '未熄的黎明'
LABEL = '远路'

CM = scenes.CM
AB = scenes.AB
FM = scenes.FM
EB = scenes.EB
EB_G = scenes.EB_G
BB = scenes.BB
BB_D = scenes.BB_D
CM_EB = scenes.CM_EB
CM_G = scenes.CM_G
GSUS = scenes.GSUS
DB = (37, (53, 56, 60, 63))
AB_C = (36, (48, 56, 60, 63))
F_SUS = (41, (48, 55, 58, 63))

HARMONY = (
    CM, AB_C, FM, EB_G, CM, BB, AB, GSUS,
    CM, EB, BB_D, FM, AB, EB_G, F_SUS, BB,
    CM_G, AB_C, DB, CM_EB, F_SUS, AB, CM_G, GSUS,
    CM, BB, AB, EB_G, FM, CM_EB, AB, GSUS,
    AB, EB, BB_D, CM, FM, AB_C, F_SUS, BB,
    CM, AB_C, FM, EB_G, CM_EB, AB, F_SUS, GSUS,
)

# Each eight-bar phrase moves between a low, sustained answer and clearer short notes.
MELODY = (
    ((.43, 67, 1.14), (1.74, 72, .92), (3.03, 70, .82)),
    ((.09, 63, 2.58), (3.12, 65, .79)),
    ((.21, 68, 1.34), (1.83, 67, .77), (2.81, 60, 1.12)),
    ((.18, 62, 1.28), (1.69, 67, 2.14)),
    ((.50, 67, .92), (1.62, 72, 1.26), (3.12, 74, .73)),
    ((.11, 77, 1.74), (2.07, 74, .82), (3.1, 70, .76)),
    ((.25, 72, 1.18), (1.68, 68, 1.31), (3.23, 67, .66)),
    ((.19, 65, 1.61), (2.14, 62, 1.44)),
    ((.32, 67, 1.08), (1.69, 72, .92), (2.95, 75, 1.02)),
    ((.16, 74, 1.63), (2.09, 70, 1.66)),
    ((.20, 65, 1.14), (1.53, 70, .9), (2.70, 72, 1.23)),
    ((.16, 68, 1.54), (1.99, 65, 1.65)),
    ((.42, 67, .90), (1.58, 72, 1.15), (3.01, 75, .82)),
    ((.18, 74, 2.33), (2.91, 67, .84)),
    ((.22, 65, 1.39), (1.88, 60, 1.52)),
    ((.48, 62, 1.18), (1.90, 65, 1.24)),
    ((.46, 67, 2.39), (3.08, 72, .79)),
    ((.27, 68, 2.21),),
    ((.83, 65, 1.62), (2.78, 63, 1.11)),
    ((.27, 62, 2.54),),
    ((.54, 65, 1.23), (2.22, 67, 1.37)),
    ((.45, 68, 2.66),),
    ((.29, 67, 2.5),),
    ((.97, 62, 2.16),),
    ((.41, 67, 1.05), (1.70, 72, .92), (2.98, 70, .94)),
    ((.12, 65, 1.38), (1.83, 70, 1.85)),
    ((.29, 72, 1.55), (2.10, 68, .73), (3.12, 75, .72)),
    ((.18, 74, 1.71), (2.18, 67, 1.57)),
    ((.45, 65, 1.23), (1.97, 68, .80), (3.03, 72, .85)),
    ((.21, 70, 1.39), (1.83, 67, 1.65)),
    ((.24, 68, 1.25), (1.77, 72, 1.50)),
    ((.29, 65, 1.13), (1.71, 62, 1.47)),
    ((.45, 72, 1.04), (1.76, 75, 2.1)),
    ((.12, 77, 1.2), (1.56, 75, .71), (2.54, 74, 1.35)),
    ((.18, 70, .92), (1.35, 74, 1.23), (2.84, 77, 1.03)),
    ((.13, 79, 1.63), (2.06, 75, 1.62)),
    ((.33, 72, 1.03), (1.63, 68, .86), (2.77, 65, 1.15)),
    ((.16, 67, 1.56), (2.08, 72, 1.76)),
    ((.25, 70, 1.27), (1.84, 67, 1.87)),
    ((.32, 65, 1.41), (2.06, 62, 1.51)),
    ((.42, 67, 1.14), (1.73, 72, .92), (3.02, 70, .89)),
    ((.10, 63, 2.77),),
    ((.36, 68, 1.42), (2.03, 67, 1.48)),
    ((.25, 62, 1.22), (1.79, 67, 1.70)),
    ((.49, 65, 1.33), (2.13, 60, 1.61)),
    ((.30, 63, 1.07), (1.62, 68, 1.89)),
    ((.25, 67, 2.35),),
    ((.38, 62, 2.2), (3.08, 65, .63)),
)

STRENGTH = (.86, .95, .78, .92, 1.07, .87)
LEADS = (
    ('original-flute', 0, .087), ('oboe', 0, .16), ('original-low-flute', -12, .091),
    ('original-flute', 0, .091), ('original-flute', 0, .12), ('original-low-flute', 0, .085),
)


def score(_mode):
    notes = []

    def add(kind, stem, pitch, beat, held, level, pan=0, variant=0):
        notes.append(music.shared.Note(f'{kind}:{variant % 2}', stem, pitch, round(beat, 4), held, round(level, 4), pan))

    for bar, ((root, chord), phrase) in enumerate(zip(HARMONY, MELODY, strict=True)):
        section, local = divmod(bar, 8)
        beat = bar * 4
        strength = STRENGTH[section]
        lead, octave, level = LEADS[section]
        for offset, pitch, held in phrase:
            add(lead, 'theme', pitch + octave, beat + offset, held, level * strength, .05)

        notes_in_chord = (root + 12, chord[1], chord[2] + 12, chord[3])
        rhythm = ((.08, 0), (.58, 1), (1.56, 2), (2.56, 1), (3.05, 3), (3.57, 1))
        if section == 2:
            rhythm = ((.15, 0), (1.61, 2), (3.12, 1))
        for i, (offset, degree) in enumerate(rhythm):
            weight = (1, .62, .84, .63)[i % 4]
            add('wood-mallet', 'wooden-figure', notes_in_chord[degree], beat + offset, 1.34,
                .110 * strength * weight, (-.28, -.08, .20, .08)[i % 4], i + bar)

        add('bass-pulse', 'bass', root, beat + .046, 1.34, .112 * strength)
        if section != 2 or local % 2 == 0:
            add('bass-pulse', 'bass', root, beat + 3.052, .56, .071 * strength)
        if section in (3, 4):
            add('bass-pulse', 'bass', root, beat + 1.555, .75, .085 * strength)

        add('original-low-flute', 'held-harmony', chord[0], beat + .15, 3.73, .043 * strength, -.23)
        if section in (1, 3, 4) or local % 2 == 0:
            add('original-flute', 'held-harmony', chord[2], beat + .43, 3.2, .031 * strength, .29)

        if section in (1, 4) and local in (1, 3, 6):
            add('horn-long', 'response', chord[1], beat + 1.75, 1.95, .078 * strength, -.27)
        if section == 2 and local in (1, 5):
            add('original-bronze', 'distant-ring', 60, beat + .2, .29, .036, .32)
        if section != 2 and (local % 2 == 0 or section == 4):
            add('bass-drum', 'low-drum', 36, beat + .02, .17, .12 * strength, 0, bar)
        if section in (1, 3, 4):
            add('original-frame-drum', 'light-offbeat', 48, beat + 2.11, .1, .075 * strength, .18)
            add('original-shaker', 'light-offbeat', 48, beat + 3.12, .075, .088 * strength, .24, bar)
    return notes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', type=Path, default=music.helpers.DEFAULT_FFMPEG)
    args = parser.parse_args()
    if not args.ffmpeg.is_file():
        parser.error('Specify an installed FFmpeg with --ffmpeg')

    scenes.scene_music.prepare_library()
    OUT.mkdir(parents=True, exist_ok=True)
    music.OUT = OUT
    music.TITLE = TITLE
    music.TONALITY = 'C minor with a Neapolitan colour in the middle phrase'
    music.BPM = BPM
    music.BEAT = BEAT
    music.BARS = len(HARMONY)
    music.SECONDS = music.BARS * 4 * BEAT
    music.METER = '4/4'
    music.TRACKS = {'road': 'first-light-road'}
    music.MODE_LABELS = {'road': LABEL}
    music.TARGET_LUFS = {'road': -22.5}
    music.score = score
    music.instrument = scenes.instrument
    music.helpers.ROOM_SECONDS = 2.7
    music.helpers.ROOM_DECAY = 1.8
    music.helpers.ROOM_WET = .27

    report, _ = music.export(args.ffmpeg, 'road')
    music.helpers.write_json(OUT / 'manifest.json', {
        'title': f'{TITLE} · {LABEL}', 'track': report,
        'styleReference': {'audition': 'source-art/audio/first-light-v11/audition/first-light-scenes.mp3',
                           'startSeconds': 15, 'endSeconds': 40},
        'sourceManifests': [
            'source-art/audio/scene-music-v10/sources/source-manifest.json',
            'source-art/audio/iron-rally-v2/sources/vsco/source-manifest.json',
        ],
    })


if __name__ == '__main__':
    main()

"""Connect V8's phrase tails and harp pickups without adding a string bed."""
from dataclasses import replace
import importlib.util
import json
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[4]
spec=importlib.util.spec_from_file_location('_flow_composition',ROOT/'src/cocos/tools/music-embers-breath-v8/make_music.py')
base=importlib.util.module_from_spec(spec);sys.modules[spec.name]=base;spec.loader.exec_module(base)
original_score=base.score


def score(mode):
    notes=original_score(mode)
    # At each form boundary let the outgoing melody overlap the new harmony.
    for bar in (5,7,9,15,17,19,25,27,29,35,37):
        candidates=[i for i,n in enumerate(notes) if n.stem in ('calm-voice','shadow-voice') and bar*4<=n.beat<(bar+1)*4]
        if candidates:
            i=max(candidates,key=lambda i:notes[i].beat);n=notes[i]
            notes[i]=replace(n,held=round(max(n.held,(bar+1)*4+.75-n.beat),5))
    # Short connective figures at the actual thin phrase tails; varied voicings,
    # rather than reinstating the removed bowed pulse or a repeated full-bar bed.
    for i,bar in enumerate((1,5,6,7,9,10,13,15,16,17,19,23,25,26,27,29,35,36,37,39,0)):
        root,chord=base.HARMONY[bar];next_root,next_chord=base.HARMONY[(bar+1)%base.BARS]
        common=({p%12 for p in chord}|{root%12})&({p%12 for p in next_chord}|{next_root%12})
        tones=[p for p in range(62,75) if p%12 in common]
        pitch=min(tones,key=lambda p:abs(p-(67+i%3))) if tones else chord[i%3]+12
        offset=(3.35,3.5,3.65)[i%3]
        notes.append(base.music.shared.Note('original-harp:0','connected-harp',pitch,bar*4+offset,1.65,.066,.22))
    # Carry the final chapter into the loop head instead of leaving an empty bar.
    notes.append(base.music.shared.Note('original-flute:0','loop-carry',69,39*4+.85,4.1,.135,.02))
    return notes


if __name__=='__main__':
    base.OUT=ROOT/'source-art/audio/embers-flow-v9';base.PREFIX='embers-flow'
    base.PREVIEW_NAME='embers-flow-two-chapters';base.TITLE='余烬·风息 连贯版';base.score=score
    base.main()
    path=base.OUT/'manifest.json';m=json.loads(path.read_text(encoding='utf-8'))
    m['continuityChange']='User requested removal of middle pauses: outgoing flute tails overlap the next phrase; twenty-one quiet harp pickups connect thin phrase endings; one flute carry bridges the loop. V8 form and eight cello notes remain.'
    m['userDirection']='Keep alternating calm and shadow passages; remove the audible middle stops and make the handoffs smooth.'
    base.music.helpers.write_json(path,m)

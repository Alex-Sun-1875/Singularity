"""Through-compose calm passages and short shadow replies from existing assets.

Four distinct ten-bar chapters: six calm bars, two shadow bars, two release
bars. No bowed ostinato, string pad, brass or marching rhythm. The original
aftermath and all historical runtime files are preserved.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
from pathlib import Path
import sys
import tempfile

import numpy as np

ROOT=Path(__file__).resolve().parents[4]
spec=importlib.util.spec_from_file_location('_breath_shared',ROOT/'src/cocos/tools/music-embers-story-v5/make_music.py')
shared=importlib.util.module_from_spec(spec);sys.modules[spec.name]=shared;spec.loader.exec_module(shared)
music=shared.music
OUT=ROOT/'source-art/audio/embers-breath-v8'
RUNTIME=ROOT/'src/cocos/assets/resources/audio/music'
TITLE='余烬·风息'
PREFIX='embers-breath'
PREVIEW_NAME='embers-breath-two-chapters'
BPM=88;BARS=40;BEAT=60/BPM;RATE=44100;SECONDS=BARS*4*BEAT

# D Dorian vocabulary, with different harmonic routes and inversions per chapter.
HARMONY=(
 (38,(50,57,65)),(41,(53,60,69)),(36,(52,55,62)),(43,(55,59,62)),(45,(57,60,67)),
 (41,(53,57,60)),(38,(50,57,65)),(40,(52,59,67)),(43,(55,59,62)),(36,(52,55,62)),
 (41,(53,60,69)),(40,(52,55,60)),(43,(55,59,62)),(38,(53,57,62)),(45,(52,57,60)),
 (36,(55,60,64)),(40,(52,59,67)),(38,(50,57,65)),(41,(53,60,69)),(38,(53,57,62)),
 (36,(52,55,62)),(35,(55,59,62)),(45,(52,57,60)),(41,(53,60,69)),(40,(52,59,67)),
 (38,(50,57,65)),(45,(52,57,60)),(40,(52,59,67)),(43,(55,59,62)),(41,(53,57,60)),
 (38,(50,57,65)),(45,(52,57,60)),(41,(53,60,69)),(36,(52,55,62)),(43,(55,59,62)),
 (40,(52,59,67)),(38,(50,57,65)),(38,(50,57,64)),(43,(55,59,62)),(38,(53,57,62)),
)
CALM=(
 (((.75,74,1.3),(2.5,77,.95)),((.5,76,1.3),(2.3,74,1.0)),(),
  ((.5,71,1.4),(2.5,69,1.1)),((1.,72,1.4),(3.,71,.65)),((.5,69,2.),)),
 (((.8,69,1.3),(2.6,72,.9)),((.6,74,2.2),),(),
  ((.65,77,1.3),(2.6,76,.9)),((.7,72,1.25),(2.6,69,.9)),((.6,67,1.3),(2.5,69,.85))),
 ((),(),((.7,76,1.4),(2.6,74,.9)),((.8,72,1.3),(2.7,69,.8)),
  ((.6,71,2.2),),((.65,74,1.3),(2.6,72,.85))),
 (((.8,74,1.4),(2.7,77,.85)),((.6,76,1.4),(2.7,72,.85)),(),
  ((.7,69,1.4),(2.7,67,.85)),((.8,71,1.3),(2.7,74,.85)),((.65,76,1.2),(2.4,74,1.15))),
)
SHADOW=(
 (((1.5,65,1.4),),((.5,64,1.3),(2.5,62,.9))),
 (((.75,67,1.7),(3.,65,.6)),((.7,62,1.5),(2.8,59,.7))),
 (((.5,64,2.),(3.,62,.6)),((1.,59,1.4),(3.,60,.65))),
 (((1.,65,1.3),(3.,64,.7)),((.5,62,2.3),)),
)
RETURNS=(((),((1.3,72,1.5),)),(((1.,72,1.6),),((.7,74,1.8),)),
         ((),((.8,69,1.8),)),(((1.,71,1.4),(2.8,69,.7)),()))
PLUCK_PATTERNS=(
 ((.25,0,.75),(1.55,2,.65),(3.,3,.65)),((.65,1,.85),(2.35,3,1.)),
 ((.4,0,.65),(1.2,1,.55),(2.65,2,.8)),((.9,2,1.),(2.7,3,1.)),
 ((.25,1,.75),(1.85,3,.8)),
)
CHAPTER_NAMES=('晨风','溪光','静水','归途')


def score(mode):
    notes=[];combat=mode=='combat'
    def add(kind,stem,pitch,at,held,level,pan=0,variant=0):
        notes.append(music.shared.Note(kind+':'+str(variant%2),stem,pitch,round(at,5),held,round(level,5),pan))
    for bar,(root,chord) in enumerate(HARMONY):
        chapter,local=divmod(bar,10);at=bar*4
        dark=6<=local<8;release=local>=8
        # Pluck rhythm and voice-leading change with each phrase. Never short bows.
        pitches=(root+12,chord[0]+12,chord[1]+12,chord[2])
        pattern=PLUCK_PATTERNS[(local+chapter*2)%len(PLUCK_PATTERNS)]
        if dark:pattern=((.55,1,.9),(2.8,3,.7)) if local==6 else ((1.1,2,1.),)
        if release:pattern=((.3,1,.9),(1.6,3,.85)) if local==8 else ((.35,0,1.),)
        for i,(offset,index,held) in enumerate(pattern):
            add('original-lute','warm-pluck',pitches[index],at+offset,held,
                (.075 if dark else .125)*(1 if i==0 else .83),-.28,chapter+i)
        if not dark:
            # Harp replaces strings as harmonic space, with several harp-only bars.
            for i,(offset,index) in enumerate(((1.1,1),(2.8,2)) if local in (2,4,8) else ((2.,1),)):
                if local==9:continue
                add('original-harp','open-harmony',chord[index]+12,at+offset,.8,.075 if release else .09,.30)
            if chapter==2 and local in (0,1) or local==2:
                arpeggio=(chord[0]+12,chord[2],chord[1]+12)
                for i,pitch in enumerate(arpeggio):
                    add('original-harp','harp-lead',pitch,at+.45+i*1.1,.9,.12,.15)
            phrase=CALM[chapter][local] if local<6 else RETURNS[chapter][local-8]
            for offset,pitch,held in phrase:
                add('original-flute','calm-voice',pitch,at+offset,held,.215 if combat else .235,.04)
        else:
            for offset,pitch,held in SHADOW[chapter][local-6]:
                add('original-low-flute','shadow-voice',pitch,at+offset,held,.15,-.02)
            # Two isolated bowed gestures per ten bars; no persistent drone or pad.
            add('cello-long','brief-shadow',root if local==6 else root+12,
                at+(.2 if local==6 else 2.4),3.2 if local==6 else 1.2,
                (.19 if combat else .16) if local==6 else (.13 if combat else .105),-.13,chapter)
        # Combat breathes in the same form; drive comes from plucks/soft percussion.
        if combat and local in (0,1,3,4):
            for offset,level in ((1.5,.065),(3.15,.045)):
                add('original-frame-drum','soft-motion',48,at+offset,.09,level,.17)
            if local in (1,4):
                add('original-lute','light-motion',chord[1]+12,at+2.9,.4,.055,-.25)
        if combat and local in (0,6):
            add('bass-drum','weight-accent',36,at+.1,.15,.32 if dark else .26,0,chapter)
        elif not combat and local==6:
            add('bass-drum','weight-accent',36,at+.1,.15,.18,0,chapter)
        if not combat and local==3:
            add('original-frame-drum','soft-motion',48,at+2.6,.1,.045,.15)
        if release and local==8 and chapter in (0,2):
            add('original-bronze','air',62,at+.5,.15,.018,.32)
    return notes


def design_report(mode,notes):
    old=json.loads((ROOT/f'source-art/audio/embers-story-v7/music-{mode}-score.json').read_text(encoding='utf-8'))
    bowed=lambda n:n.instrument.startswith(('cello-','violin-'))
    strings=[n for n in notes if bowed(n)]
    old_strings=[n for n in old['notes'] if n['instrument'].startswith(('cello-','violin-'))]
    intervals=sorted((n.beat,min(BARS*4,n.beat+n.held)) for n in strings)
    total=0.;end=0.
    for start,finish in intervals:
        total+=max(0.,finish-max(start,end));end=max(end,finish)
    return dict(mode=mode,oldBowedNoteCount=len(old_strings),newBowedNoteCount=len(strings),
        bowedHeldTimeFraction=round(total/(BARS*4),4),bowedOnsetBars=sorted({int(n.beat//4)+1 for n in strings}),
        noShortBows=not any('-short' in n.instrument for n in notes),noViolinPad=not any(n.instrument.startswith('violin') for n in notes),
        distinctChapterHarmonyCount=len({tuple(HARMONY[i:i+10]) for i in range(0,BARS,10)}),
        fluteRestBars=[bar+1 for bar in range(BARS) if not any(n.instrument.startswith(('original-flute','original-low-flute')) and bar*4<=n.beat<(bar+1)*4 for n in notes)],
        note='Authored note/held-span statistics only, not a perceptual listening judgement.')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg',type=Path,default=music.helpers.DEFAULT_FFMPEG)
    args=parser.parse_args()
    if not args.ffmpeg.is_file():parser.error('Installed FFmpeg is required; no downloads.')
    music.prepare_library();OUT.mkdir(parents=True,exist_ok=True);(OUT/'audition').mkdir(exist_ok=True)
    protected={p.relative_to(ROOT).as_posix():music.digest(p) for p in RUNTIME.iterdir() if p.is_file() and not p.name.startswith(PREFIX+'-')}
    sfx={p.relative_to(ROOT).as_posix():music.digest(p) for p in (RUNTIME.parent/'combat-v12').glob('*/*') if p.is_file()}
    music.OUT=OUT;music.TITLE=TITLE;music.TONALITY='D Dorian, four different calm/shadow/release harmonic routes'
    music.BPM=BPM;music.BEAT=BEAT;music.BARS=BARS;music.SECONDS=SECONDS
    music.TRACKS={mode:f'{PREFIX}-{mode}' for mode in ('explore','combat')}
    music.TARGET_LUFS={'explore':-22.,'combat':-21.5};music.FIXED_MASTER_GAINS={}
    music.score=score;music.instrument=shared.instrument
    tracks=[];audio={};design=[]
    for mode in music.TRACKS:
        notes=score(mode);report=design_report(mode,notes)
        if not report['noShortBows'] or not report['noViolinPad'] or report['newBowedNoteCount']!=8:
            raise ValueError('Arrangement regressed to persistent strings')
        if any(not 0<=n.beat<BARS*4 or n.held<=0 for n in notes):raise ValueError('Invalid score')
        track,signal=music.export(args.ffmpeg,mode);tracks.append(track);audio[mode]=signal;design.append(report)
    old=json.loads((ROOT/'source-art/audio/runtime-integration-v1/music-manifest.json').read_text(encoding='utf-8'))
    aftermath=next(t for t in old['tracks'] if t['mode']=='aftermath');source=ROOT/aftermath['asset']
    if music.digest(source)!=aftermath['sha256']:raise ValueError('Original aftermath changed')
    tracks.append(dict(mode='aftermath',path=aftermath['asset'],resourcePath=aftermath['resourcePath'],sha256=aftermath['sha256'],
        runtimeBytes=source.stat().st_size,bpm=80,authoredSeconds=15.,loop=False,bytePreservedOriginal=True))
    # A continuous two-chapter excerpt, so the listener hears both real contrasts.
    preview=audio['explore'][:round(20*4*BEAT*RATE)].copy()
    preview[-round(.65*RATE):]*=np.linspace(1,0,round(.65*RATE))[:,None]
    music.delivery.STUDY=OUT
    with tempfile.TemporaryDirectory(prefix='sword-fire-breath-') as temp:
        preview_record=music.delivery.emit(args.ffmpeg,OUT/'audition',PREVIEW_NAME,TITLE+' · 舒缓与低沉',preview,Path(temp))
    form=[]
    for chapter,name in enumerate(CHAPTER_NAMES):
        for start,end,mood in ((0,6,'calm'),(6,8,'shadow'),(8,10,'release')):
            form.append(dict(chapter=name,mood=mood,startBar=chapter*10+start+1,endBar=chapter*10+end,
                startSeconds=round((chapter*10+start)*4*BEAT,3),endSeconds=round((chapter*10+end)*4*BEAT,3)))
    if any(music.digest(ROOT/p)!=h for p,h in {**protected,**sfx}.items()):raise ValueError('Protected runtime audio changed')
    music.helpers.write_json(OUT/'arrangement-check.json',dict(status='passed',tracks=design,form=form))
    music.helpers.write_json(OUT/'manifest.json',dict(theme=TITLE,date='2026-11-18',bpm=BPM,bars=BARS,
        userDirection='Redesign repeated bowed-string arrangement; alternate soothing and dark passages, with substantially less repeated low string.',
        production='Four different ten-bar chapters. Six calm bars, two brief shadows, two releases; no bowed ostinato, violin pad, brass, snare or cymbal. Original flute/lute/harp foreground; only eight isolated cello notes per loop.',
        sources=['src/cocos/tools/audio-direction-v2/music_samples.py','source-art/audio/iron-rally-v2/sources/vsco/source-manifest.json'],
        tracks=tracks,preview=preview_record,form=form,arrangement=design,protectedPriorMusic=protected,protectedReleaseSfx=sfx,
        totalRuntimeBytes=sum(t['runtimeBytes'] for t in tracks),
        decodedStereoFloat32MiBEstimate=round(sum(t['authoredSeconds']*RATE*2*4 for t in tracks)/2**20,2),
        listeningAcceptance='Pending user judgement of the redesigned form, contrast and timbre.',deviceAcceptance='TapTap Android listening, memory and actual lifecycle interruptions pending.'))
    print(json.dumps(dict(status='rendered',preview=preview_record['mp3'],seconds=SECONDS,arrangement=design)),flush=True)


if __name__=='__main__':main()

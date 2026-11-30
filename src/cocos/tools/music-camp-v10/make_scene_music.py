"""Original instrumental scene music: a shared theme in four distinct settings."""
from __future__ import annotations
from dataclasses import asdict
from fractions import Fraction
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

ROOT=Path(__file__).resolve().parents[4]
spec=importlib.util.spec_from_file_location('_journey_music',ROOT/'src/cocos/tools/music-iron-rally-v2/make_music.py')
music=importlib.util.module_from_spec(spec);sys.modules[spec.name]=music;spec.loader.exec_module(music)
OUT=ROOT/'source-art/audio/scene-music-v10';SOURCES=OUT/'sources'
RUNTIME=ROOT/'src/cocos/assets/resources/audio/music'
RATE=44100;BPM=80;BEAT=60/BPM;BARS=32;BAR_BEATS=3;SECONDS=BARS*BAR_BEATS*BEAT
TITLE='旅火与远路'
LABELS={'town':'村镇与营地','wild':'野外远行','ruins':'遗迹与地下','combat':'交锋','aftermath':'余光'}
HARMONY=(
 (40,(52,59,66)),(36,(52,55,59)),(43,(55,59,64)),(42,(54,57,62)),
 (45,(57,60,64)),(35,(52,59,67)),(36,(52,55,59)),(35,(54,59,64)),
 (43,(54,59,62)),(42,(54,57,62)),(40,(55,59,62)),(36,(52,55,59)),
 (45,(55,60,64)),(35,(55,59,62)),(38,(54,57,64)),(35,(51,57,63)),
 (36,(52,55,59)),(43,(52,59,64)),(45,(57,60,64)),(38,(54,57,60)),
 (43,(55,59,64)),(42,(54,57,60)),(35,(52,59,67)),(35,(51,57,63)),
 (40,(52,59,66)),(36,(52,55,59)),(43,(55,59,64)),(38,(54,57,64)),
 (45,(57,60,64)),(35,(55,59,62)),(35,(54,59,64)),(40,(52,59,66)),
)
MELODY=(
 ((.25,64,1.05),(1.5,71,1.1)),((.15,69,1.15),(1.5,67,1.05)),
 ((.15,74,1.25),(1.75,71,.9)),((.25,69,1.1),(1.7,66,.95)),
 ((.2,64,1.8),(2.3,67,.7)),((.25,71,1.4),(2.,69,.8)),
 ((.25,67,1.4),(2.,64,.9)),((.1,66,1.45),(1.7,64,.9)),
 ((.25,67,1.1),(1.6,74,1.)),((.1,72,1.3),(1.7,69,.95)),
 ((.2,71,2.4),),((.2,67,1.2),(1.7,64,1.2)),
 ((.25,69,1.05),(1.55,72,1.)),((.15,71,1.2),(1.7,67,.95)),
 ((.2,69,2.5),),((.25,66,1.15),(1.7,63,1.1)),
 ((.2,64,1.2),(1.65,67,1.)),((.15,71,2.5),),
 ((.1,72,1.3),(1.7,69,.95)),((.2,66,1.2),(1.7,64,.9)),
 ((.25,67,1.15),(1.65,71,1.1)),((.2,69,1.35),(1.8,72,.95)),
 ((.2,67,1.3),(1.75,64,1.)),((.2,66,1.25),(1.75,63,1.1)),
 ((.25,64,1.05),(1.5,71,1.2)),((.15,69,1.2),(1.7,67,1.)),
 ((.15,74,1.3),(1.8,76,.9)),((.25,74,1.3),(1.8,69,.95)),
 ((.2,67,1.4),(1.9,64,1.)),((.2,66,1.2),(1.7,67,1.05)),
 ((.15,71,1.3),(1.8,69,1.)),((.2,67,1.1),(1.65,66,1.2)),
)
sampler=music.instrument

def instrument(name,pitch,held):
    if name.startswith('original-'):
        return music.shared.instrument(name.removeprefix('original-').split(':')[0],pitch,held)
    return sampler(name,pitch,held)

def prepare_library():
    music.prepare_library();m=json.loads((SOURCES/'source-manifest.json').read_text(encoding='utf-8'))
    if m['license']!='CC0-1.0' or m.get('vocals') is not False:raise ValueError('Instrumental CC0 source selection required')
    for r in m['files']:
        if music.digest(ROOT/r['path'])!=r['sha256']:raise ValueError('Source hash changed: '+r['path'])
    configs={'folk-harp':(.14,1.25),'oboe':(.095,.5)}
    for kind,paths in m['groups'].items():
        music.CONFIG[kind]=configs[kind];rows=[]
        for path in paths:
            rate,data=wavfile.read(SOURCES/path);audio=data.astype(float)/(2**(np.iinfo(data.dtype).bits-1))
            if audio.ndim==2:
                mono=audio.mean(axis=1)
                if np.sqrt(np.mean(mono**2))<.65*np.sqrt(np.mean(audio**2)):mono=audio[:,int(np.argmax(np.mean(audio**2,axis=0)))]
                audio=mono
            if rate!=RATE:
                ratio=Fraction(RATE,rate);audio=resample_poly(audio,ratio.numerator,ratio.denominator)
            envelope=np.convolve(audio**2,np.ones(128)/128,mode='same');onset=np.flatnonzero(envelope>max(envelope.max()*.0025,1e-10));audio=audio[max(0,int(onset[0])-176):]
            note=re.search(r'_([A-G]#?)(-?\d)_',path);root=(int(note[2])+2)*12+{'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[note[1][0]]+('#' in note[1])
            rows.append((root,audio,path))
        music.SAMPLES[kind]=rows
    return m

def score(mode):
    notes=[]
    def add(kind,stem,pitch,at,held,level,pan=0,variant=0):
        notes.append(music.shared.Note(kind+':'+str(variant%2),stem,pitch,round(at,5),held,round(level,5),pan))
    if mode=='aftermath':
        for bar,(root,chord) in enumerate(((40,(52,59,67)),(36,(52,55,59)),(43,(55,59,64)),(45,(57,60,64)),(35,(54,59,64)),(35,(51,57,63)),(40,(52,59,64)))):
            at=bar*3
            for i,pitch in enumerate(chord):add('folk-harp','after-harmony',pitch+12,at+.12+i*.35,1.7,.11,-.15+i*.15)
            if bar<6:
                add('folk-harp','after-connection',chord[1]+12,at+1.6,1.75,.09,.12)
                add('folk-harp','after-connection',chord[2]+12,at+2.35,1.75,.085,-.08)
            if bar in (0,2,4):add('oboe','after-theme',(67,69,66)[bar//2],at+.3,2.4,.12,.05)
            if bar==6:add('folk-harp','after-tonic',64,at+.1,1.1,.15,.05)
        return notes
    for bar,(root,chord) in enumerate(HARMONY):
        at=bar*3;section=bar//8;combat=mode=='combat';ruins=mode=='ruins'
        pitches=(root+12,chord[0]+12,chord[1]+12,chord[2]+12)
        offsets=(.08,.75,1.55,2.35) if mode=='town' else (.08,.55,1.5,2.2,2.7) if mode in ('wild','combat') else (.12,1.25,2.5)
        for i,offset in enumerate(offsets):
            pitch=pitches[(i+bar//2)%4]
            add('folk-harp','harmonic-current',pitch,at+offset,1.45,.092 if not ruins else .073,(-.3,-.08,.24,.35)[i%4])
        add('folk-harp','connecting-voice',chord[(bar+1)%3]+12,at+2.65,1.7,.059 if not ruins else .052,.22)
        if mode=='town':
            lead='folk-harp' if section in (0,2) or bar in (30,31) else 'oboe';level=.20 if lead=='oboe' else .15
        elif mode=='wild':
            lead='folk-harp' if 8<=bar<12 else 'horn-long' if 12<=bar<16 else 'oboe';level=.18 if lead=='horn-long' else .23 if lead=='oboe' else .15
        elif ruins:
            lead='folk-harp' if 16<=bar<20 else 'oboe' if section in (1,3) else 'horn-long';level=.15 if lead=='oboe' else .12
        else:
            lead='horn-long' if bar in (4,5,12,13,20,21,28,29) else 'oboe';level=.18 if lead=='horn-long' else .235
        for i,(offset,pitch,held) in enumerate(MELODY[bar]):
            if lead=='horn-long':pitch-=12
            add(lead,'theme',pitch,at+offset,held,level*(.91 if i else 1),.03,bar)
        # Independent short answers, never an every-beat bowed ostinato.
        if mode=='town' and bar%8 in (2,6):
            add('oboe','answer',chord[2],at+1.1,1.75,.085,-.05)
        if mode=='wild' and bar%8 in (3,7):
            add('oboe','answer',chord[1]+12,at+1.8,1.5,.09,-.08)
        if ruins and bar in (4,5,12,13,20,21,28,29):
            add('cello-long','shadow-answer',root,at+.5,2.,.13,-.15)
        if mode=='town' and bar in (6,14,22,30):
            add('cello-long','warm-answer',root+12,at+.3,2.1,.08,-.14)
        if mode in ('town','wild'):
            add('original-lute','wood',root+12,at+.35,1.25,.045,-.23)
        if ruins and bar in (0,11,23):add('original-bronze','stone-air',59,at+.2,.3,.022,.34)
        if combat:
            for i,offset in enumerate((.1,.9,1.6,2.35) if bar%4!=3 else (.15,1.6)):
                add('original-frame-drum','motion',48,at+offset,.1,.10 if i%2==0 else .065,.18)
            if bar%2==0:add('bass-drum','weight',36,at+.05,.15,.31 if section in (1,3) else .25,0,bar)
            if bar%4==2:add('war-drum','turn',36,at+2.1,.13,.16,.2,bar)
    return notes

def main():
    ffmpeg=music.helpers.DEFAULT_FFMPEG
    source=prepare_library();OUT.mkdir(parents=True,exist_ok=True);(OUT/'audition').mkdir(exist_ok=True)
    protected={p.relative_to(ROOT).as_posix():music.digest(p) for p in RUNTIME.iterdir() if p.is_file() and not p.name.startswith('journey-')}
    sfx={p.relative_to(ROOT).as_posix():music.digest(p) for p in (RUNTIME.parent/'combat-v12').glob('*/*') if p.is_file()}
    music.OUT=OUT;music.TITLE=TITLE;music.TONALITY='E minor / relative G, with B dominant; original shared theme'
    music.BPM=BPM;music.BEAT=BEAT;music.BARS=BARS;music.SECONDS=SECONDS;music.METER='6/8';music.AFTERMATH_BARS=7;music.AFTERMATH_SECONDS=15.
    music.TRACKS={mode:'journey-'+mode for mode in LABELS};music.MODE_LABELS=LABELS
    music.TARGET_LUFS={'town':-23.,'wild':-22.5,'ruins':-24.,'combat':-21.5,'aftermath':-24.};music.FIXED_MASTER_GAINS={}
    music.score=score;music.instrument=instrument;music.helpers.ROOM_SECONDS=2.4;music.helpers.ROOM_DECAY=2.2
    tracks=[];audio={}
    for mode in LABELS:
        music.helpers.ROOM_WET={'town':.22,'wild':.17,'ruins':.30,'combat':.17,'aftermath':.2}[mode]
        t,x=music.export(ffmpeg,mode);tracks.append(t);audio[mode]=x
    preview=audio['town'][18*RATE:33*RATE].copy();sections=[{'cue':'town','start':0,'end':15}]
    for mode,start,end in (('wild',36,51),('ruins',0,15),('combat',18,33),('aftermath',3,11)):
        part=audio[mode][start*RATE:end*RATE];position=len(preview)/RATE-1;ramp=np.linspace(0,1,RATE)[:,None]
        preview=np.concatenate((preview[:-RATE],preview[-RATE:]*(1-ramp)+part[:RATE]*ramp,part[RATE:]))
        sections.append({'cue':mode,'start':position,'end':len(preview)/RATE})
    preview[-round(.75*RATE):]*=np.linspace(1,0,round(.75*RATE))[:,None]
    music.delivery.STUDY=OUT
    with tempfile.TemporaryDirectory(prefix='sword-fire-scenes-') as temp:audition=music.delivery.emit(ffmpeg,OUT/'audition','journey-scene-showcase',TITLE+' · 场景纯音乐',preview,Path(temp))
    if any(music.digest(ROOT/p)!=h for p,h in {**protected,**sfx}.items()):raise ValueError('Protected audio changed')
    report={'title':TITLE,'date':'2026-11-18','instrumental':True,'voiceRecordingsUsed':False,'theme':'Original shared melody, different scene orchestration; no BG3 recording or melody extraction.',
        'bpm':BPM,'meter':'6/8','beatsPerBar':BAR_BEATS,'loopBars':BARS,'loopSeconds':SECONDS,'tracks':tracks,'preview':audition,'previewSections':sections,
        'sceneRouting':{'town':'town','camp':'town','interior':'town','wild':'wild','ruin':'ruins','underground':'ruins'},'sceneOverrides':{'S07':'ruins','S09':'wild','S10':'wild','S14':'ruins'},'runtime':'Only current scene, combat and aftermath are retained after transitions; old scene clips released after fade.',
        'sources':[source,'source-art/audio/iron-rally-v2/sources/vsco/source-manifest.json'],'protectedPriorMusic':protected,'protectedReleaseSfx':sfx,
        'totalRuntimeBytes':sum(t['runtimeBytes'] for t in tracks),'listeningAcceptance':'Pending current pure-instrumental scene design feedback.','deviceAcceptance':'TapTap speaker listening, actual lifecycle and memory pending.'}
    music.helpers.write_json(OUT/'manifest.json',report)
    print(json.dumps({'status':'rendered','tracks':len(tracks),'preview':audition['mp3'],'seconds':SECONDS}),flush=True)

if __name__=='__main__':main()

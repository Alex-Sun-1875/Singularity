"""Explicit physical-interface HTTPS for small, provenance-checked audio sources."""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.client
import json
from pathlib import Path
import socket
import ssl
import struct
import time
import shutil
import subprocess
import re

ROOT=Path(__file__).resolve().parents[4]
OUT=ROOT/'source-art/audio/scene-music-v10/sources'
INTERFACE=21;ADDRESS='192.168.1.14';GITHUB='140.82.116.6'
GITHUB_AUTH={}

def request(host,path,ip,headers=None,limit=4*1024*1024):
    sock=socket.socket(socket.AF_INET,socket.SOCK_STREAM);sock.settimeout(20)
    sock.setsockopt(socket.IPPROTO_IP,31,struct.pack('!I',INTERFACE));sock.bind((ADDRESS,0));sock.connect((ip,443))
    tls=ssl.create_default_context().wrap_socket(sock,server_hostname=host)
    client=http.client.HTTPSConnection(host);client.sock=tls
    try:
        client.request('GET',path,headers={'User-Agent':'SwordAndFire-audio-authoring',**(GITHUB_AUTH if host=='api.github.com' else {}),**(headers or {})})
        r=client.getresponse()
        if headers and 'Range' in headers:
            start,end=map(int,headers['Range'].removeprefix('bytes=').split('-'));remaining=end-start+1
            parts=[];began=time.monotonic()
            while remaining:
                if time.monotonic()-began>45:raise TimeoutError('Direct byte-range transfer exceeded 45 seconds')
                part=r.read1(min(65536,remaining))
                if not part:break
                parts.append(part);remaining-=len(part)
            raw=b''.join(parts)
        else:
            parts=[];total=0;began=time.monotonic()
            while total<=limit:
                if time.monotonic()-began>60:raise TimeoutError('Direct source transfer exceeded 60 seconds')
                part=r.read1(min(65536,limit+1-total))
                if not part:break
                parts.append(part);total+=len(part)
            raw=b''.join(parts)
        if len(raw)>limit:raise ValueError('Bounded source request exceeded size limit')
        if r.status not in (200,206):raise RuntimeError(f'{host} HTTP {r.status}: {raw[:160]!r}')
        return r.status,dict(r.getheaders()),raw
    finally:client.close()

def github_json(path):return json.loads(request('api.github.com',path,GITHUB)[2])

def github_blob(repo,entry,target):
    target=Path(target)
    if target.exists():raw=target.read_bytes()
    elif GITHUB_AUTH:
        # Authenticated blob responses can ignore Range. Read the complete
        # bounded response with read1(), then verify the upstream object.
        for attempt in range(3):
            try:
                raw=request('api.github.com',f"/repos/{repo}/git/blobs/{entry['sha']}",GITHUB,
                    {'Accept':'application/vnd.github.raw+json'},limit=entry['size'])[2]
                if len(raw)!=entry['size']:raise ValueError('Incomplete official blob transfer')
                break
            except (OSError,http.client.HTTPException,ValueError):
                if attempt==2:raise
    else:
        parts=[]
        # Explicit byte ranges avoid a direct-path connection truncation on
        # larger responses. The complete upstream Git identity is still checked.
        cache=ROOT/'src/cocos/temp/music-scene-download'/entry['sha'];cache.mkdir(parents=True,exist_ok=True)
        for start in range(0,entry['size'],256*1024):
            end=min(entry['size']-1,start+256*1024-1);part=cache/str(start)
            if part.exists() and part.stat().st_size==end-start+1:chunk=part.read_bytes()
            else:
                for attempt in range(3):
                    try:
                        status,headers,chunk=request('api.github.com',f"/repos/{repo}/git/blobs/{entry['sha']}",GITHUB,
                            {'Accept':'application/vnd.github.raw+json','Range':f'bytes={start}-{end}'},limit=end-start+1)
                        if status!=206 or len(chunk)!=end-start+1:raise ValueError('Incomplete official blob byte range')
                        part.write_bytes(chunk);break
                    except (OSError,http.client.HTTPException,ValueError):
                        if attempt==2:raise
            parts.append(chunk)
        raw=b''.join(parts)
    assert hashlib.sha1(f'blob {len(raw)}\0'.encode()+raw).hexdigest()==entry['sha']
    assert len(raw)==entry['size']
    target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(raw)
    return dict(path=target.relative_to(ROOT).as_posix(),gitBlobSha1=entry['sha'],sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw))

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    # Use the existing CLI authentication only for public GitHub source reads.
    # The credential stays in process memory and is never printed or persisted.
    gh=shutil.which('gh')
    if gh:
        auth=subprocess.run([gh,'auth','token','--hostname','github.com'],capture_output=True,text=True)
        token=auth.stdout.strip() if auth.returncode==0 else ''
        if token and re.fullmatch(r'[A-Za-z0-9_]+',token):GITHUB_AUTH={'Authorization':'Bearer '+token}
        del token,auth
    research=OUT
    vcsl_root=json.loads((research/'VCSL-root-tree.json').read_text(encoding='utf-8'))
    license_entry=next(x for x in vcsl_root['tree'] if x['path']=='LICENSE')
    license_record=github_blob('sgossner/VCSL',license_entry,OUT/'VCSL-LICENSE')
    if 'CC0' not in (OUT/'VCSL-LICENSE').read_text(encoding='utf-8'):raise ValueError('Expected CC0 VCSL license')
    folk=json.loads((research/'folk-harp-tree.json').read_text(encoding='utf-8'))
    vsco=json.loads((ROOT/'source-art/audio/iron-rally-v2/sources/vsco/upstream-tree.json').read_text(encoding='utf-8'))
    groups={};tasks=[]
    selections={
      'folk-harp':('sgossner/VCSL',folk['tree'],lambda p:any('_'+n+'_' in p for n in ('E2','B2','D3','F#3','A3','C4','E4')) and '_v2_' in p),
      'oboe':('sgossner/VSCO-2-CE',vsco['tree'],lambda p:p.startswith('Woodwinds/Oboe/Sus/') and any('_'+n+'_' in p for n in ('D3','A#3')) and '_v1_' in p),
    }
    for kind,(repo,tree,choose) in selections.items():
        entries=[x for x in tree if x['type']=='blob' and choose(x['path'])]
        if not entries:raise ValueError('No samples selected: '+kind)
        groups[kind]=[]
        for entry in entries:
            target=OUT/kind/Path(entry['path']).name;groups[kind].append(target.relative_to(OUT).as_posix());tasks.append((repo,entry,target))
    def take(args):
        record=github_blob(*args);print(json.dumps({'downloaded':record['path'],'bytes':record['bytes']}),flush=True);return record
    with ThreadPoolExecutor(max_workers=3) as pool:records=list(pool.map(take,tasks))
    manifest=dict(license='CC0-1.0',groups=groups,files=[license_record]+records,
        sources=[{'repo':'sgossner/VCSL','folkHarpTree':folk['sha']},{'repo':'sgossner/VSCO-2-CE','tree':vsco['sha']}],
        routing=dict(physicalInterface=INTERFACE,sourceAddress=ADDRESS,originIPv4=GITHUB,tlsHost='api.github.com',proxy=False,proxyFallback=False,existingGitHubCliAuthentication=bool(GITHUB_AUTH)),
        vocals=False,selection='Instrumental recorded harp and oboe, plus the existing verified orchestra; no voice recordings.')
    (OUT/'source-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'status':'passed','samples':len(records),'bytes':sum(x['bytes'] for x in records)}),flush=True)

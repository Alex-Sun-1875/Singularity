"""Verify GPU texture payloads of exported Cocos bundles, including mip chains."""
import argparse
from collections import Counter
import json
import struct
import zipfile
from pathlib import Path, PurePosixPath

FORMATS = {'.png', '.jpg', '.jpeg', '.bmp', '.webp', '.tga', '.pvr', '.pkm',
           '.ktx', '.ktx2', '.astc', '.dds', '.hdr', '.exr', '.basis'}


def check_levels(data, block=4):
    if data[:4] == b'CMIP':
        count, = struct.unpack_from('<I', data, 4)
        if not 1 <= count <= 32:
            raise ValueError('invalid mip count')
        sizes = struct.unpack_from(f'<{count}I', data, 8)
        start = 8 + 4 * count
    else:
        sizes, start = [len(data)], 0
    previous = None
    for size in sizes:
        header = data[start:start+16]
        if size < 16 or len(header) != 16 or header[:4] != bytes.fromhex('13aba15c') or header[4:7] != bytes((block, block, 1)):
            raise ValueError(f'expected ASTC {block}x{block}, got block {tuple(header[4:7])}')
        w,h,d = [int.from_bytes(header[i:i+3], 'little') for i in (7,10,13)]
        if previous and (w, h) != tuple(max(1, side // 2) for side in previous):
            raise ValueError(f'invalid mip sequence: {previous} to {(w, h)}')
        previous = (w, h)
        if not w or not h or d != 1 or size != 16 + ((w+block-1)//block)*((h+block-1)//block)*16:
            raise ValueError('invalid ASTC level dimensions or length')
        start += size
    if start != len(data):
        raise ValueError('incomplete or trailing mip data')
    return len(sizes)


def audit(names, read, scenery=()):
    formats = Counter()
    textures = levels = 0
    failures = []
    for name in names:
        p = PurePosixPath(name)
        if 'native' not in p.parts or p.suffix.lower() not in FORMATS:
            continue
        if p.suffix.lower() != '.astc':
            failures.append(name)
            continue
        try:
            # Creator names native images <source UUID>.<optional hash>.astc.
            block = 6 if p.name.split('.')[0] in scenery else 4
            levels += check_levels(read(name), block)
            formats[f'{block}x{block}'] += 1
        except (ValueError, struct.error) as error:
            failures.append(f'{name} ({error})')
        textures += 1
    result = {'format': 'ASTC ' + ', '.join(sorted(formats)), 'byBlock': dict(formats), 'textures':textures, 'levels':levels, 'unexpected':failures}
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export', type=Path)
    parser.add_argument('--report', type=Path)
    parser.add_argument('--platform', choices=('taptap', 'wechat'), default='taptap')
    args = parser.parse_args()
    from texture_policy import scenery_uuids
    scenery = scenery_uuids() if args.platform == 'taptap' else set()
    if args.export.is_dir():
        result = audit((p.relative_to(args.export).as_posix() for p in args.export.rglob('*') if p.is_file()),
                       lambda name: (args.export / name).read_bytes(), scenery)
    else:
        with zipfile.ZipFile(args.export) as archive:
            result = audit(archive.namelist(), archive.read, scenery)
    if args.report:
        args.report.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8')
    if not result['textures'] or result['unexpected']:
        raise SystemExit(f"Native texture audit failed ({len(result['unexpected'])} exceptions): {result['unexpected'][:12]}")
    print(f"Verified {result['textures']} ASTC textures {result['byBlock']}, {result['levels']} levels")

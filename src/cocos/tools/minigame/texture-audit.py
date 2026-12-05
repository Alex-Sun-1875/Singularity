"""Verify GPU texture payloads of exported Cocos bundles, including mip chains."""
import argparse
import json
import struct
import zipfile
from pathlib import Path, PurePosixPath

FORMATS = {'.png', '.jpg', '.jpeg', '.bmp', '.webp', '.tga', '.pvr', '.pkm',
           '.ktx', '.ktx2', '.astc', '.dds', '.hdr', '.exr', '.basis'}


def check_levels(data):
    if data[:4] == b'CMIP':
        count, = struct.unpack_from('<I', data, 4)
        if not 1 <= count <= 32:
            raise ValueError('invalid mip count')
        sizes = struct.unpack_from(f'<{count}I', data, 8)
        start = 8 + 4 * count
    else:
        sizes, start = [len(data)], 0
    for size in sizes:
        header = data[start:start+16]
        if size < 16 or len(header) != 16 or header[:7] != bytes.fromhex('13aba15c040401'):
            raise ValueError('not a 4x4x1 ASTC level')
        w,h,d = [int.from_bytes(header[i:i+3], 'little') for i in (7,10,13)]
        if not w or not h or d != 1 or size != 16 + ((w+3)//4)*((h+3)//4)*16:
            raise ValueError('invalid ASTC level dimensions or length')
        start += size
    if start != len(data):
        raise ValueError('incomplete or trailing mip data')
    return len(sizes)


def audit(names, read):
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
            levels += check_levels(read(name))
        except (ValueError, struct.error) as error:
            failures.append(f'{name} ({error})')
        textures += 1
    result = {'format':'ASTC 4x4', 'textures':textures, 'levels':levels, 'unexpected':failures}
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('export', type=Path)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    if args.export.is_dir():
        result = audit((p.relative_to(args.export).as_posix() for p in args.export.rglob('*') if p.is_file()),
                       lambda name: (args.export / name).read_bytes())
    else:
        with zipfile.ZipFile(args.export) as archive:
            result = audit(archive.namelist(), archive.read)
    if args.report:
        args.report.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8')
    if not result['textures'] or result['unexpected']:
        raise SystemExit(f"Native texture audit failed ({len(result['unexpected'])} exceptions): {result['unexpected'][:12]}")
    print(f"Verified {result['textures']} ASTC 4x4 textures, {result['levels']} levels")

"""The same paths drive Creator's TapTap presets and the independent export audit."""
import json
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
POLICY = PROJECT / 'release/shared/texture-compression.json'


def scenery_images(policy, assets=PROJECT / 'assets'):
    paths = set()
    for pattern in policy['taptapScenery']['sources']:
        matches = [p for p in assets.glob(pattern) if p.is_file()]
        if not matches:
            raise ValueError('Missing TapTap scenery source: ' + pattern)
        paths.update(matches)
    return paths


def scenery_uuids():
    policy = json.loads(POLICY.read_bytes())
    return {json.loads(p.with_name(p.name + '.meta').read_bytes())['uuid']
            for p in scenery_images(policy)}

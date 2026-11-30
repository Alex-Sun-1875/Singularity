from functools import cache
import json
from pathlib import Path
import re


PROJECT = Path(__file__).resolve().parents[2] / 'src/cocos'
RESOURCES = PROJECT / 'assets/resources'


@cache
def boss_actor_paths():
    registry = PROJECT / 'assets/scripts/chapters/data/BossAssets.ts'
    source = registry.read_text(encoding='utf-8')
    return json.loads(re.search(r'BOSS_FLAT_ASSETS:[^=]+=(\{.*?\});', source, re.S)[1])


def actor_runtime_path(concept):
    return RESOURCES / boss_actor_paths().get(concept, 'flat2d/characters/'+concept)

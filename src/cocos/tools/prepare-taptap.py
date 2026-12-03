from pathlib import Path
import runpy
import sys

tools = Path(__file__).resolve().parent
sys.path.insert(0, str(tools))
from minigame.resources import pack_exclusions, prepare_resource_routes, selective_packs

if __name__ == '__main__':
    runpy.run_path(str(tools / 'taptap/prepare.py'), run_name='__main__')

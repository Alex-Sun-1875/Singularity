from pathlib import Path
import sys

DIRECTORY = Path(__file__).resolve().parent
sys.path.insert(0, str(DIRECTORY.parent))
from minigame.resources import build_arguments, parser_for_build, prepare


def configure(config):
    # The official converter runs only after the native Creator export.
    config['packages']['taptap-minigame-tools'] = {'enableTapConvert': False}


if __name__ == '__main__':
    args = build_arguments(parser_for_build('taptap-audit'))
    identity = 'provided-app-id' if args.mode in ('dev', 'test', 'release') else 'unbound'
    prepare(args.platform, args.output_name, args.mode, args.profile, DIRECTORY, configure, identity)

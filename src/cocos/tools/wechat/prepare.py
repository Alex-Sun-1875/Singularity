from pathlib import Path
import sys

DIRECTORY = Path(__file__).resolve().parent
sys.path.insert(0, str(DIRECTORY.parent))
from minigame.resources import build_arguments, parser_for_build, prepare


if __name__ == '__main__':
    parser = parser_for_build('wechatgame')
    parser.add_argument('--wechat-server', required=True)
    parser.add_argument('--wechat-app-id')
    args = build_arguments(parser)

    def configure(config):
        # Creator's WeChat loader reads hashed bundle scripts from the code package.
        config.update(server=args.wechat_server, mainBundleCompressionType='subpackage',
                      moveRemoteBundleScript=True)
        config['packages']['wechatgame']['appid'] = args.wechat_app_id or 'touristappid'
        for bundle in config['bundleConfigs']:
            if bundle.get('output'):
                bundle.update(isRemote=True, compressionType='merge_dep')

    identity = 'provided-app-id' if args.wechat_app_id else 'unbound'
    prepare(args.platform, args.output_name, args.mode, args.profile, DIRECTORY, configure, identity)

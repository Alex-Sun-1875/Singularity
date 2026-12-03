"""Seal Creator's native WeChat export as a DevTools project and a separate CDN payload."""
import argparse
import hashlib
import json
import shutil
import subprocess
import zipfile
from pathlib import Path


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def files(directory):
    return sorted(path for path in directory.rglob('*') if path.is_file())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def export(args):
    server = json.loads(subprocess.check_output(
        ['node', str(Path(__file__).with_name('resource-server.cjs')), args.profile,
         args.resource_url, args.app_id or ''], encoding='utf-8'))
    build = args.build.resolve(strict=True)
    delivery = args.delivery.resolve(strict=True)
    remote = build / 'remote'
    require(remote.is_dir(), 'Creator did not build remote bundles')
    settings_file, = (build / 'src').glob('settings*.json')
    settings = read(settings_file)
    assets = settings['assets']
    require(settings['launch']['launchScene'] == 'db://assets/FirstChapter.scene', 'Unexpected launch scene')
    require(assets['server'].rstrip('/') == server['url'].rstrip('/'), 'Resource URL differs from the build configuration')
    remote_names = set(assets['remoteBundles'])
    require(remote_names and remote_names == {p.name for p in remote.iterdir() if p.is_dir()},
            'Creator remote bundle directories differ from generated settings')
    resource_plan = read(Path(__file__).resolve().parents[2] / 'temp/wechat-resource-plan.json')
    routed = {bundle['name'] for bundle in resource_plan['bundles'] if bundle.get('output')}
    require(routed <= set(assets['projectBundles']), f'Export omitted routed bundles: {routed - set(assets["projectBundles"])}')
    for name in remote_names:
        version = assets['bundleVers'][name]
        require((remote / name / f'config.{version}.json').is_file(), f'Missing remote config for {name}')
        script = build / 'src/bundle-scripts' / name / f'index.{version}.js'
        require(script.is_file(), f'Missing packaged script for remote bundle {name}')
    remote_files = files(remote)
    code_extensions = {'.js', '.cjs', '.mjs', '.ts', '.wasm', '.wxapkg', '.br', '.gz', '.zip'}
    for asset in remote_files:
        require(asset.suffix.lower() not in code_extensions, f'Unexpected remote executable or archive: {asset}')

    game = read(build / 'game.json')
    require(game.get('deviceOrientation') == 'landscape', 'Missing landscape orientation')
    subpackages = {}
    for pack in game.get('subpackages', game.get('subPackages', [])):
        pack_root = (build / pack['root']).resolve()
        require(build in pack_root.parents and (pack_root / 'game.js').is_file(), f'Invalid subpackage {pack}')
        require(not any(pack_root == p or p in pack_root.parents or pack_root in p.parents for p in subpackages),
                f'Overlapping subpackage root {pack_root}')
        subpackages[pack_root] = pack
    require('main' in assets['subpackages'], 'Creator must place gameplay scripts in its main asset subpackage')
    require(bool(assets['subpackages']) and set(assets['subpackages']) <= {p['name'] for p in subpackages.values()},
            'Creator settings refer to a missing code subpackage')
    require('__ccWasmAssetSubpkg__' in {p['name'] for p in subpackages.values()}, 'Missing WASM subpackage')

    config = read(build / 'project.config.json')
    require(config['compileType'] == 'game', 'Expected a WeChat game project')
    app_id = args.app_id or 'touristappid'
    require(config.get('appid') == app_id, 'Creator export has unexpected WeChat AppID')
    config.setdefault('setting', {})['urlCheck'] = server['urlCheck']
    write(build / 'project.config.json', config)
    entry = build / 'game.js'
    boot = entry.read_text(encoding='utf-8')
    require('singularity-window-cache' not in boot and '__SINGULARITY_GUEST_TEST__' not in boot,
            'WeChat project contains a TapTap converted entry')
    marker = "globalThis.__SINGULARITY_MINIGAME_TARGET__ = 'wechat';\n"
    if not boot.startswith(marker):
        require('__SINGULARITY_MINIGAME_TARGET__' not in boot, 'Unexpected runtime target in entry')
        entry.write_text(marker + boot, encoding='utf-8')

    project = delivery / 'wechatgame'
    cdn = delivery / 'cdn' / 'remote'
    require(not project.exists() and not cdn.exists(), 'Delivery directory already contains a project or CDN')
    # The import directory contains only the files actually sent to WeChat.
    primary = 0
    sizes = {p['name']: 0 for p in subpackages.values()}
    for source in files(build):
        if source.relative_to(build).parts[0] == '.runtime-bridge':
            # Editor build diagnostics, never loaded by the native game.
            continue
        if remote in source.parents:
            destination = cdn / source.relative_to(remote)
        else:
            destination = project / source.relative_to(build)
            package = next((p for root, p in subpackages.items() if root in source.parents), None)
            if package:
                sizes[package['name']] += source.stat().st_size
            else:
                primary += source.stat().st_size
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
    local_bytes = primary + sum(sizes.values())
    remote_bytes = sum(p.stat().st_size for p in remote_files)
    mib = 1024 * 1024
    require(primary <= 4 * mib, f'Main package exceeds the local raw 4 MiB check: {primary} bytes')
    require(local_bytes <= 30 * mib, f'All local packages exceed the raw 30 MiB check: {local_bytes} bytes')
    for pack in subpackages.values():
        if pack.get('independent'):
            require(sizes[pack['name']] <= 4 * mib, f'Independent package {pack["name"]} exceeds 4 MiB')
    archive = delivery / f'{args.project_name}_{args.version}.zip'
    with zipfile.ZipFile(archive, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zipped:
        for content in (project, cdn):
            for file in files(content):
                zipped.write(file, file.relative_to(delivery))
        if args.profile == 'release':
            for name in ('RELEASE_NOTES.md', 'source-manifest.json', 'release-changes.json'):
                zipped.write(delivery / name, name)
    with zipfile.ZipFile(archive) as zipped:
        require(zipped.testzip() is None, 'Delivery archive failed its CRC check')
    checksum = hashlib.sha256()
    with archive.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(block)
    report = dict(platform='wechat', version=args.version, profile=args.profile, appId=args.app_id,
                  importDirectory='wechatgame', resourceDirectory='cdn/remote', resourceServer=server['url'],
                  resourceServerMode=server['mode'], devtoolsUrlCheck=server['urlCheck'],
                  localDevelopmentServer=server['mode'] != 'public-https', packageFilename=archive.name, packageSha256=checksum.hexdigest(),
                  deliveryZipBytes=archive.stat().st_size, mainRawBytes=primary, allCodePackagesRawBytes=local_bytes,
                  subpackageRawBytes=sizes, remoteBytes=remote_bytes, remoteBundles=len(remote_names),
                  remoteFiles=len(remote_files), exportedPreloadBundles=assets['preloadBundles'],
                  playableColdDownloadBytes=None, uploaded=False, platformVerified=False, deviceVerified=False,
                  sizeRuleSource='https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html')
    write(delivery / 'report.json', report)
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('build', type=Path)
    parser.add_argument('--delivery', type=Path, required=True)
    parser.add_argument('--version', required=True)
    parser.add_argument('--project-name', required=True)
    parser.add_argument('--profile', required=True, choices=('test', 'release'))
    parser.add_argument('--resource-url', required=True)
    parser.add_argument('--app-id')
    export(parser.parse_args())

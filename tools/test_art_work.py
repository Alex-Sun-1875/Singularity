"""Run with python -B tools/test_art_work.py. No live build or game assets needed."""
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
import art_work


class ExternalArtWork(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=art_work.directory('path-tests'))
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name) / 'project with spaces'
        self.work = self.repo.parent / 'Singularity-asset-archive/work'
        for name in ('art_work.py', 'art-work.cjs', 'art-work.ps1'):
            self.copy(Path('tools') / name)

    def copy(self, relative):
        dest = self.repo / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(art_work.REPO / relative, dest)
        return dest

    def fixture_helper(self):
        spec = importlib.util.spec_from_file_location('fixture_art_work', self.repo / 'tools/art_work.py')
        fixture = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(fixture)
        return fixture

    def test_staging(self):
        fixture = self.fixture_helper()
        script = self.repo / 'source-art/example/install.py'
        target = self.repo / 'output.json'
        with fixture.staging(script) as temporary:
            self.assertTrue(temporary.is_relative_to(self.work / 'source-art/example'))
            staged = temporary / target.name
            staged.write_bytes(b'{}')
            self.assertFalse(target.exists())
            staged.replace(target)
        self.assertFalse(temporary.exists())
        self.assertEqual(target.read_bytes(), b'{}')

    def test_shared_paths(self):
        # Start outside the fixture. Paths must depend only on the script location.
        script_dir = self.repo / 'source-art/skills/example'
        script_dir.mkdir(parents=True)
        node = """
            const assert = require('node:assert/strict');
            const [tools, source, work] = process.argv.slice(1);
            const art = require(tools + '/art-work.cjs');
            assert.equal(art.output(source), require('node:path').join(work, 'source-art/skills/example'));
            assert.throws(() => art.directory(source));
            assert.throws(() => art.directory('../work-other'));
        """
        subprocess.run(['node', '-e', node, self.repo / 'tools', script_dir, self.work], check=True)
        with self.assertRaises(ValueError):
            art_work.path(art_work.REPO / 'review')
        with self.assertRaises(ValueError):
            art_work.path('../work-other')
        if sys.platform == 'win32':
            check = self.repo.parent / 'check.ps1'
            check.write_text("""
                param($Repo, $Work)
                $ErrorActionPreference = 'Stop'
                . (Join-Path $Repo 'tools/art-work.ps1')
                if ((Get-ArtWorkPath 'example') -ne (Join-Path $Work 'example')) { throw 'Wrong output' }
                try { Get-ArtWorkPath $Repo } catch { exit 0 }
                throw 'In-project output accepted'
            """, encoding='utf8')
            shell = shutil.which('pwsh') or 'powershell.exe'
            subprocess.run([shell, '-NoProfile', '-File', check, self.repo, self.work], check=True)

    def test_inspection_follows_fbx(self):
        fixture = self.fixture_helper()
        candidate = self.work / 'native-production/actors/example'
        installed = self.repo / 'src/cocos/assets/resources/actors/example'
        for folder in (candidate, installed):
            folder.mkdir(parents=True)
            (folder / 'example.fbx').write_bytes(b'example')
        report = fixture.actor_inspection(candidate, write=True)
        report.write_text('{}', encoding='utf8')
        self.assertTrue(report.is_relative_to(self.work))
        self.assertEqual(fixture.actor_inspection(installed), report)
        (installed / 'example.fbx').write_bytes(b'changed')
        self.assertNotEqual(fixture.actor_inspection(installed), report)
        self.assertFalse((installed / 'inspection.json').exists())

    def test_no_legacy_cache_paths(self):
        legacy = re.compile(r"""src[/\\]+\.tmp\b|['"]src['"]\s*[/,]\s*['"]\.tmp['"]""", re.I)
        scripts = [art_work.REPO / 'src/Test-Local.ps1']
        scripts.extend((art_work.REPO / 'src/cocos/tools').glob('install-*.ps1'))
        for name in ('source-art', 'tools/model-pipeline', 'tools/design', 'tools/story',
                     'src/prototype-2d/tools', 'promotion/tools'):
            scripts.extend(p for p in (art_work.REPO / name).rglob('*')
                           if p.suffix in ('.py', '.ps1', '.cjs', '.mjs') and 'node_modules' not in p.parts)
        self.assertEqual([], [str(p.relative_to(art_work.REPO)) for p in scripts
                              if legacy.search(p.read_text('utf-8-sig'))])

    def test_freeze_scripts(self):
        build = self.repo / 'src/cocos/build/concept-2d'
        main = build / 'assets/main/index.sample.js'
        main.parent.mkdir(parents=True)
        main.write_bytes(b'// test build')
        (build / 'index.html').write_bytes(b'<title>test</title>')
        scripts = [self.copy(p.relative_to(art_work.REPO))
                   for p in (art_work.REPO / 'source-art').glob('*/*/freeze-build.py')]
        self.assertTrue(scripts)
        before = {p: p.read_bytes() for p in self.repo.rglob('*') if p.is_file()}
        for script in scripts:
            with self.subTest(script=script.parent.name):
                cmd = [sys.executable, '-B', script]
                if '--destination' in script.read_text('utf8'):
                    rejected = subprocess.run(cmd + ['--destination', 'review'], capture_output=True)
                    self.assertNotEqual(rejected.returncode, 0)
                    self.assertIn(b'Art output must stay under', rejected.stderr)
                subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
                index = self.work / script.parent.relative_to(self.repo) / 'snapshot.json'
                proof = json.loads(index.read_text('utf8'))
                for key in ('servedSnapshot', 'copyManifest'):
                    path = Path(proof[key]).resolve(strict=True)
                    self.assertTrue(path.is_relative_to(self.work))
                self.assertEqual(proof['compiledSha256'], hashlib.sha256(main.read_bytes()).hexdigest())
                self.assertEqual((Path(proof['servedSnapshot']) / main.relative_to(build)).read_bytes(),
                                 main.read_bytes())
        self.assertEqual(before, {p: p.read_bytes() for p in self.repo.rglob('*') if p.is_file()})


if __name__ == '__main__':
    unittest.main()

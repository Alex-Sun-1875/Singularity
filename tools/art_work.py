"""External working files for the art tools. Keep source and game paths separate."""
import hashlib
import os
import tempfile
from contextlib import contextmanager
from pathlib import Path


REPO = Path(__file__).resolve().parents[1]
WORK = REPO.parent / 'Singularity-asset-archive' / 'work'


def path(*parts):
    """Resolve a cache path, including existing symlinks and Windows junctions."""
    result = WORK.joinpath(*parts).resolve()
    if WORK.resolve() != WORK or not result.is_relative_to(WORK):
        raise ValueError(f'Art output must stay under {WORK}: {result}')
    return result


def directory(*parts):
    result = path(*parts)
    result.mkdir(parents=True, exist_ok=True)
    return result


def output(script):
    """Mirror the script directory so same-named tasks cannot overwrite each other."""
    return mirror(Path(script).resolve().parent)


@contextmanager
def staging(script):
    """Keep short-lived install files on the sibling volume for atomic replacement."""
    with tempfile.TemporaryDirectory(prefix='stage-', dir=output(script)) as folder:
        yield Path(folder)


def mirror(source_dir):
    """Tools producing multiple asset sets key each output by its source directory."""
    return directory(Path(source_dir).resolve().relative_to(REPO))


def relative(file, base=REPO):
    """For report fields only. Paths can refer to either sources or external work."""
    return Path(os.path.relpath(file, base))


def actor_inspection(folder, *, write=False):
    """Use the same report for a candidate and its byte-identical installed FBX."""
    actor = folder.name
    digest = hashlib.sha256((folder / f'{actor}.fbx').read_bytes()).hexdigest()
    report = path('characters', 'inspections', actor, digest, 'inspection.json')
    if write:
        report.parent.mkdir(parents=True, exist_ok=True)
    elif not report.is_file() and (folder / 'inspection.json').is_file():
        # Read older records without creating new reports in runtime resources.
        return folder / 'inspection.json'
    return report

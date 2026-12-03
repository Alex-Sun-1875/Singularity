"""Find historical authoring inputs moved out of the Cocos asset tree."""
import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
ARCHIVE = Path(os.environ.get('SINGULARITY_ASSET_ARCHIVE', REPO.with_name(REPO.name + '-asset-archive'))).resolve()


def resolve_source(path: Path) -> Path:
    path = path.resolve()
    if path.exists():
        return path
    if path.is_relative_to(REPO):
        archived = ARCHIVE / path.relative_to(REPO)
        if archived.exists():
            return archived
        raise FileNotFoundError(f'Asset source missing at {path} and {archived}')
    raise FileNotFoundError(path)


def source_label(path: Path) -> str:
    path = path.resolve()
    if path.is_relative_to(ARCHIVE):
        return path.relative_to(ARCHIVE).as_posix()
    return path.relative_to(REPO).as_posix()

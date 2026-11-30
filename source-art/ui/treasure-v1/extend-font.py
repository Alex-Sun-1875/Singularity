"""Add treasure text to the existing bundled OFL serif, using its installed source."""
from pathlib import Path
import hashlib
import json
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path('C:/Windows/Fonts/NotoSerifSC-VF.ttf')
TARGET = ROOT / 'src/cocos/assets/resources/ui/quiet-bronze/rpg-serif-v2.ttf'
existing = TTFont(TARGET)
characters = set(existing.getBestCmap())
for script in (ROOT / 'src/cocos/assets/scripts/features/treasure').rglob('*.ts'):
    characters.update(ord(c) for c in script.read_text(encoding='utf-8') if c.isprintable())
font = TTFont(SOURCE)
assert any('Open Font License' in n.toUnicode() for n in font['name'].names if n.nameID == 13)
available = set(font.getBestCmap())
added = sorted((characters & available) - set(existing.getBestCmap()))
if added:
    options = subset.Options()
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.recommended_glyphs = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=characters & available)
    subsetter.subset(font)
    font = instantiateVariableFont(font, {'wght': 500}, inplace=True)
    # Retain the approved bundled font's family, identity and license entries.
    for entry in font['name'].names:
        original = next((n for n in existing['name'].names if n.nameID == entry.nameID
                         and n.platformID == entry.platformID and n.platEncID == entry.platEncID
                         and n.langID == entry.langID), None)
        if original:
            entry.string = original.string
    font.recalcTimestamp = False
    font.save(TARGET)
report = {'date': '2026-11-18', 'source': str(SOURCE),
          'sourceSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
          'license': 'SIL Open Font License 1.1', 'networkUsed': False,
          'addedCodepoints': added, 'target': TARGET.relative_to(ROOT).as_posix(),
          'sha256': hashlib.sha256(TARGET.read_bytes()).hexdigest(), 'bytes': TARGET.stat().st_size}
(Path(__file__).parent / 'font-provenance.json').write_text(
    json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps(report))

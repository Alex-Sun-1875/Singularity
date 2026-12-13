"""Bake the existing HUD marker and hit shapes and pack their static UI art."""
import json
import math
import re
import runpy
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

PROJECT = Path(__file__).resolve().parents[1]
UI = PROJECT / 'assets/resources/ui'
SKIN = UI / 'quiet-bronze'
WIND_HUD = PROJECT.parents[1] / 'source-art/ui/wind-hud-v1'
META = runpy.run_path(str(Path(__file__).with_name('build-hud-render-assets.py')))['meta']
SAMPLE = 8
PALETTE = (PROJECT / 'assets/scripts/shared/ui/FeedbackPalette.ts').read_text()
BASE = dict(re.findall(r"(\w+):'(#[0-9A-Fa-f]{6})'", PALETTE.splitlines()[1]))
ROLES = {key: BASE.get(value[2:], value.strip("'")) for key, value in
         re.findall(r"'([\w.]+)':(P\.\w+|'#[0-9A-Fa-f]{6}')", PALETTE)}
DARK, GOLD, RUNE = (9, 7, 5), (218, 174, 101), (16, 11, 26)
OUTLINE = ROLES['text.outline']
RESAMPLE = Image.Resampling.LANCZOS


class Glyph:
    def __init__(self, extent):
        self.extent = extent
        self.image = Image.new('RGBA', (extent * SAMPLE, extent * SAMPLE))
        self.draw = ImageDraw.Draw(self.image)

    def point(self, x, y):
        return (round((self.extent / 2 + x) * SAMPLE),
                round((self.extent / 2 - y) * SAMPLE))

    def line(self, vertices, color, width, closed=False):
        points = [self.point(*vertex) for vertex in vertices]
        if closed:
            points.append(points[0])
        self.draw.line(points, fill=color, width=round(width * SAMPLE), joint='curve')

    def polygon(self, vertices, fill, stroke=None, width=1):
        self.draw.polygon([self.point(*p) for p in vertices], fill=fill)
        if stroke:
            self.line(vertices, stroke, width, closed=True)

    def circle(self, radius, fill=None, stroke=None, width=1, x=0, y=0):
        if fill:
            self.draw.ellipse((*self.point(x-radius, y+radius), *self.point(x+radius, y-radius)), fill=fill)
        if stroke:
            vertices = [(x + radius * math.cos(a * math.tau / 64),
                         y + radius * math.sin(a * math.tau / 64)) for a in range(64)]
            self.line(vertices, stroke, width, closed=True)

    def arc(self, radius, start, end, color, width):
        angles = [start + (end - start) * i / 48 for i in range(49)]
        self.line([(radius*math.cos(a), radius*math.sin(a)) for a in angles], color, width)

    def tile(self):
        return self.image.resize((self.extent * 2, self.extent * 2), RESAMPLE)


def map_glyphs():
    glyphs = {}

    def add(name, extent):
        glyphs[name] = Glyph(extent)
        return glyphs[name]

    for name, fill, radius in [('site', GOLD, 2.7), ('npc', ROLES['state.success'], 2.7),
                               ('quest', GOLD, 4), ('enemy', ROLES['state.failure'], 4.5),
                               ('large-enemy', ROLES['state.failure'], 6)]:
        glyph = add(name, 22)
        if name in ('site', 'npc'):
            glyph.circle(radius, fill, DARK)
        else:
            glyph.polygon([(0, radius), (radius, 0), (0, -radius), (-radius, 0)],
                          fill, DARK, 1 if name == 'quest' else 1.8)
        if name == 'large-enemy':
            glyph.circle(8.5, stroke=fill, width=1.5)
    for name in ('boss', 'elite'):
        glyph = add(name, 32)
        color = ROLES[f'identity.{name}']
        glyph.circle(14, (21, 15, 16, 235))
        glyph.circle(13, stroke=color, width=2)
        glyph.polygon([(-10, 5), (-5, 0), (0, 9), (5, 0), (10, 5), (7, -6), (-7, -6)], color, OUTLINE, 1.8)
        glyph.circle(2, ROLES['identity.enemy'], y=-2)
    for name, radius in [('exit', 5.2), ('exit-near', 6.5)]:
        for locked in (False, True):
            glyph = add(name + ('-locked' if locked else ''), 20)
            color = (196, 165, 237, 160) if locked else ROLES['quality.epic']
            route = (131, 205, 230, 145) if locked else ROLES['map.exit']
            glyph.circle(radius, stroke=RUNE, width=4)
            glyph.circle(radius, stroke=color, width=1.6)
            glyph.polygon([(0, radius*.54), (radius*.46, 0), (0, -radius*.54), (-radius*.46, 0)], RUNE, route, 1.5)
            for i in range(4):
                a=i*math.pi/2
                glyph.line([(math.cos(a)*r, math.sin(a)*r) for r in (radius-1.1, radius+1.6)], color, 1.6)
    flag = Image.open(WIND_HUD / 'objective.png').convert('RGBA')
    for name, color in [('objective', ROLES['map.task']), ('objective-blocked', ROLES['state.blocked'])]:
        glyph = add(name, 32)
        glyph.image = flag
        if name == 'objective-blocked':
            glyph.image = ImageOps.colorize(ImageOps.grayscale(flag), DARK, color)
            glyph.image.putalpha(flag.getchannel('A'))
        glyph = add(name + '-corners', 40)
        for x in (-1, 1):
            for y in (-1, 1):
                glyph.line([(x*12, y*18), (x*18, y*18), (x*18, y*12)], color, 2.5)
    add('heading', 28).image = Image.open(WIND_HUD / 'heading.png').convert('RGBA')
    # White interior takes the objective, elite or boss colour at draw time.
    add('arrow', 12).polygon([(5, 0), (-4, 4.4), (-2.6, 0), (-4, -4.4)], 'white', DARK, 1.15)
    add('exit-arrow', 14).polygon([(4, 0), (-2, 3), (-2, -3)], 'white')
    add('exit-arrow-outline', 14).line([(4, 0), (-2, 3), (-2, -3)], 'white', 1.5, closed=True)
    return {name: (glyph.tile(), glyph.extent) for name, glyph in glyphs.items()}


def impact_glyphs():
    glyphs = {}
    reference = 12
    for name, count, width in [('impact-sparks', 5, 1.8), ('impact-armor', 5, 1.4),
                               ('impact-critical', 8, 1.8), ('impact-burn', 3, 1.8)]:
        g = Glyph(28)
        for i in range(count):
            angle=i*math.tau/count
            length=reference*(.65 if i%2 else 1)
            g.line([(math.cos(angle)*length*r, math.sin(angle)*length*r) for r in (.4, 1)], 'white', width)
        glyphs[name] = g
    for name in ('impact-brackets', 'impact-broken'):
        g = Glyph(28)
        for side in (-1, 1):
            angle=math.pi*(.72 if side<0 else -.28)
            g.arc(reference, angle, angle+math.pi*.55, 'white', 1.6)
            if name=='impact-broken':
                g.line([(side*reference*.65, reference*.6), (side*reference*.92, reference*.86)], 'white', 1.6)
        glyphs[name] = g
    glyphs['impact-core'] = Glyph(12)
    glyphs['impact-core'].circle(reference*.32, 'white')
    glyphs['impact-arc'] = Glyph(20)
    glyphs['impact-arc'].arc(reference*.65, 0, math.pi*1.35, 'white', .8)
    return {name: (glyph.tile(), glyph.extent) for name, glyph in glyphs.items()}


def tool_glyphs():
    face = Image.open(UI/'boss-awareness/tool-face.png').convert('RGBA').resize((128, 128), RESAMPLE)
    face.alpha_composite(Image.open(SKIN/'unified-gold-ring-v16.png').convert('RGBA').resize((128, 128), RESAMPLE))
    glyphs = {'tool-face': (face, 64)}
    for name in ('inventory', 'checks', 'supplies-bottle', 'boss-entry'):
        source = UI/('boss-awareness' if name=='boss-entry' else 'icons')/(name+'.png')
        glyphs['tool-'+name] = (Image.open(source).convert('RGBA').resize((72, 72), RESAMPLE), 36)
    gear=Glyph(64)
    radius=64*.26
    points=[(math.cos(i*math.pi/16)*radius*(1 if i%4<2 else .76),
             math.sin(i*math.pi/16)*radius*(1 if i%4<2 else .76)) for i in range(32)]
    gear.line(points, 'white', 3.2, closed=True)
    gear.circle(radius*.36, stroke='white', width=3.2)
    glyphs['tool-settings'] = (gear.tile(), 64)
    for key, diameter in [('tool-reserved', 18), ('tool-reserved-desktop', 20)]:
        rim = Glyph(72)
        rim.circle(32, DARK)
        rim.circle(32, stroke=(165, 131, 77), width=1.25 * 64 / diameter)
        rim.circle(64 * .32, stroke=(87, 69, 41), width=.65 * 64 / diameter)
        glyphs[key] = (rim.tile().resize((80, 80), RESAMPLE), 40)
    return glyphs


def main():
    tiles = map_glyphs() | impact_glyphs() | tool_glyphs()
    tiles['solid'] = (Image.new('RGBA', (12, 12), 'white'), 6)
    atlas = Image.new('RGBA', (512, 512))
    x=y=row=0
    entries={}
    for name, (image, extent) in sorted(tiles.items(), key=lambda item: (item[0].startswith('tool-reserved'), -item[1][0].height)):
        if x+image.width+8>atlas.width:
            x=0
            y+=row
            row=0
        assert y+image.height+8<=atlas.height
        atlas.paste(image, (x+4,y+4))
        entries['ui/quiet-bronze/hud-feedback/'+name] = [x+4,y+4,image.width,image.height]
        assert extent*2==image.width==image.height
        x+=image.width+8
        row=max(row,image.height+8)
    output=SKIN/'hud-feedback-atlas-v1.png'
    atlas.crop((0,0,512,y+row)).save(output,optimize=True)
    META(output)
    metadata = Path(str(output)+'.meta')
    import_data = json.loads(metadata.read_text())
    panel_meta = json.loads((SKIN/'hud-panel-atlas-v1.png.meta').read_text())
    import_data['userData']['compressSettings'] = panel_meta['userData']['compressSettings']
    metadata.write_text(json.dumps(import_data,indent=2)+'\n')
    index=PROJECT/'assets/scripts/shared/ui/HudFeedbackAtlas.ts'
    index.write_text('// Generated by tools/build-hud-feedback-atlas.py from existing HUD geometry and art.\n'
        "export const HUD_FEEDBACK_ATLAS_PATH='ui/quiet-bronze/hud-feedback-atlas-v1';\n"
        'export const HUD_FEEDBACK_ATLAS_REGIONS:Readonly<Record<string,readonly [number,number,number,number]>>={\n'+
        ''.join(f' {json.dumps(name)}:{json.dumps(rect)},\n' for name,rect in entries.items())+'};\n')
    META(index)


if __name__=='__main__':
    main()

"""Build the Bridge Warden's foot-registered 2D transition atlas."""
from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_fill_holes, distance_transform_edt, gaussian_filter, label, map_coordinates
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools'))
import art_work


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'source-art/encounters/cloud-world-v2/actor-production-v1/BOSS_R2/processed/runtime-1024'
ART = ROOT / 'source-art/chapters/chapter-02/bosses/bridge-warden/transitions'
RUNTIME = ROOT / 'src/cocos/assets/resources/chapters/chapter-02/bosses/bridge-warden/appearance'
FOOT = (128, 236)
SIZE = 256
PACKED_SIZE = 184
FACTOR = PACKED_SIZE / SIZE
ATLAS = 'transitions-v18'
COLUMNS = 17
DIRECTIONS = ('down', 'downleft', 'left', 'upleft', 'up', 'upright', 'right', 'downright')
CARDINAL = {'left': 1, 'up': 2, 'right': 3}
TURN_CELLS = {'down': (0, 0), 'downright': (2, 0), 'upleft': (0, 1), 'upright': (1, 1)}
HAMMER_HEADS = {
    'down': (59, 157), 'downleft': (73, 154), 'left': (65, 165), 'upleft': (203, 164),
    'up': (199, 163), 'upright': (188, 152), 'right': (173, 164), 'downright': (68, 160),
}
# The cuff landmarks and outlines come from the resting paintings. The grip
# contains the closed fist and its hammer, including the handle inside the palm.
WRISTS = {
    'down': (76,134), 'downleft': (91,134), 'up': (183,140),
    'upright': (172,134), 'right': (138,139), 'downright': (76,133),
}
GRIPS = {
    'down': [(68,132),(81,130),(85,144),(76,150),(79,174),(71,182),(47,181),(42,154),(55,143),(65,138)],
    'downleft': [(85,131),(98,130),(102,143),(91,151),(90,176),(58,176),(54,152),(67,144),(82,139)],
    'up': [(174,138),(190,135),(192,149),(197,149),(205,142),(217,148),(219,160),(208,180),(192,185),
           (185,177),(188,165),(185,157),(178,154),(173,148)],
    'upright': [(164,132),(177,129),(182,139),(187,135),(200,138),(207,150),(204,163),
                (191,173),(172,173),(167,158),(172,150),(164,145)],
    'right': [(129,137),(143,134),(151,142),(154,147),(169,141),(191,149),(198,160),(187,173),(173,185),
              (156,183),(154,173),(159,164),(153,159),(145,155),(138,154),(130,149)],
    'downright': [(66,132),(83,130),(85,144),(84,150),(87,179),(62,184),(52,168),(54,150),(65,139)],
}
# Screen projection of the forward reach for each painted direction.
# Offsets place the raised elbow and hammer ahead of the shoulder.
FORWARD_REACH = {
    'down': (7, 18), 'downleft': (-7, -24), 'left': (-16, -39), 'upleft': (-9, -23),
    'up': (13, 26), 'upright': (11, 30), 'right': (16, 39), 'downright': (6, 26),
}
# Elbow offsets at mid-motion, in source pixels. The hand stays on its own path.
# Gather, lift, shield impact, hammer impact, and spell release.
ELBOW_BENDS = {
    'down':      ((-11,-4),(-9,-2),(-6,-3),(-8,-6),(-7,7)),
    'downleft':  ((10,0),(-14,-6),(-6,-7),(20,-7),(-6,0)),
    'left':      ((11,7),(-11,0),(0,0),(-6,7),(0,-7)),
    'upleft':    ((-20,-7),(-13,0),(-8,0),(20,-7),(-8,7)),
    'up':        ((-5,0),(7,-5),(5,-5),(5,-7),(5,4)),
    'upright':   ((-6,0),(12,0),(7,0),(7,-7),(7,0)),
    'right':     ((-11,7),(11,0),(0,0),(6,7),(0,-7)),
    'downright': ((-16,0),(15,-7),(7,-7),(-18,-7),(7,0)),
}
# Pivot, outward rotation sign and outline of the visible forearm and hammer.
# In the left-facing view the shield hides the elbow, so the pivot sits behind its rim.
FOREARMS = {
    'down': ((74, 116), -1, [(65,112),(82,113),(84,121),(81,133),(82,141),(77,152),(77,175),(50,178),(46,153),(56,144),(65,139)]),
    'downleft': ((92, 115), -1, [(86,110),(101,112),(101,120),(96,132),(97,142),(89,151),(86,173),(59,173),(56,151),(62,141),(76,136),(81,122)]),
    'left': ((103, 134), -1, [(96,131),(104,130),(106,141),(96,148),(85,149),(85,169),(60,172),(51,147),(54,133),(76,126)]),
    'upleft': ((181, 118), 1, [(176,114),(187,115),(188,126),(191,141),(203,135),(215,141),(213,157),(197,171),(183,169),(180,151),(176,133)]),
    'up': ((177, 117), 1, [(168,113),(183,113),(186,126),(190,143),(202,139),(215,149),(213,168),(196,182),(184,180),(182,161),(173,152),(171,129)]),
    'upright': ((161, 116), 1, [(153,112),(168,112),(171,128),(177,139),(184,132),(198,136),(203,151),(197,166),(180,168),(170,154),(160,148),(155,133)]),
    'right': ((136, 117), 1, [(128,113),(143,113),(145,132),(151,145),(169,141),(192,147),(189,174),(170,186),(152,178),(147,157),(130,153),(128,133)]),
    'downright': ((72, 119), -1, [(63,114),(78,115),(80,127),(80,144),(84,153),(84,178),(61,182),(54,168),(55,148),(63,144),(62,130)]),
}
# Shoulder pivot and upper-arm artwork. Two views use the original painted
# arm from a similar angle behind the shield or cloak where the shoulder is hidden.
UPPER_ARMS = {
    'down': ((85,87),[(76,77),(88,75),(99,82),(98,94),(87,104),(83,118),(66,118),(65,105),(69,94)]),
    'downleft': ((105,87),[(95,76),(109,76),(116,84),(114,94),(106,99),(102,115),(86,118),(83,108),(88,94),(89,84)]),
    'up': ((152,86),[(150,74),(160,75),(169,84),(174,98),(184,110),(185,119),(172,126),(162,116),(158,104),(153,95),(147,90)]),
    'upright': ((140,88),[(135,75),(147,75),(156,83),(162,98),(169,109),(168,118),(152,123),(145,112),(140,101),(132,92)]),
    'right': ((127,86),[(115,74),(130,74),(139,82),(146,94),(145,107),(142,121),(128,124),(118,114),(113,104),(112,90)]),
    'downright': ((84,86),[(77,74),(91,75),(100,83),(100,93),(89,103),(80,121),(63,121),(61,112),(65,97),(68,84)]),
}
HIDDEN_ARMS = {
    'left': ('right', -1, (111,87)),
    'upleft': ('up', 1, (156,87)),
}
# Trace the whole visible arm to its seam with the collar, cape, or cuirass.
ARM_SILHOUETTES = {
    'down': [(61,76),(80,69),(98,71),(102,79),(96,89),(91,98),(87,109),(85,122),
             (81,134),(80,145),(76,151),(78,166),(74,180),(39,182),(37,146),(58,137),(61,111)],
    'up': [(151,87),(157,74),(181,74),(189,104),(196,137),(219,141),(222,179),(215,187),
           (184,185),(184,164),(176,154),(170,144),(166,132),(160,118),(161,106),(157,96)],
    'upright': [(137,84),(146,72),(167,70),(176,97),(185,125),(207,132),(210,172),(178,178),
                (166,161),(165,148),(157,134),(152,119),(146,105),(142,94)],
    'right': [(106,84),(114,73),(130,70),(143,77),(148,89),(145,100),(144,118),(147,135),
              (152,148),(175,140),(198,146),(197,183),(164,189),(151,170),(140,158),
              (125,156),(117,147),(113,136),(108,127),(107,113),(103,101)],
}
SIDE_CHEST = [(113,81),(134,80),(148,92),(150,118),(150,154),(134,159),(116,147),(108,130),(108,103)]
# Shoulder plates follow the edges of the painted armor. The backing is inset
# under each plate so its motion reveals the socket, not a gap at the collar.
PAULDRONS = {
    'down': [(74,82),(82,74),(91,72),(99,77),(99,84),(92,91),(83,96),(74,91)],
    'up': [(153,83),(161,77),(170,80),(175,87),(177,95),(168,100),(160,96),(156,90)],
    'upright': [(139,82),(147,76),(156,77),(163,84),(166,94),(159,101),(150,98),(142,90)],
    'right': [(109,83),(117,74),(129,73),(140,79),(143,88),(142,95),(134,102),(121,99),(110,94)],
}
SHOULDER_BACKINGS = {
    'down': [(80,77),(93,74),(102,79),(100,91),(90,103),(83,101),(81,89)],
    'up': [(151,78),(159,78),(164,85),(164,96),(161,104),(156,102),(153,95),(151,88)],
    'upright': [(136,79),(148,77),(158,83),(160,94),(156,106),(150,106),(142,97),(138,89)],
}
YY, XX = np.mgrid[:SIZE, :SIZE].astype('float32')
SOLE_BAND = FOOT[1]-22


def smooth_ramp(value):
    t = np.clip(value, 0, 1)
    return t*t*(3-2*t)


LEGS = smooth_ramp((YY-(FOOT[1]-90))/60)
SIDE = np.clip((XX-FOOT[0])/20, -1, 1)


def register(frame, foot):
    dx, dy = FOOT[0]-foot[0], FOOT[1]-foot[1]
    return frame.transform((SIZE, SIZE), Image.Transform.AFFINE, (1, 0, -dx, 0, 1, -dy), Image.Resampling.BICUBIC)


def read_cardinals():
    # Keep the production palette. The archived manifest provides the original
    # anchor for each exposure, even when the runtime manifest is regenerated.
    manifest = json.loads((SOURCE / 'manifest.json').read_text(encoding='utf-8'))
    atlas = Image.open(RUNTIME / 'atlas.png').convert('RGBA')
    result = {direction: register(atlas.crop((0, row*SIZE, SIZE, (row+1)*SIZE)),
                                  manifest['perFrameOrigins'][row*4])
              for direction, row in CARDINAL.items()}
    return manifest, result


def alpha_bounds(image, threshold=14):
    bounds = image.getchannel('A').point(lambda a: 255 if a >= threshold else 0).getbbox()
    if not bounds:
        raise ValueError('Empty warden frame')
    return bounds


def read_turns():
    sheet = Image.open(ART / 'turn-source.png').convert('RGBA')
    width, height = sheet.size
    cells = {direction: sheet.crop((round(width*col/3), round(height*row/2), round(width*(col+1)/3), round(height*(row+1)/2)))
             for direction, (col, row) in TURN_CELLS.items()}
    cells['downleft'] = Image.open(ART / 'front-left-source.png').convert('RGBA')
    result = {}
    for direction, frame in cells.items():
        result[direction] = game_pose(frame)
    return result


def game_pose(frame):
    frame = frame.crop(alpha_bounds(frame, 27))
    scale = 200 / frame.height
    frame = frame.resize((round(frame.width*scale), round(frame.height*scale)), Image.Resampling.LANCZOS)
    pixels = np.asarray(frame).copy()
    pixels[..., :3] = np.clip(pixels[..., :3]*np.array([.87, 1.02, 1.12]), 0, 255).astype('uint8')
    frame = Image.fromarray(pixels)
    _, foot_columns = np.where(pixels[-15:, :, 3] > 65)
    foot_x = float(np.median(foot_columns))
    image = Image.new('RGBA', (SIZE, SIZE))
    image.alpha_composite(frame, (round(FOOT[0]-foot_x), FOOT[1]-frame.height+1))
    return image


def premultiply(image):
    pixels = np.asarray(image, dtype='float32')/255
    pixels[..., :3] *= pixels[..., 3:]
    return pixels


def rgba(pixels):
    alpha = pixels[..., 3:]
    pixels[..., :3] /= np.maximum(alpha, .0001)
    return Image.fromarray(np.clip(pixels*255+.5, 0, 255).astype('uint8'))


def remap(pixels, x, y):
    return np.stack([map_coordinates(channel, (y, x), order=1, mode='constant')
                     for channel in np.moveaxis(pixels, 2, 0)], axis=2)


def sole_span(frame):
    left, _, right, _ = alpha_bounds(frame.crop((0, SOLE_BAND, SIZE, SIZE)), 128)
    return left, right


def compact_stance(frame, width):
    left, right = sole_span(frame)
    center = (left+right-1)/2
    inward = max(0, (right-left-width)/2)
    # Bring the feet inward using one continuous, monotone coordinate map.
    return rgba(remap(premultiply(frame), XX+center-FOOT[0]+inward*SIDE*LEGS, YY))


def match_armor_palette(frame, reference):
    pixels = np.array(frame, dtype='float32')
    rgb = pixels[..., :3]
    light = rgb.mean(axis=2)
    blue_gray = (rgb[..., 2] >= rgb[..., 0]+3) & (light > 36) & (light < 170)
    torso = blue_gray & (pixels[..., 3] > 215) & (YY >= 83) & (YY <= 146)
    median = np.median(rgb[torso], axis=0)
    if reference is None:
        return median
    gain = np.clip(reference/median, .88, 1.23)
    # Blend only on cool armor and cloth, preserving skin and warm fittings.
    weight = smooth_ramp((rgb[..., 2]-rgb[..., 0]+3)/11)[..., None]
    rgb *= 1 + (gain-1)*weight
    return Image.fromarray(np.clip(pixels+.5, 0, 255).astype('uint8'))


def selection(outline):
    mask = Image.new('L', (SIZE, SIZE))
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    return np.asarray(mask)>0


def fill_rgb(pixels, fill, source, detail_x=None):
    nearest = distance_transform_edt(~source, return_distances=False, return_indices=True)
    colors = pixels[nearest[0], nearest[1], :3].astype('float32')
    # Relax the initial nearest-colour fill so a lifted arm reveals a continuous shadow.
    for _ in range(10):
        colors[fill] = gaussian_filter(colors, (1.6, 1.6, 0))[fill]
    if detail_x is not None:
        # Reuse the fine folds from the adjacent stationary cloak in the side view.
        original = pixels[..., :3].astype('float32')
        detail = original-gaussian_filter(original, (1.7, 1.7, 0))
        cloak = remap(detail, detail_x, YY)
        alpha = remap(pixels[..., 3:4].astype('float32'), detail_x, YY)/255
        colors[fill] += .65*(cloak*alpha)[fill]
    return np.clip(colors[fill]+.5, 0, 255).astype('uint8')


def keep_body(pixels):
    groups, count = label(pixels[..., 3]>0, structure=np.ones((3,3)))
    areas = np.bincount(groups.ravel(), minlength=count+1)
    areas[0] = 0
    pixels[groups!=areas.argmax()] = 0


def layered_arm(direction, ready):
    elbow, side, outline = FOREARMS[direction]
    pixels = np.asarray(ready)
    lower = selection(outline)
    upper = np.zeros(lower.shape, dtype=bool)
    if direction in UPPER_ARMS:
        shoulder, outline = UPPER_ARMS[direction]
        upper = selection(outline)
        ex, ey = elbow
        joint = (upper|lower) & ((XX-ex)**2+(YY-ey)**2 <= 9**2)
        upper = (upper & ~lower)|joint
        lower |= joint
    else:
        shoulder = elbow
    owned = upper|lower
    traced = direction in ARM_SILHOUETTES
    if traced:
        owned = selection(ARM_SILHOUETTES[direction])
        # Shared original pixels on both sides of the elbow cover the bend.
        sx, sy = shoulder
        ex, ey = elbow
        axis = np.array(elbow)-shoulder
        axis = axis/np.linalg.norm(axis)
        along = (XX-ex)*axis[0]+(YY-ey)*axis[1]
        upper = owned & (along<13)
        lower = owned & (along>-13)
    body = pixels.copy()
    body[owned] = 0
    x,y = shoulder
    # Pull the original pauldron into its own rigid piece. Small underpaint
    # regions keep the socket joined when the two pieces move apart.
    shoulder_cap = upper & (selection(PAULDRONS[direction]) if traced else
                             (((XX-x+side*5)/15)**2+((YY-y)/11)**2 <= 1))
    shoulder_img = Image.fromarray(np.where(shoulder_cap[..., None], pixels, 0))
    backing = shoulder_cap & ((XX-x)*side < 2)
    if direction in SHOULDER_BACKINGS:
        backing = owned & selection(SHOULDER_BACKINGS[direction])
    if direction == 'right':
        backing |= owned & selection(SIDE_CHEST)
    body[backing, 3] = pixels[backing, 3]
    if direction == 'right':
        # The resting arm hides an enclosed strip around the side chest patch.
        # Reconstruct that strip only where the source actor was opaque.
        solid = body[..., 3]>=128
        covered = binary_fill_holes(solid, structure=np.ones((3,3))) & ~solid & (pixels[..., 3]>=128)
        backing |= covered
        body[covered, 3] = 255
    if np.any(backing):
        detail_x = 94+(XX-108)*.32 if direction == 'right' else None
        body[backing, :3] = fill_rgb(pixels, backing, (pixels[..., 3]>=210)&~owned, detail_x)
    arm_pixels = np.where(upper[..., None], pixels, 0)
    if np.any(shoulder_cap):
        arm_pixels[shoulder_cap, :3] = fill_rgb(pixels, shoulder_cap, (pixels[..., 3]>=210)&upper&~shoulder_cap)
    lower_pixels = np.where(lower[..., None], pixels, 0)
    if traced:
        keep_body(body)
        # Feather only the interior cut edges, keeping the outside arm contour intact.
        arm_pixels[..., 3] = np.rint(arm_pixels[..., 3]*(1-smooth_ramp((along-7)/6))).astype('uint8')
        lower_pixels[..., 3] = np.rint(lower_pixels[..., 3]*smooth_ramp((along+13)/6)).astype('uint8')
    lower_img = Image.fromarray(lower_pixels)
    return Image.fromarray(body), Image.fromarray(arm_pixels), lower_img, shoulder, elbow, shoulder_img


def directional_frames(direction, stances, layers):
    body, upper, lower, shoulder, elbow, pauldron = layers[direction]
    if direction in HIDDEN_ARMS:
        donor, reflection, shoulder = HIDDEN_ARMS[direction]
        _, source_upper, source_lower, source_shoulder, source_elbow, source_pauldron = layers[donor]
        dx, dy = source_shoulder[0]-reflection*shoulder[0], source_shoulder[1]-shoulder[1]
        transform = (reflection,0,dx,0,1,dy)
        lower, grip = split_grip(donor, source_lower, source_elbow)
        upper, lower, pauldron, grip = [part.transform((SIZE,SIZE), Image.Transform.AFFINE, transform, Image.Resampling.NEAREST)
                                       for part in (source_upper,lower,source_pauldron,grip)]
        elbow = (reflection*(source_elbow[0]-dx),source_elbow[1]-dy)
        wx, wy = WRISTS[donor]
        wrist = (reflection*(wx-dx),wy-dy)
    else:
        lower, grip = split_grip(direction, lower, elbow)
        wrist = WRISTS[direction]
    head = HAMMER_HEADS[direction]
    poses = arm_poses(direction, shoulder, elbow, head)
    pivots = [sprite_point(p) for p in (shoulder,elbow)]
    return stances[direction], body, upper, (lower,grip), pivots, direction in HIDDEN_ARMS or direction == 'up', poses, pauldron, wrist


def split_grip(direction, lower, elbow):
    wrist = WRISTS[direction]
    axis = np.array(wrist)-elbow
    axis = axis/np.linalg.norm(axis)
    along = (XX-wrist[0])*axis[0]+(YY-wrist[1])*axis[1]
    pixels = np.asarray(lower)
    forearm, grip = pixels.copy(), pixels.copy()
    forearm[..., 3] = np.rint(pixels[..., 3]*(1-smooth_ramp((along-1)/4))).astype('uint8')
    grip[..., 3] = np.rint(pixels[..., 3]*smooth_ramp((along+5)/4)*selection(GRIPS[direction])).astype('uint8')
    return Image.fromarray(forearm), Image.fromarray(grip)


def sprite_point(point):
    x, y = point
    return [round(x/SIZE, 6), round(1-y/SIZE, 6)]


def arm_poses(direction, shoulder, elbow, head):
    sx, sy = shoulder
    elbow_reach, head_reach = FORWARD_REACH[direction]
    forward = 1 if head_reach > 0 else -1

    def pose(lift, elbow_x, elbow_y, head_x, head_y):
        # The socket and pauldron follow the lift before the arm extends.
        root = (sx+forward*lift*.35, sy-lift)
        return [*sprite_point(root), *sprite_point((sx+elbow_x, sy+elbow_y)),
                *sprite_point((sx+head_x, sy+head_y))]

    rest = [n for point in (shoulder, elbow, head) for n in sprite_point(point)]
    gather = pose(4, elbow_reach-forward*3, 16, head_reach*.92, -14)
    # In the main views the elbow lifts beside the head and then travels
    # forward from that silhouette into the strike.
    raised_elbow = {'down': -15, 'up': 22}.get(direction, elbow_reach)
    released_elbow = {'down': 6, 'up': 15}.get(direction, elbow_reach*.8-forward*5)
    guard = pose(6, raised_elbow*.82, -21, head_reach, -55)
    raised = pose(9, raised_elbow, -29, head_reach, -68)
    strike = pose(-2, released_elbow, 32, head_reach*1.12, 66)
    launch = pose(1, elbow_reach*1.1, 7, head_reach*1.35, 19)
    recover = pose(0, (elbow[0]-sx)*.65+elbow_reach*.35, 30,
                   (head[0]-sx)*.65+head_reach*.35, 68)
    recoil = pose(1, (elbow[0]-sx)*.8, elbow[1]-sy-3, (head[0]-sx)*.8, head[1]-sy-8)
    # The bend on each key describes the incoming segment. Repeated keys hold the pose.
    def with_bend(key, bend=(0,0), stroke=False, wrist=0):
        return [*key, round(bend[0]/SIZE, 6), round(-bend[1]/SIZE, 6), int(stroke), wrist*forward]

    gather_bend, lift_bend, shield_bend, strike_bend, cast_bend = ELBOW_BENDS[direction]
    return [with_bend(rest)]*5 + [with_bend(gather,gather_bend,wrist=-.09), with_bend(guard,lift_bend,wrist=.18),
            with_bend(strike,shield_bend,stroke=True,wrist=-.12), with_bend(gather,gather_bend,wrist=-.09),
            with_bend(raised,lift_bend,wrist=.24), with_bend(strike,strike_bend,stroke=True,wrist=-.12),
            with_bend(recover), with_bend(raised,lift_bend,wrist=.24),
            with_bend(strike,strike_bend,stroke=True,wrist=-.16), with_bend(launch,cast_bend,stroke=True,wrist=.10),
            with_bend(recoil), with_bend(rest)]


def pack(frames):
    width, x, y, row_height = 1536, 2, 2, 0
    placements, origins = [], []
    rects, packed = [], {}
    for frame in frames:
        if id(frame) in packed:
            rect, origin = packed[id(frame)]
            rects.append(rect)
            origins.append(origin)
            continue
        if isinstance(frame, tuple):
            forearm, grip = [part.resize((PACKED_SIZE, PACKED_SIZE), Image.Resampling.LANCZOS) for part in frame]
            left, top, right, bottom = alpha_bounds(Image.alpha_composite(forearm,grip), 1)
            # The two equal cells share source coordinates and have a transparent sampling gutter.
            bounds = (left-2, top-2, right+2, bottom+2)
            cell_width, height = right-left+4, bottom-top+4
            image = Image.new('RGBA', (2*cell_width, height))
            image.paste(forearm.crop(bounds),(0,0))
            image.paste(grip.crop(bounds),(cell_width,0))
        else:
            canvas = frame.resize((PACKED_SIZE, PACKED_SIZE), Image.Resampling.LANCZOS)
            bounds = alpha_bounds(canvas, 1)
            image = canvas.crop(bounds)
        if x+image.width+2>width:
            x, y, row_height = 2, y+row_height+4, 0
        placements.append((x, y, image))
        rect = [x, y, *image.size]
        origin = [round(FOOT[0]*FACTOR-bounds[0], 4), round(FOOT[1]*FACTOR-bounds[1], 4)]
        packed[id(frame)] = (rect, origin)
        rects.append(rect)
        origins.append(origin)
        x += image.width+4
        row_height = max(row_height, image.height)
    atlas = Image.new('RGBA', (width, y+row_height+2))
    for x, y, image in placements:
        atlas.paste(image, (x, y))
    return atlas, origins, rects


def action(frames, phase_starts=None, loop=False):
    data = {'image': ATLAS+'.png', 'frames': len(frames), 'frameIndices': frames, 'loop': loop}
    if phase_starts is not None:
        data['phaseStarts'] = phase_starts
    return data


def foot_anchor(frame):
    # A fixed band follows the stance without swapping to the other boot
    # when one heel lifts a pixel above the other.
    rows, columns = np.where(np.asarray(frame.getchannel('A'))[SOLE_BAND:] >= 128)
    return [round((float(x)+.5)*FACTOR, 4) for x in (columns.mean(), rows.mean()+SOLE_BAND)]


def main():
    original, cardinals = read_cardinals()
    stances = cardinals | read_turns()
    reference = match_armor_palette(stances['down'], None)
    stances = {direction: match_armor_palette(frame, reference) for direction, frame in stances.items()}
    stances = {direction: compact_stance(frame, sole_span(frame)[1]-sole_span(frame)[0]-12)
               for direction, frame in stances.items()}
    layers = {direction: layered_arm(direction,frame) for direction,frame in stances.items()}
    rows = [directional_frames(direction, stances, layers) for direction in DIRECTIONS]
    frames = [row[1] for row in rows for _ in row[6]]
    atlas, origins, rects = pack(frames + [part for row in rows for part in (row[2], row[3], row[7])])
    atlas.save(RUNTIME/(ATLAS+'.png'), optimize=True)
    manifest = {
        'revision': 'bridge-warden-motion-v18',
        'sourceDesign': original['sourceDesign'],
        'loaded3DModel': False,
        'image': ATLAS+'.png',
        'poseBlendEffect': 'pose-blend',
        'columns': COLUMNS,
        'frameWidth': PACKED_SIZE, 'frameHeight': PACKED_SIZE,
        'directions': DIRECTIONS,
        'origin': [round(n*FACTOR, 4) for n in FOOT],
        'perFrameOrigins': origins[:len(frames)],
        'perFrameFootAnchors': [foot_anchor(frame) for frame in frames],
        'perFrameArmPoses': [pose for row in rows for pose in row[6]],
        'armFrames': [
            {'upper': {'rect': rects[len(frames)+3*i], 'origin': origins[len(frames)+3*i], 'pivot': row[4][0]},
             'lower': {'rect': rects[len(frames)+3*i+1], 'origin': origins[len(frames)+3*i+1], 'pivot': row[4][1]},
             'pauldron': {'rect': rects[len(frames)+3*i+2], 'origin': origins[len(frames)+3*i+2]},
             **({'showOuterShoulder': True} if direction == 'up' else {}),
             'hammerHead': sprite_point(HAMMER_HEADS[direction]),
             'wrist': sprite_point(row[8]),
             'behindBody': row[5]}
            for i, (direction, row) in enumerate(zip(DIRECTIONS, rows))
        ],
        'perFrameRects': rects[:len(frames)],
        'alphaBounds': [[0, 0, w, h] for _, _, w, h in rects[:len(frames)]],
        'alphaThreshold': original['alphaThreshold'],
        'camera': {'worldUnitsPerPixel': original['camera']['worldUnitsPerPixel']/FACTOR},
        'actions': {
            'idle': action([0], loop=True),
            'walk': dict(action([2, 3, 4, 3], loop=True), fps=8, nominalSpeedMetresPerSecond=1.7),
            'guard_step': action([0, 1, 16, 2], [0, .22, .52, .84]),
            'attack_sword': action([0, 5, 6, 7, 11], [0, .12, .22, .34, .65]),
            'shield_drive': action([0, 5, 6, 6, 7, 8], [0, .18, .32, .40, .50, .81]),
            'shield_plant': action([8, 9, 9, 10, 11, 0], [0, .26, .48, .60, .75, .92]),
            'shield_recover': action([8, 11, 0], [0, .50, 1]),
            'hammer_sweep': action([0, 5, 12, 12, 13, 11, 0], [0, .12, .285, .36, .50, .73, 1]),
            'arc_throw': action([0, 5, 12, 12, 14, 11, 0], [0, .11, .27, .36, .50, .72, 1]),
            'hit': action([15, 11, 0], [0, .40, .86]),
        },
    }
    (RUNTIME/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    meta = deepcopy(json.loads((RUNTIME/'atlas.png.meta').read_text(encoding='utf-8')))
    old = meta['uuid']
    new = str(uuid5(NAMESPACE_URL, 'singularity/flat2d/boss-r2/'+ATLAS))
    (RUNTIME/(ATLAS+'.png.meta')).write_text(json.dumps(meta, indent=2).replace(old, new).replace('"atlas"', '"'+ATLAS+'"')+'\n', encoding='utf-8')
    contact = Image.new('RGB', (85*len(DIRECTIONS), 97), (37, 42, 44))
    draw = ImageDraw.Draw(contact)
    for col, (frame, *_) in enumerate(rows):
        part = frame.resize((80, 80), Image.Resampling.LANCZOS)
        contact.paste(part, (col*85, 11), part)
        draw.text((col*85+3, 2), DIRECTIONS[col], fill='white')
    contact.save(art_work.directory('bridge-warden')/'warden-transitions-review.jpg', quality=91)
    print(atlas.size, len(frames), sha256((RUNTIME/(ATLAS+'.png')).read_bytes()).hexdigest())


if __name__ == '__main__':
    main()

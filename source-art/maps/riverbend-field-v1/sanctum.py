"""Paint the lower arcade, parapet and lamp pools on the existing sanctum survey."""
import json
import uuid

import contourpy
import numpy as np
from PIL import Image
from scipy import ndimage

from seamless_tiles import join_edges, periodic_resize


def chasm_texture(source, out, template):
    # Quilt only the dark margins. Keep the falls and aqueducts upright.
    rgb = np.asarray(Image.open(source/'sanctum-chasm.png').convert('RGB'), dtype='f')
    for _ in range(2):
        rgb = join_edges(rgb, 1140).transpose(1, 0, 2)
    pic = periodic_resize(Image.fromarray(np.uint8(rgb+.5)), 1024)
    pic.save(out/'chasm.jpg', quality=96, subsampling=0, optimize=True)
    meta = out/'chasm.jpg.meta'
    if not meta.exists():
        data = template.read_text('utf8')
        uid = str(uuid.uuid5(uuid.NAMESPACE_URL, 'singularity/expedition/34/chasm.jpg'))
        data = data.replace(json.loads(data)['uuid'], uid).replace('"stonebridge-shore"', '"chasm"')
        meta.write_text(data, encoding='utf8')


def edge_art(source, art):
    # Pack these alongside the existing props in the original 2048 x 1024 atlas.
    arcade = Image.open(source/'sanctum-arcade.png').convert('RGBA')
    # One bay, from the middle of a pier to the middle of its neighbour.
    arch = np.array(arcade.crop((534,153,999,1007)), dtype='f')
    t = np.linspace(0,1,len(arch),dtype='f')[:,None,None]
    arch[:,:,:3] *= (.79-.48*t)*[.90,1.,1.07]
    arch[:,:,3:] *= np.clip((1.-t)*2.3,0,1)
    arch = Image.fromarray(np.uint8(arch)).resize((221,412),Image.Resampling.LANCZOS)
    rail = arcade.crop((534,0,999,157)).resize((204,69),Image.Resampling.LANCZOS)
    # The top surface stays visible even where the rail is seen end-on.
    cap = arcade.crop((571,80,960,90)).resize((144,10),Image.Resampling.LANCZOS)
    post = arcade.crop((496,0,571,156)).resize((58,116),Image.Resampling.LANCZOS)
    stone = Image.open(art/'dungeon-masonry.jpg').convert('RGBA')
    coping = stone.crop((257,3,510,75)).resize((132,38),Image.Resampling.LANCZOS)
    # The walk has a line of wet, dressed stones inside each balustrade.
    # Reuse the bronze band on the palace frieze.
    border = stone.crop((257,79,510,155)).resize((180,53),Image.Resampling.LANCZOS)
    brass = Image.open(art/'palace-finishes.jpg').crop((1,618,254,651))
    border.paste(brass.resize((180,15),Image.Resampling.LANCZOS),(0,0))
    border.paste(brass.resize((180,7),Image.Resampling.LANCZOS),(0,46))
    return dict(arch=arch, rail=rail, finial=post, cap=cap, coping=coping, inlay=border)


def rock_shelf(tile):
    # Match the limestone to the cool rock under the arcade, keeping the collision mask.
    crop = np.array(tile)
    value = crop[:,:,:3].mean(2)[:,:,None]
    crop[:,:,:3] = np.uint8(value*[.46,.55,.59])
    return Image.fromarray(crop)


def gallery_spans(coast, scale):
    """Project each support down into the gap, never across the opposite walk."""
    arches, blocks, rails, caps, posts = [], [], [], [], []

    def quad(name, a,b,c,d):
        return [name,*np.round(np.concatenate([a,b,c,d]),2).tolist()]

    def contours(field, level):
        lines = contourpy.contour_generator(z=ndimage.gaussian_filter(field,.8))
        for loop in lines.lines(level):
            length = np.r_[0.,np.cumsum(np.linalg.norm(np.diff(loop,axis=0),axis=1))]
            if length[-1]*scale < 6:
                continue
            count = max(4,round(length[-1]*scale/3.8))*2
            dist = np.arange(count)*length[-1]/count
            points = np.stack([np.interp(dist,length,axis) for axis in loop.T],axis=1)+.5
            points = ndimage.gaussian_filter1d(points,.46,axis=0,mode='wrap')
            tangent = np.roll(points,-1,axis=0)-np.roll(points,1,axis=0)
            normal = tangent[:,::-1]*[-1,1]/np.maximum(.01,np.linalg.norm(tangent,axis=1,keepdims=True))
            yield points,normal/scale

    def band(target,name,points,normal,width):
        inner,outer = points-normal*width/2,points+normal*width/2
        for i in range(len(points)):
            j = (i+1)%len(points)
            target.append(quad(name,inner[i],inner[j],outer[i],outer[j]))

    # Follow a second contour inside the deck so the inlay cannot fold back
    # on itself at a tight bend. Face its gilt edge toward the path.
    distance = ndimage.distance_transform_edt(coast<.44)*scale
    for points,normal in contours(-distance,-2.65):
        band(blocks,'inlay',points,normal,.55)
    # +Z is down the picture. The positive side of a contour points into the drop.
    for points,normal in contours(coast,.44):
        band(blocks,'coping',points+normal*.13,normal,.93)
        points += normal*.35
        # The rail strip includes the finials. Its horizontal handrail is
        # at row 84 of 157. Use the exact same chord for the top surface.
        up = np.array([0.,3.12])
        band(caps,'cap',points[::2]-up*(1-84/157),normal[::2],.18)
        count = len(points)
        for i in range(0,count,2):
            j = (i+2)%count
            a,b = points[i],points[j]
            dx = b[0]-a[0]
            # A near end-on bay reads as its narrow parapet and upright post.
            if abs(dx) > .65:
                rails.append(quad('rail',a-up,b-up,a,b))
            posts.append(quad('finial',a+[-.63,-3.16],a+[.63,-3.16],a+[-.63,.03],a+[.63,.03]))
            if dx <= 1.5:
                continue
            # Test three vertical rays against the far bank in survey pixels.
            samples = a+(b-a)*np.array([.12,.50,.88])[:,None]
            x = np.clip(samples[:,0].astype(int),0,coast.shape[1]-1)
            y = samples[:,1].astype(int)
            depth = 0
            for k in range(1,15):
                if np.any(y+k>=coast.shape[0]) or np.any(coast[y+k,x]<.41):
                    break
                depth = k
            if depth>=4:
                drop = [0,depth]
                arches.append(quad('arch',a,b,a+drop,b+drop))
    return arches+blocks+rails+caps+posts


def gallery_light(props, dry, roads, broad, fine):
    # The outdoor fields use G/B for wheat and banks. Indoors they store
    # warm reflected firelight and damp margins on the raised stone paths.
    lamps = np.zeros_like(broad)
    yy,xx = np.mgrid[-10:11,-10:11]
    pool = np.exp(-(xx*xx+yy*yy*.81)/27)
    for code,x,y,_ in props:
        if code=='N8':
            a,b = round(x),round(y)
            lamps[b-10:b+11,a-10:a+11] += pool
    edge = ndimage.gaussian_filter(np.asarray(dry,dtype='f')/255,4.8)
    traffic = ndimage.gaussian_filter(np.asarray(roads,dtype='f')/255,1.1)
    damp = np.clip((1-traffic)*.27+(1-edge)*2.55+.11*broad+.08*fine,0,.84)
    return np.minimum(lamps*.78,1),damp

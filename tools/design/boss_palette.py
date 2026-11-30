"""Match painted boss frames to measured material colors without changing alpha."""
import numpy as np
from PIL import Image


def color_components(pixels):
    red, green, blue = np.moveaxis(pixels[..., :3].astype('float32'), -1, 0)
    return (red + 2 * green + blue) / 4, red - green, green - blue


def material_swatches(frame):
    pixels = np.asarray(frame)
    light, red_green, green_blue = color_components(pixels)
    red_blue = red_green + green_blue
    midtones = (pixels[..., 3] >= 245) & (light >= 42) & (light <= 194)
    # Warm leather and cloth, cool steel and cloth, and neutral armor each
    # get their own reading. A view with more cape must not recolor its steel.
    regions = [
        (red_blue >= 28) & (red_green > 9),
        red_blue <= -14,
        np.abs(red_blue) < 16,
    ]
    minimum = max(40, midtones.sum() * .04)
    swatches = []
    for region in regions:
        selected = midtones & region
        swatches.append(
            np.array([np.median(channel[selected]) for channel in (light, red_green, green_blue)])
            if np.count_nonzero(selected) >= minimum else None
        )
    return swatches


def palette_delta(frame, references, limits=(13, 9, 10), strength=.85):
    """Derive one bounded correction from corresponding material swatches."""
    result = np.zeros((3, 3), dtype='float32')
    known = list(zip(*(material_swatches(reference) for reference in references)))
    for index, (measured, group) in enumerate(zip(material_swatches(frame), known)):
        reliable = [sample for sample in group if sample is not None]
        if measured is None or not reliable:
            continue
        difference = np.median(reliable, axis=0) - measured
        # Leave mild changes due to bends and lighting in the painting.
        difference[np.abs(difference) < (4, 2, 2)] = 0
        result[index] = np.clip(difference * strength, -np.asarray(limits), limits)
    return result


def grade(frame, delta):
    if not np.any(delta):
        return frame
    pixels = np.array(frame)
    light, red_green, green_blue = color_components(pixels)
    red_blue = red_green + green_blue
    warm = np.clip((red_blue - 13) / 20, 0, 1)
    cool = np.clip((-red_blue - 5) / 13, 0, 1)
    d_light, d_red_green, d_green_blue = np.moveaxis(
        warm[..., None] * delta[0] + cool[..., None] * delta[1]
        + (1 - warm - cool)[..., None] * delta[2], -1, 0,
    )
    d_green = d_light - (d_red_green - d_green_blue) / 4
    rgb_shift = np.stack((d_green + d_red_green, d_green, d_green - d_green_blue), axis=-1)
    # Fade corrections at black and in bright metal reflections.
    envelope = np.clip((light - 12) / 36, 0, 1) * np.clip((243 - light) / 65, 0, 1)
    rgb = pixels[..., :3] + rgb_shift * envelope[..., None]
    pixels[..., :3] = np.clip(np.round(rgb), 0, 255).astype('uint8')
    return Image.fromarray(pixels)


def match_palette(frame, references, limits=(13, 9, 10), strength=.85):
    return grade(frame, palette_delta(frame, references, limits, strength))

"""Makes the picture of a game coin (src/assets/ui/coin.webp).

The coin is a relief: heights are turned into slopes, and the slopes reflect
a sky, a horizon and the ground, as polished gold does. The hook and the rim
are thick on purpose: the coin is mostly seen 20 to 30 pixels wide.

Needs numpy, scipy and Pillow. Run: python scripts/make_coin.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SIZE = 192
SCALE = 6
OUT = Path(__file__).parent.parent / "src/assets/ui/coin.webp"

N = SIZE * SCALE
# How far the edge of the coin shows under its face.
EDGE = 0.075
RADIUS = 0.94

axis = (np.arange(N) + 0.5) / N * 2 - 1
X, Y = np.meshgrid(axis, axis)
FACE_Y = Y + EDGE / 2
R = np.hypot(X, FACE_Y) / RADIUS


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def distance_to_path(points, widths):
    """Distance to a line of the given half-width, negative inside."""
    best = np.full_like(X, 9.0)
    for (x1, y1), (x2, y2), w1, w2 in zip(points, points[1:], widths, widths[1:]):
        dx, dy = x2 - x1, y2 - y1
        t = np.clip(
            ((X - x1) * dx + (FACE_Y - y1) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1
        )
        d = np.hypot(X - x1 - t * dx, FACE_Y - y1 - t * dy) - (w1 + (w2 - w1) * t)
        best = np.minimum(best, d)
    return best


def hook():
    shank, bend, half = 0.17, 0.265, 0.082
    centre = (shank - bend, 0.17)
    arc = np.linspace(0, np.pi * 1.03, 40)
    points = [(shank, -0.36), (shank, centre[1])]
    points += [
        (centre[0] + bend * np.cos(a), centre[1] + bend * np.sin(a)) for a in arc
    ]
    widths = [half] * len(points)
    tip = points[-1]
    points.append((tip[0] + 0.015, tip[1] - 0.24))
    widths.append(0.012)
    line = distance_to_path(points, widths)
    barb = distance_to_path(
        [(tip[0] + 0.02, tip[1] - 0.17), (tip[0] + 0.155, tip[1] - 0.01)],
        [0.03, 0.012],
    )
    eye = np.abs(np.hypot(X - shank, FACE_Y + 0.45) - 0.105) - 0.05
    return np.minimum(np.minimum(line, barb), eye)


def heights():
    # The rim is a rounded roll, the field is a shallow dish.
    rim = np.sqrt(np.clip(1 - ((R - 0.895) / 0.105) ** 2, 0, 1)) * 0.075
    field = 0.02 * np.clip(R / 0.79, 0, 1) ** 2
    bead = np.abs(((np.arctan2(FACE_Y, X) / (2 * np.pi)) * 44) % 1 - 0.5)
    beads = 0.016 * np.clip(1 - np.hypot((R - 0.735) / 0.028, bead / 0.3) ** 2, 0, 1) ** 0.5
    relief = 0.075 * np.sqrt(smooth(0.0, 0.075, -hook()))
    return gaussian_filter(np.maximum(rim, field) + beads + relief, SCALE * 0.55)


GOLD = [
    (0.00, (74, 38, 6)),
    (0.22, (142, 88, 14)),
    (0.42, (212, 150, 28)),
    (0.60, (245, 197, 60)),
    (0.78, (255, 222, 112)),
    (1.00, (255, 250, 214)),
]


def gold(light):
    stops = [stop for stop, _ in GOLD]
    return np.stack(
        [np.interp(light, stops, [colour[i] for _, colour in GOLD]) for i in range(3)],
        axis=-1,
    )


def main():
    height = heights()
    slope_y, slope_x = np.gradient(height, 2 / N)
    length = np.sqrt(slope_x**2 + slope_y**2 + 1)
    nx, ny, nz = -slope_x / length, -slope_y / length, 1 / length

    # What a slope reflects: the sky above and to the left, the dark horizon
    # below it, and a little light that comes back from the ground.
    up = -2 * nz * (ny * 0.84 + nx * 0.54)
    light = np.interp(
        up,
        [-1.0, -0.72, -0.40, -0.12, 0.0, 0.16, 0.42, 0.70, 1.0],
        [0.50, 0.34, 0.10, 0.30, 0.47, 0.66, 0.92, 1.0, 0.80],
    )
    # The field is brushed round the centre: two soft fans of light.
    turn = np.arctan2(FACE_Y, X) + 2.25
    fans = np.clip(np.cos(turn), 0, 1) ** 5 + 0.55 * np.clip(-np.cos(turn), 0, 1) ** 7
    light += (0.26 * fans - 0.07) * smooth(0.05, 0.4, R) * (nz > 0.8)

    # The hollows by the relief are darker.
    hollow = np.clip(gaussian_filter(height, SCALE * 3.2) - height, 0, None)
    light -= hollow * 6
    # The hook throws a short shadow on the field.
    shadow = np.roll(gaussian_filter((hook() < 0).astype(float), SCALE * 1.3),
                     (int(N * 0.016), int(N * 0.012)), axis=(0, 1))
    light -= 0.24 * shadow * (hook() > 0)

    face = gold(np.clip(light, 0, 1))

    # The edge under the face, with its fine ridges.
    ridges = 0.5 + 0.5 * np.cos(np.arcsin(np.clip(X / RADIUS, -1, 1)) * 74)
    side = 0.08 + 0.18 * ridges + 0.24 * np.exp(-(((X + 0.38) / 0.24) ** 2))
    edge = gold(np.clip(side, 0, 1))

    on_face = smooth(1.0, 1.0 - 2.4 / N, R)[..., None]
    colour = face * on_face + edge * (1 - on_face)

    low = np.hypot(X, Y - EDGE / 2) / RADIUS
    between = (np.abs(X) <= RADIUS) & (np.abs(Y) <= EDGE / 2)
    alpha = ((R <= 1) | (low <= 1) | between).astype(float)

    rgba = np.dstack([colour * alpha[..., None], alpha * 255])
    small = rgba.reshape(SIZE, SCALE, SIZE, SCALE, 4).mean(axis=(1, 3))
    cover = small[..., 3:] / 255
    small[..., :3] = np.where(cover > 0, small[..., :3] / np.maximum(cover, 1e-6), 0)
    image = Image.fromarray(np.clip(small, 0, 255).round().astype(np.uint8), "RGBA")
    image.save(OUT, quality=90, method=6)
    print(OUT, OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()

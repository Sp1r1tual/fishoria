"""Draws the grain of the wooden buttons: src/assets/ui/wood_grain.webp.

Light streaks on a clear ground, so that the colour of the button shows through.
All the noise is periodic, and the tile has no seams. Needs numpy and Pillow.
"""

from pathlib import Path

import numpy as np
from PIL import Image

WIDTH, HEIGHT = 208, 320
OUT = Path(__file__).parent.parent / "src/assets/ui/wood_grain.webp"

rng = np.random.default_rng(11)
fx = np.fft.fftfreq(WIDTH)[None, :]
fy = np.fft.fftfreq(HEIGHT)[:, None]


def noise(across: float, along: float) -> np.ndarray:
    """Smooth over so many pixels across the grain and along it."""
    white = np.fft.fft2(rng.standard_normal((HEIGHT, WIDTH)))
    blur = np.exp(-2 * np.pi**2 * ((across * fx) ** 2 + (along * fy) ** 2))
    value = np.real(np.fft.ifft2(white * blur))
    return (value - value.mean()) / value.std()


def step(value: np.ndarray, sharpness: float) -> np.ndarray:
    return 1 / (1 + np.exp(-value * sharpness))


bands = noise(2.6, 500) + 0.6 * noise(0.9, 220) + 0.3 * noise(9, 140)
grain = noise(0.4, 0.9)
hair = step(noise(0.45, 26) - 1.7, 9)

alpha = 14 + 62 * step(bands + 0.1 * grain, 6) + 9 * grain + 34 * hair
alpha = np.clip(alpha - 40 * step(noise(0.45, 9) - 2.1, 9), 0, 120)

warm = np.clip(noise(0.5, 14) - 1.6, 0, 1)
colour = np.dstack(
    [np.full_like(alpha, 248), 215 - 45 * warm, 164 - 95 * warm, alpha]
)
Image.fromarray(colour.astype("uint8"), "RGBA").save(
    OUT, quality=80, alpha_quality=90, method=6
)

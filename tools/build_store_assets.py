#!/usr/bin/env python3
"""Draw the app icons and the 512 px store icon.

The bullseye is the same art as the original icons (Dec 17): navy square,
orange / light orange / cream rings, red center. Drawing it here instead of
resizing keeps every size sharp (the Play and Microsoft stores want 512 px and
up; PWABuilder makes the Windows tile sizes from icons/icon-1024.png).

The rings sit inside the middle 80% circle, so the same picture is safe as an
Android "maskable" icon (the launcher may crop it to a circle or squircle).

Run:  python3 -I tools/build_store_assets.py
Needs Pillow. Store screenshots and the feature graphic are made separately (see docs/STORE.md).
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
NAVY = (11, 61, 92)
# ring radius as a share of the icon width, outer to inner (measured from the Dec 17 icon)
RINGS = [(185 / 512, (255, 122, 0)), (134 / 512, (255, 179, 71)),
         (77 / 512, (255, 224, 178)), (31 / 512, (214, 40, 40))]
SS = 4  # supersample for smooth edges


def bullseye(size, bg=NAVY):
    big = size * SS
    im = Image.new('RGB', (big, big), bg)
    d = ImageDraw.Draw(im)
    c = big / 2
    for frac, col in RINGS:
        r = frac * big
        d.ellipse([c - r, c - r, c + r, c + r], fill=col)
    # Play wants a 32-bit PNG (with alpha) for the store icon; fully opaque is fine
    return im.resize((size, size), Image.LANCZOS).convert('RGBA')


def main():
    icons = ROOT / 'icons'
    for s in (192, 512, 1024):
        bullseye(s).save(icons / f'icon-{s}.png')
    for s in (192, 512):
        bullseye(s).save(icons / f'icon-maskable-{s}.png')
    store = ROOT / 'store'
    store.mkdir(exist_ok=True)
    bullseye(512).save(store / 'play-icon-512.png')
    print('icons written')


if __name__ == '__main__':
    main()

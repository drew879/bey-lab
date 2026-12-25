"""Cut the 18 parts out of the box photos into transparent stickers.

Run: python tools/cut.py   (needs pillow, numpy, scipy, opencv-python-headless)
Boxes are percentages of each photo: left, top, right, bottom.
"""
import os
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'docs', 'img')
SIZE = {'blade': 460, 'ratchet': 320, 'bit': 300}   # longest side, px
T = 92                      # darker than this is box, not part
CLOSE = {'hammer': .10}     # dark metal at the rim: bridge gaps this wide first

PARTS = {
    'bite-croc.jpg':       {'croc': (11, 37, 43, 55), '2-60': (17.5, 61, 45, 76), 'Q': (21.5, 80, 34.5, 93)},
    'hammer-incendio.jpg': {'hammer': (13.5, 36, 44.5, 53), '3-70': (15, 62.5, 43, 77), 'H': (18, 82, 35, 96.3)},
    'hover-wyvern.jpg':    {'wyvern': (13.5, 41, 45, 56), '3-85': (17.5, 65.5, 44, 78), 'N': (24, 87.5, 41.5, 99.6)},
    'impact-drake.jpg':    {'drake': (14, 42, 46, 57.5), '9-60': (17, 66.5, 44, 79), 'LR': (22.5, 88, 40, 100)},
    'scale-shark.jpg':     {'shark': (9.5, 33, 33.5, 49), '4-50': (11, 57, 32, 71), 'UF': (14.5, 79, 27.5, 91.5)},
    'wand-wizard.webp':    {'wizard': (11.5, 25, 33.5, 39.3), '1-60': (14, 45, 32.5, 56), 'R': (17.5, 62, 28, 72.5)},
}
BLADES = {'croc', 'hammer', 'wyvern', 'drake', 'shark', 'wizard'}


def cut(im, box, name, t):
    w, h = im.size
    l, tp, r, b = (int(v * d / 100) for v, d in zip(box, (w, h, w, h)))
    a = np.array(im.crop((l, tp, r, b)).convert('RGB'))
    up = max(1, int(np.ceil(700 / max(a.shape[:2]))))
    a = cv2.resize(a, None, fx=up, fy=up, interpolation=cv2.INTER_LANCZOS4)
    v = cv2.GaussianBlur(a.max(2), (0, 0), up * .5)
    # the box shows through as one dark area joined to the crop's edge
    dark = v < t
    if name in CLOSE:
        c = int(min(a.shape[:2]) * CLOSE[name]) | 1
        lit = np.pad((~dark).astype('uint8'), c)
        lit = cv2.morphologyEx(lit, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (c, c)))
        dark = lit[c:-c, c:-c] == 0
    lab, _ = nd.label(dark)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    fg = ~np.isin(lab, edge[edge > 0])
    k = max(3, int(min(a.shape[:2]) * .02)) | 1
    fg = cv2.morphologyEx(fg.astype('uint8'), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    lab, n = nd.label(fg)
    big = 1 + np.argmax(nd.sum(fg, lab, range(1, n + 1)))
    m = nd.binary_fill_holes(lab == big).astype('uint8')
    return a, m


def finish(a, m, kind):
    s = max(a.shape[:2]) * .012
    soft = cv2.GaussianBlur(m.astype('float32'), (0, 0), s)
    m = (soft > .5).astype('float32')
    pad = int(max(a.shape[:2]) * .06)
    m = np.pad(m, pad)
    a = np.pad(a, ((pad, pad), (pad, pad), (0, 0)))
    # an even white sticker edge, replacing the uneven printed one
    r = max(a.shape[:2]) * .018
    ring = (nd.distance_transform_edt(1 - m) < r).astype('float32')
    inner = cv2.GaussianBlur((nd.distance_transform_edt(m) > r * .35).astype('float32'), (0, 0), 1.2)
    alpha = cv2.GaussianBlur(ring, (0, 0), 1.2)
    rgb = a * inner[..., None] + 255 * (1 - inner[..., None])
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype('uint8'), 'RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    f = SIZE[kind] / max(im.size)
    return im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for photo, parts in PARTS.items():
        im = Image.open(os.path.join(ROOT, 'photos', photo))
        for name, box in parts.items():
            kind = 'blade' if name in BLADES else 'ratchet' if '-' in name else 'bit'
            a, m = cut(im, box, name, T)
            out = finish(a, m, kind)
            out.save(os.path.join(OUT, name + '.webp'), quality=88, method=6)
            print(name, out.size)

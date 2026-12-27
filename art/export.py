"""Turns the rendered PNG layers in a folder into the site's pictures: python export.py RENDERS ../site/img"""
import sys
from pathlib import Path
from PIL import Image

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(exist_ok=True)
SIZES = {'main': (1800, 1000), 'far': (2000, 900), 'ring': (900, 560), 'gate': (1300, 760), 'carp': (900, 520), 'bamboo': (1000, 600), 'grove': (1100, 640), 'peony': (900, 560), 'bird': (1000, 600), 'volcano': (1500, 900), 'cloud-far': (1536, 1024), 'cloud-mid': (2048, 1024), 'cloud-near': (2048, 1024)}
for name, widths in SIZES.items():
    f = src/f'f_{name}.png'
    if not f.exists():
        continue
    im = Image.open(f)
    for w, pre in zip(widths, ('', 's-')):
        im.resize((w, round(im.height*w/im.width)), Image.LANCZOS).save(dst/f'{pre}{name}.webp', quality=74 if 'cloud' in name else 62 if name in ('bamboo', 'grove') else 84, alpha_quality=80, method=6)

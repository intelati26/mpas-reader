"""Writes the launcher icons into android/app/src/main/res from scripts/make_icon.py."""
import os, re, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from make_icon import draw, BG

RES = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')
DENSITY = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

for name, k in DENSITY.items():
    out = os.path.join(RES, f'mipmap-{name}')
    legacy = round(48 * k)
    draw(legacy * 4).resize((legacy, legacy), Image.LANCZOS).save(os.path.join(out, 'ic_launcher.png'))
    big = draw(legacy * 4).resize((legacy * 4, legacy * 4))
    mask = Image.new('L', big.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big.size[0] - 1, big.size[1] - 1), fill=255)
    big.putalpha(mask)
    big.resize((legacy, legacy), Image.LANCZOS).save(os.path.join(out, 'ic_launcher_round.png'))
    fg = round(108 * k)  # adaptive: 108dp canvas, art kept inside the 66dp safe zone
    draw(fg * 2, art_scale=0.60, transparent=True).resize((fg, fg), Image.LANCZOS).save(os.path.join(out, 'ic_launcher_foreground.png'))

p = os.path.join(RES, 'values', 'ic_launcher_background.xml')
s = open(p).read()
open(p, 'w').write(re.sub(r'(<color name="ic_launcher_background">)[^<]*', r'\g<1>#%02X%02X%02X' % BG, s))

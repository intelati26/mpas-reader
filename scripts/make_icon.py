"""Draws the MPAS Reader icon: the old rectangular model grid morphing into MPAS's hexagonal mesh.
Cells are squares on the left and pointy-top hexagons on the right, coloured like a reflectivity echo.
    python3 scripts/make_icon.py out.png [size] [art_scale] [transparent]
Needs Pillow. Then: npx tauri icon out.png  (desktop), and the Android mipmaps via scripts/android_icons.py."""
import math, sys
from PIL import Image, ImageDraw

BG = (15, 23, 42)
DIM = (30, 41, 59)
SCALE = [(0.0, (30, 41, 59)), (0.30, (6, 182, 212)), (0.48, (34, 197, 94)), (0.64, (250, 204, 21)), (0.80, (249, 115, 22)), (1.0, (239, 68, 68))]


def color(v):
    for (a, ca), (b, cb) in zip(SCALE, SCALE[1:]):
        if v <= b:
            k = (v - a) / (b - a)
            return tuple(round(x + (y - x) * k) for x, y in zip(ca, cb))
    return SCALE[-1][1]


def intensity(x, y):  # x, y in 0..1
    def blob(cx, cy, r, amp):
        return amp * math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r))
    return blob(0.60, 0.46, 0.17, 1.0) + blob(0.34, 0.70, 0.10, 0.62) + blob(0.80, 0.74, 0.09, 0.45)


def draw(size=1024, art_scale=1.0, transparent=False):
    ss = 2
    n = size * ss
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0) if transparent else BG + (255,))
    d = ImageDraw.Draw(im)
    cols, rows = 9, 9
    span = n * 0.86 * art_scale
    w = span / (cols + 0.5)                  # cell width (hex flat-to-flat)
    r = w / math.sqrt(3)                     # hex circumradius
    pitch = lambda t: w + (1.5 * r - w) * t  # row pitch: a square's side -> a hex's 1.5 r
    x0 = (n - span) / 2 + w / 2
    for j in range(rows):
        for i in range(cols):
            t = (i / (cols - 1)) ** 1.15     # 0 = square, 1 = hexagon
            t = max(0.0, min(1.0, t))
            cx = x0 + i * w + (w / 2 * t if j % 2 else 0)
            y_center = n / 2 + (j - (rows - 1) / 2) * pitch(0.5)
            top = -(w / 2 + (r - w / 2) * t)           # peak: square edge -> hex point
            shoulder = -(w / 2 + (r / 2 - w / 2) * t)  # side vertex: square corner -> hex corner
            k = 0.88                                    # leave a hairline gap between cells
            pts = [(0, top), (w / 2, shoulder), (w / 2, -shoulder), (0, -top), (-w / 2, -shoulder), (-w / 2, shoulder)]
            poly = [(cx + px * k, y_center + py * k) for px, py in pts]
            v = intensity((cx - n / 2) / n / art_scale + 0.5, (y_center - n / 2) / n / art_scale + 0.5)
            d.polygon(poly, fill=color(min(1.0, v)) + (255,))
    return im.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    out = sys.argv[1]
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
    scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
    draw(size, scale, len(sys.argv) > 4 and sys.argv[4] == 'transparent').save(out)

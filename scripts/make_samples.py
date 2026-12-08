"""Erzeugt die Beispielbilder (Platzhalter, bis echte Schülerwerke hochgeladen werden)."""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "src" / "samples"
PALS = [
    ["#1d3557", "#e63946", "#f1faee", "#a8dadc", "#457b9d"],
    ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"],
    ["#2b2d42", "#8d99ae", "#edf2f4", "#ef233c", "#d90429"],
    ["#0b132b", "#1c2541", "#3a506b", "#5bc0be", "#f6ae2d"],
    ["#3d405b", "#e07a5f", "#f4f1de", "#81b29a", "#f2cc8f"],
    ["#22223b", "#4a4e69", "#9a8c98", "#c9ada7", "#f2e9e4"],
]

def hexc(h, a=255):
    h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def hills(w, h, r, p):
    im = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(im)
    top, bot = hexc(p[3]), hexc(p[2])
    for y in range(h):
        t = y / h; d.line([(0, y), (w, y)], fill=tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3)) + (255,))
    cx = w * (0.25 + r.random() * 0.5); R = h * 0.12
    d.ellipse([cx - R, h * 0.32 - R, cx + R, h * 0.32 + R], fill=hexc(p[4]))
    for i in range(5):
        layer = Image.new("RGBA", (w, h)); ld = ImageDraw.Draw(layer)
        base, amp = h * (0.42 + i * 0.11), h * (0.08 - i * 0.008); ph = [r.random() * 7 for _ in range(3)]
        pts = [(0, h)] + [(x, base - amp * (math.sin(x / w * 4 + ph[0]) + .5 * math.sin(x / w * 9 + ph[1]) + .25 * math.sin(x / w * 21 + ph[2]))) for x in range(0, w + 6, 6)] + [(w, h)]
        ld.polygon(pts, fill=hexc([p[0], p[1]][i % 2], int(255 * (0.35 + i * 0.15))))
        im = Image.alpha_composite(im, layer)
    return im

def fields(w, h, r, p):
    im = Image.new("RGBA", (w, h), hexc(p[0]))
    for i, (y, hh) in enumerate([(.06, .38), (.42, .2), (.66, .28)]):
        layer = Image.new("RGBA", (w, h)); ImageDraw.Draw(layer).rectangle([w * .08, h * y, w * .92, h * (y + hh)], fill=hexc(p[(i + 1) % len(p)], 230))
        im = Image.alpha_composite(im, layer.filter(ImageFilter.GaussianBlur(9)))
    return im

def orbits(w, h, r, p):
    im = Image.new("RGBA", (w, h), hexc(p[0])); d = ImageDraw.Draw(im)
    for i in range(26):
        cx, cy, R = w / 2 + (r.random() - .5) * w * .12, h / 2 + (r.random() - .5) * h * .12, 20 + i * 15
        d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=hexc(r.choice(p)), width=2 + int(r.random() * 8))
    d.ellipse([w / 2 - 28, h / 2 - 28, w / 2 + 28, h / 2 + 28], fill=hexc(p[4]))
    return im

def rain(w, h, r, p):
    im = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(im)
    a, b = hexc(p[1]), hexc(p[0])
    for y in range(h):
        t = y / h; d.line([(0, y), (w, y)], fill=tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,))
    layer = Image.new("RGBA", (w, h)); ld = ImageDraw.Draw(layer)
    for _ in range(80):
        x, y, L = r.random() * w, r.random() * h * .7, 40 + r.random() * 260
        ld.line([(x, y), (x + L * .12, y + L)], fill=(255, 255, 255, int(60 + r.random() * 120)) if r.random() < .6 else hexc(p[4], 160), width=1 + int(r.random() * 3))
    for _ in range(14):
        x, y, R = r.random() * w, h * .55 + r.random() * h * .4, 10 + r.random() * 40
        ld.ellipse([x - R, y - R, x + R, y + R], fill=hexc(r.choice(p), 70))
    return Image.alpha_composite(im, layer)

def grid(w, h, r, p):
    im = Image.new("RGBA", (w, h), (244, 241, 232, 255)); d = ImageDraw.Draw(im)
    rects = [(0, 0, w, h)]
    for _ in range(9):
        a, b, rw, rh = rects.pop(int(r.random() * len(rects)))
        if rw > rh: s = rw * (.3 + r.random() * .4); rects += [(a, b, s, rh), (a + s, b, rw - s, rh)]
        else: s = rh * (.3 + r.random() * .4); rects += [(a, b, rw, s), (a, b + s, rw, rh - s)]
    for a, b, rw, rh in rects:
        if r.random() < .45: d.rectangle([a, b, a + rw, b + rh], fill=hexc(r.choice([p[1], p[3], p[4], p[0]])))
        d.rectangle([a, b, a + rw, b + rh], outline=(22, 22, 22, 255), width=11)
    return im

def blobs(w, h, r, p):
    im = Image.new("RGBA", (w, h), hexc(p[2]))
    for _ in range(9):
        layer = Image.new("RGBA", (w, h)); x, y, R = r.random() * w, r.random() * h, h * (.15 + r.random() * .25)
        ImageDraw.Draw(layer).ellipse([x - R, y - R, x + R, y + R], fill=hexc(r.choice(p), 150))
        im = Image.alpha_composite(im, layer.filter(ImageFilter.GaussianBlur(R * .35)))
    return im

def flow(w, h, r, p):
    im = Image.new("RGBA", (w, h), hexc(p[2])); layer = Image.new("RGBA", (w, h)); d = ImageDraw.Draw(layer)
    f1, f2 = 1 + r.random() * 3, 1 + r.random() * 3
    for _ in range(240):
        x, y = r.random() * w, r.random() * h; pts = [(x, y)]
        for _ in range(60):
            a = math.sin(x / w * f1 * 3) + math.cos(y / h * f2 * 3); x += math.cos(a * 2) * 6; y += math.sin(a * 2) * 6; pts.append((x, y))
        d.line(pts, fill=hexc(r.choice(p), 140), width=1 + int(r.random() * 3))
    return Image.alpha_composite(im, layer)

KINDS = dict(hills=hills, fields=fields, orbits=orbits, rain=rain, grid=grid, blobs=blobs, flow=flow)
SPECS = [("abendlicht", "hills", 11, 1.4, 1), ("drei-felder", "fields", 4, .78, 0), ("umlaufbahn", "orbits", 23, 1, 3),
         ("regen", "rain", 8, .75, 3), ("fliesen", "grid", 31, 1, 2), ("teich", "blobs", 17, 1.3, 4),
         ("wind", "flow", 5, 1.4, 5), ("markt", "grid", 77, 1, 1),
         ("sommerfest", "hills", 42, 1.45, 4, 1200)]

for name, kind, seed, ar, pi, *size in SPECS:
    r = random.Random(seed); H = size[0] if size else 760; W = round(H * ar)
    im = KINDS[kind](W, H, r, PALS[pi]).convert("RGB")
    im.save(OUT / f"{name}.jpg", quality=82, optimize=True)
    print(name, im.size)

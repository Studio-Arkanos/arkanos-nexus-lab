"""Génère les icônes PWA (PNG) à partir du logo NEXUS LAB (hexagone + orbites).
Usage : python3 scripts/make-icons.py  (dépendance : Pillow)
"""
import math
from PIL import Image, ImageDraw

BG = (4, 6, 13, 255)
CY = (53, 224, 255, 255)
AM = (255, 180, 84, 255)
SS = 4  # supersampling


def draw_icon(size, maskable=False):
    S = size * SS
    img = Image.new("RGBA", (S, S), BG)
    d = ImageDraw.Draw(img)
    scale = 0.62 if maskable else 0.80  # zone sûre maskable = 80 % central
    cx = cy = S / 2
    R = S * scale / 2
    w = max(2, int(S * 0.045))
    pts = [(cx + R * math.cos(math.radians(90 + 60 * i)), cy - R * math.sin(math.radians(90 + 60 * i))) for i in range(6)]
    for i in range(6):
        t = i / 5
        col = tuple(int(CY[k] + (AM[k] - CY[k]) * t) for k in range(3)) + (255,)
        d.line([pts[i], pts[(i + 1) % 6]], fill=col, width=w)
        r = w / 2
        x, y = pts[i]
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)

    def orbit(angle):
        a, b = R * 0.9, R * 0.37
        th = math.radians(angle)
        poly = []
        for s in range(0, 361, 2):
            u = math.radians(s)
            x, y = a * math.cos(u), b * math.sin(u)
            poly.append((cx + x * math.cos(th) - y * math.sin(th), cy + x * math.sin(th) + y * math.cos(th)))
        d.line(poly, fill=CY, width=max(2, int(w * 0.75)), joint="curve")

    orbit(-30)
    orbit(30)
    r = S * 0.05
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=AM)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    draw_icon(192).save("apps/web/public/icons/icon-192.png", optimize=True)
    draw_icon(512).save("apps/web/public/icons/icon-512.png", optimize=True)
    draw_icon(512, maskable=True).save("apps/web/public/icons/icon-512-maskable.png", optimize=True)
    draw_icon(180).save("apps/web/public/icons/apple-touch-icon.png", optimize=True)
    print("icons ok")

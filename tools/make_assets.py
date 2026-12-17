#!/usr/bin/env python3
"""Generate assets/print.png and assets/demo.gif with PIL (deterministic)."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ACCENT = (192, 132, 252)
ACCENT2 = (245, 197, 66)
BG = (23, 10, 36)
TITLE = 'ARA 1345 · Theatre Curator'
SUB = 'Raise the curtain on your theatre collection — a scored, diverse exhibition selection with context for every piece.'
ITEMS = [["Hand-painted poster, 1962", 75.53], ["Playbill, opening night 1911", 74.88], ["Marionette, cedar wood", 74.77], ["Velvet cape, touring company", 74.3]]
LAYOUT = 'curtain'

def font(size, bold=False):
    names = ["DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf",
             "LiberationSans-Bold.ttf" if bold else "LiberationSans-Regular.ttf"]
    for base in ("/usr/share/fonts/truetype/dejavu/", "/usr/share/fonts/truetype/liberation/"):
        for n in names:
            p = base + n
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def blend(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def frame(w, h, progress=1.0):
    img = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(img, "RGBA")
    for y in range(h):
        d.line([(0, y), (w, y)], fill=blend(BG, blend(BG, ACCENT, 0.35), y / h))
    if LAYOUT == "curtain":
        for x in range(0, 84, 16):
            d.rectangle([x, 0, x + 9, h], fill=blend(ACCENT, (0, 0, 0), 0.35))
            d.rectangle([w - x - 9, 0, w - x, h], fill=blend(ACCENT, (0, 0, 0), 0.35))
        d.rectangle([0, 0, w, 34], fill=blend(ACCENT, (0, 0, 0), 0.25))
    elif LAYOUT == "backstage":
        d.ellipse([w - 250, 60, w - 90, 270], outline=ACCENT, width=5)
        d.ellipse([w - 215, 135, w - 180, 152], fill=BG, outline=ACCENT, width=3)
        d.ellipse([w - 155, 135, w - 120, 152], fill=BG, outline=ACCENT, width=3)
        d.arc([w - 205, 175, w - 135, 235], 15, 165, fill=ACCENT, width=5)
        d.line([(70, 300), (70, h - 50)], fill=ACCENT, width=4)
    elif LAYOUT == "programme":
        d.line([(w // 2, 0), (w // 2, h)], fill=ACCENT + (110,), width=3)
        d.rectangle([0, h - 18, w, h], fill=ACCENT)
    elif LAYOUT == "footlights":
        pts = [(90 + i * (w - 180) // max(1, len(ITEMS) - 1), int(300 - s * 1.5)) for i, (_, s) in enumerate(ITEMS)]
        d.line(pts, fill=ACCENT, width=3)
        for x, y in pts:
            d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=ACCENT, outline=(255, 255, 255), width=2)
        for i in range(14):
            x = 40 + i * (w - 80) // 13
            d.ellipse([x - 11, h - 42, x + 11, h - 20], fill=blend(ACCENT, (255, 255, 220), 0.55))
    d.rounded_rectangle([64, 52, 396, 96], 22, fill=ACCENT)
    d.text((84, 62), "ARA 1345  ·  EN / PT / ES", font=font(21, True), fill=(14, 14, 22))
    d.text((64, 118), TITLE, font=font(46, True), fill=(248, 245, 238))
    words, line, yy = SUB.split(), "", 182
    for word in words:
        if len(line) + len(word) > 58:
            d.text((64, yy), line, font=font(24), fill=(205, 198, 180)); yy += 32; line = word
        else:
            line = (line + " " + word).strip()
    if line:
        d.text((64, yy), line, font=font(24), fill=(205, 198, 180))
    top = 300 if LAYOUT != "footlights" else 330
    cw = (w - 160) // 2
    for i, (name, score) in enumerate(ITEMS[:4]):
        x = 64 + (i % 2) * (cw + 32); y = top + (i // 2) * 128
        d.rounded_rectangle([x, y, x + cw, y + 104], 20, fill=(255, 255, 255, 18), outline=(255, 255, 255, 55), width=2)
        d.text((x + 20, y + 16), name[:34], font=font(23, True), fill=(248, 245, 238))
        d.rounded_rectangle([x + 20, y + 58, x + cw - 90, y + 72], 7, fill=(255, 255, 255, 40))
        bw = int((cw - 110) * min(100, score) / 100 * progress)
        if bw > 4:
            d.rounded_rectangle([x + 20, y + 58, x + 20 + bw, y + 72], 7, fill=ACCENT)
        d.text((x + cw - 76, y + 48), f"{score:.0f}", font=font(28, True), fill=ACCENT)
    d.text((64, h - 48), "127.0.0.1:13450  ·  local & private  ·  zero dependencies", font=font(20), fill=(170, 162, 145))
    return img

def main():
    assets = os.path.join(ROOT, "assets")
    os.makedirs(assets, exist_ok=True)
    frame(1200, 675).save(os.path.join(assets, "print.png"))
    frames = [frame(800, 450, p / 5) for p in range(6)]
    frames[0].save(os.path.join(assets, "demo.gif"), save_all=True,
                   append_images=frames[1:], duration=420, loop=0)
    print("wrote assets/print.png and assets/demo.gif")

if __name__ == "__main__":
    main()

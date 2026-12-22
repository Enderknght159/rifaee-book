import os, shutil
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ROOT = r"C:\Users\HADI\Documents\Default Project\rifaee-book"
SITE = os.path.join(ROOT, "site")
PAGES = os.path.join(SITE, "pages")
IMG = os.path.join(SITE, "assets", "img")
FONTS = os.path.join(SITE, "assets", "fonts")
CSS = os.path.join(SITE, "assets", "css")
JS = os.path.join(SITE, "assets", "js")
for d in (SITE, PAGES, IMG, FONTS, CSS, JS):
    os.makedirs(d, exist_ok=True)

# 1) Page images -> WebP
raw = os.path.join(ROOT, "pages_raw")
total = 0
for i in range(1, 156):
    src = os.path.join(raw, f"p{i:03d}.jpg")
    im = Image.open(src).convert("RGB")
    # trim nothing: preserve the scan as-is
    out = os.path.join(PAGES, f"p{i:03d}.webp")
    im.save(out, "WEBP", quality=82, method=5)
    total += os.path.getsize(out)
print("pages webp total MB:", round(total / 1048576, 2))

# 2) Clean cover from Drive static preview
cov = Image.open(os.path.join(ROOT, "cover-preview.bin")).convert("RGB")
cov.save(os.path.join(IMG, "cover.webp"), "WEBP", quality=88, method=5)
print("cover", cov.size)

# 3) Calligraphy of the second book title -> transparent PNG
im = Image.open(os.path.join(raw, "p099.jpg")).convert("RGB")
w, h = im.size
crop = im.crop((int(w * 0.07), int(h * 0.075), int(w * 0.93), int(h * 0.56)))
arr = np.asarray(crop).astype(np.float32)
gray = arr.mean(axis=2)
# keep only dark ink, soften slightly
alpha = np.clip((160 - gray) * 3.2, 0, 255)
# clear faint blue bleed-through by requiring neutral dark
chroma = arr.max(axis=2) - arr.min(axis=2)
alpha = alpha * np.clip((55 - chroma) / 30.0, 0, 1)
rgba = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
rgba[..., 0:3] = 37  # ink #25221a
rgba[..., 3] = alpha.astype(np.uint8)
out = Image.fromarray(rgba, "RGBA")
bbox = out.getbbox()
out = out.crop(bbox)
out.thumbnail((1000, 420), Image.LANCZOS)
out.save(os.path.join(IMG, "bard-title.png"))
print("bard title", out.size)

# 4) Brand assets
sg = r"C:\Users\HADI\Work\Al-Refa3i\rifaee-styleguide\assets"
for src, dst in [
    (os.path.join(sg, "fonts", "alfont_com_AlFont_com_Hacen-Algeria-Bd.ttf"), os.path.join(FONTS, "HacenAlgeriaHD.ttf")),
    (os.path.join(sg, "fonts", "alfont_com_Hacen-Algeria.ttf"), os.path.join(FONTS, "HacenAlgeria.ttf")),
    (os.path.join(sg, "logo", "logo-color.png"), os.path.join(IMG, "logo-color.png")),
    (os.path.join(sg, "logo", "logo-white.png"), os.path.join(IMG, "logo-white.png")),
    (os.path.join(sg, "bg", "bg-haze-960.jpg"), os.path.join(IMG, "bg-haze-960.jpg")),
    (os.path.join(sg, "bg", "bg-haze-1920.jpg"), os.path.join(IMG, "bg-haze-1920.jpg")),
]:
    shutil.copyfile(src, dst)

# 5) Pattern: eight-point star tile, soft gold
pattern = '''<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
<g fill="none" stroke="#c9ab5f" stroke-width="1.4" stroke-opacity=".34" stroke-linejoin="round" stroke-linecap="round">
<path d="M60 6 L73.5 31 L103 23 L95 52.5 L120 66 L95 79.5 L103 109 L73.5 101 L60 126 L46.5 101 L17 109 L25 79.5 L0 66 L25 52.5 L17 23 L46.5 31 Z" transform="translate(0 -6)"/>
<rect x="31" y="31" width="58" height="58" transform="rotate(45 60 60)"/>
<rect x="33.5" y="33.5" width="53" height="53"/>
<circle cx="60" cy="60" r="17"/>
<circle cx="0" cy="0" r="9"/><circle cx="120" cy="0" r="9"/><circle cx="0" cy="120" r="9"/><circle cx="120" cy="120" r="9"/>
</g></svg>'''
open(os.path.join(IMG, "pattern-stars.svg"), "w", encoding="utf-8").write(pattern)

# 6) App icons
def make_icon(size, maskable=False, name="icon.png"):
    scale = 3
    S = size * scale
    canvas = Image.new("RGB", (S, S), "#006843")
    d = ImageDraw.Draw(canvas)
    # soft radial glow
    glow = Image.new("RGB", (S, S), "#006843")
    gd = ImageDraw.Draw(glow)
    for r in range(int(S * 0.7), 0, -max(1, S // 160)):
        t = 1 - r / (S * 0.7)
        col = (int(0 + 0 * t), int(104 + 45 * t), int(67 + 34 * t))
        gd.ellipse([S * 0.18 - r, S * 0.1 - r, S * 0.18 + r, S * 0.1 + r], fill=col)
    canvas = glow
    # gold inner frame
    inset = int(S * (0.11 if maskable else 0.06))
    d.rectangle([inset, inset, S - inset, S - inset], outline="#c9ab5f", width=max(2, int(S * 0.012)))
    logo = Image.open(os.path.join(IMG, "logo-white.png")).convert("RGBA")
    target = int(S * (0.46 if maskable else 0.58))
    logo.thumbnail((target, target), Image.LANCZOS)
    pos = ((S - logo.width) // 2, (S - logo.height) // 2)
    canvas.paste(logo, pos, logo)
    canvas = canvas.resize((size, size), Image.LANCZOS)
    canvas.save(os.path.join(IMG, name))

make_icon(192, False, "icon-192.png")
make_icon(512, False, "icon-512.png")
make_icon(512, True, "icon-maskable-512.png")
Image.open(os.path.join(IMG, "icon-192.png")).save(os.path.join(SITE, "favicon.ico"), sizes=[(32, 32), (48, 48)])
print("assets done")

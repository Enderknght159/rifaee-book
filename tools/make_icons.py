# -*- coding: utf-8 -*-
"""Generate Android launcher icons from site icon into android/res/mipmap-*."""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(os.path.join(ROOT, "site", "assets", "img", "icon-512.png")).convert("RGBA")
sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, px in sizes.items():
    out_dir = os.path.join(ROOT, "android", "res", "mipmap-" + d)
    os.makedirs(out_dir, exist_ok=True)
    src.resize((px, px), Image.LANCZOS).save(os.path.join(out_dir, "ic_launcher.png"))
print("icons done")

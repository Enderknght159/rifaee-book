# -*- coding: utf-8 -*-
"""Copy an APK and add classes.dex at its root while preserving each entry's
compression method (resources.arsc must stay STORED/uncompressed for Android 11+)."""
import sys, zipfile, os

src, dex, out = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(src, "r") as zin, zipfile.ZipFile(out, "w") as zout:
    for item in zin.infolist():
        if item.filename == "classes.dex":
            continue
        data = zin.read(item.filename)
        zi = zipfile.ZipInfo(item.filename, date_time=item.date_time)
        zi.compress_type = item.compress_type  # preserve STORED vs DEFLATED
        zi.external_attr = item.external_attr
        zi.flag_bits = item.flag_bits
        zout.writestr(zi, data)
    # classes.dex: store uncompressed (smaller startup cost, valid either way)
    zi = zipfile.ZipInfo("classes.dex", date_time=(2026, 1, 1, 0, 0, 0))
    zi.compress_type = zipfile.ZIP_STORED
    zi.external_attr = 0o644 << 16
    with open(dex, "rb") as f:
        zout.writestr(zi, f.read())
print("dex added:", os.path.getsize(out))

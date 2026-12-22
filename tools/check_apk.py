# -*- coding: utf-8 -*-
import zipfile, os, datetime, sys
p = sys.argv[1] if len(sys.argv) > 1 else "dist/Al-Awrad-Al-Mukhtara-1.0.apk"
print("apk mtime", datetime.datetime.fromtimestamp(os.path.getmtime(p)), os.path.getsize(p))
z = zipfile.ZipFile(p)
names = z.namelist()
print("entries", len(names), "dex", [n for n in names if n.endswith(".dex")])
for n in ["AndroidManifest.xml", "assets/www/index.html", "assets/www/assets/js/text-data.js", "assets/www/assets/js/app.js",
          "assets/www/assets/js/text.js", "assets/www/assets/css/app.css", "assets/www/assets/fonts/Amiri-Regular-ar.woff2",
          "res/mipmap-xxxhdpi/ic_launcher.png"]:
    print(n, z.getinfo(n).file_size if n in names else "MISSING")
html = z.read("assets/www/index.html").decode("utf-8")
css = z.read("assets/www/assets/css/app.css").decode("utf-8")
print("has fontCtl:", "fontCtl" in html, "| has searchResults:", "searchResults" in html, "| css search-hit:", ".search-hit" in css, "| css fontctl:", ".fontctl" in css)
td = z.read("assets/www/assets/js/text-data.js").decode("utf-8")
print("text-data bytes:", len(td.encode("utf-8")), "| LRI count:", td.count("\u2066"))
print("pages entries:", sum(1 for n in names if n.startswith("assets/www/pages/")))
print("dev files:", [n for n in names if "_audit" in n or "_paren" in n or "_typeset" in n or "_tmp" in n])

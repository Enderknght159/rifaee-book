# -*- coding: utf-8 -*-
"""Validate transcribed page JSON files and report coverage."""
import json, os, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES_DIR = os.path.join(ROOT, "transcribe", "pages")
REQUIRED = list(range(3, 98)) + list(range(99, 153))
TYPES = {"heading", "prose", "verse", "quran", "hadith", "dua", "dhikr", "quote", "note", "tocrow", "ornament"}

def validate_page(path, pdf):
    errs = []
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
    except Exception as e:
        return ["JSON error: %s" % e], None
    if d.get("pdf") != pdf:
        errs.append("pdf=%r expected %d" % (d.get("pdf"), pdf))
    blocks = d.get("blocks")
    if not isinstance(blocks, list):
        return errs + ["blocks not list"], d
    for i, b in enumerate(blocks):
        if not isinstance(b, dict):
            errs.append("block %d not object" % i); continue
        t = b.get("type")
        if t not in TYPES:
            errs.append("block %d bad type %r" % (i, t)); continue
        if t == "verse":
            if not isinstance(b.get("sadr"), str) or not isinstance(b.get("ajz"), str):
                errs.append("verse %d needs sadr/ajz strings" % i)
            elif not b["sadr"].strip():
                errs.append("verse %d empty sadr" % i)
        elif t == "tocrow":
            if not isinstance(b.get("title"), str) or not b.get("title").strip():
                errs.append("tocrow %d missing title" % i)
        elif t == "ornament":
            pass
        else:
            if not isinstance(b.get("text"), str) or not b["text"].strip():
                errs.append("block %d (%s) missing text" % (i, t))
        for k in ("text", "sadr", "ajz", "title"):
            if isinstance(b.get(k), str) and ("<" in b[k] and ">" in b[k]):
                errs.append("block %d contains angle brackets (possible HTML)" % i)
    return errs, d

def main():
    only = None
    if len(sys.argv) > 1:
        only = [int(x) for x in sys.argv[1].split(",")]
    pages = only if only else REQUIRED
    missing, bad = [], {}
    stats = {}
    for p in pages:
        path = os.path.join(PAGES_DIR, "p%03d.json" % p)
        if not os.path.exists(path):
            missing.append(p); continue
        errs, d = validate_page(path, p)
        if errs: bad[p] = errs
        if d:
            for b in d.get("blocks", []):
                t = b.get("type", "?") if isinstance(b, dict) else "?"
                stats[t] = stats.get(t, 0) + 1
    print("pages expected:", len(pages), "present:", len(pages) - len(missing), "missing:", len(missing))
    if missing: print("MISSING:", ",".join(map(str, missing)))
    print("invalid:", len(bad))
    for p, e in list(bad.items())[:40]:
        print(" p%03d: %s" % (p, "; ".join(e[:4])))
    print("block stats:", json.dumps(stats, ensure_ascii=False, sort_keys=True))
    return 1 if (missing or bad) else 0

if __name__ == "__main__":
    sys.exit(main())

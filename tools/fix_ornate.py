# -*- coding: utf-8 -*-
"""Normalize ornate Quranic brackets ﴿ ﴾ in transcribed page JSON files."""
import json, glob

OPEN = "\ufd3f"  # ﴿
CLOSE = "\ufd3e"  # ﴾

def norm_ornate(s):
    total = s.count(OPEN) + s.count(CLOSE)
    if total < 2:
        return s
    res = []
    stack = 0
    for ch in s:
        if ch == OPEN:
            if stack > 0:
                res.append(CLOSE); stack -= 1
            else:
                res.append(OPEN); stack += 1
        elif ch == CLOSE:
            if stack > 0:
                res.append(CLOSE); stack -= 1
            else:
                res.append(OPEN); stack += 1
        else:
            res.append(ch)
    return "".join(res)

changed = 0
for f in sorted(glob.glob("transcribe/pages/p*.json")):
    d = json.load(open(f, encoding="utf-8"))
    dirty = False
    for b in d.get("blocks", []):
        for k in ("text", "sadr", "ajz", "title"):
            v = b.get(k)
            if isinstance(v, str):
                nv = norm_ornate(v)
                if nv != v:
                    b[k] = nv; dirty = True; changed += 1
    if dirty:
        json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ornate fields normalized:", changed)

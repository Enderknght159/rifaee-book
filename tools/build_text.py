# -*- coding: utf-8 -*-
"""Build site/assets/js/text-data.js from transcribe/pages/pNNN.json."""
import json, os, sys, time, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "transcribe", "pages")
OUT = os.path.join(ROOT, "site", "assets", "js", "text-data.js")
REQUIRED = list(range(3, 98)) + list(range(99, 153))
TYPES = {"heading", "prose", "verse", "quran", "hadith", "dua", "dhikr", "quote", "note", "tocrow", "ornament"}

def isolate_parens(s):
    """عزل كل مجموعة بين قوسين ( ) أو [ ] في مقطع LTR مستقل (LRI U+2066 … PDI U+2069)
    حتى تُعرض الأقواس كما في المطبوع: الفتحة على يسار المجموعة والإغلاقة على يمينها،
    بدل انقلابها في السياق العربي (RTL). المحرفان بعرض صفر فلا يؤثران في المدّ أو القصّ."""
    if not isinstance(s, str) or ("(" not in s and "[" not in s):
        return s
    pairs = {"(": ")", "[": "]"}
    out = []
    i, n = 0, len(s)
    while i < n:
        ch = s[i]
        if ch in pairs:
            close = pairs[ch]
            depth = 1
            j = i + 1
            while j < n and depth > 0:
                if s[j] == ch:
                    depth += 1
                elif s[j] == close:
                    depth -= 1
                j += 1
            if depth == 0:
                inner = isolate_parens(s[i + 1:j - 1])
                out.append("\u2066" + ch + inner + close + "\u2069")
                i = j
                continue
        out.append(ch)
        i += 1
    return "".join(out)

def clean_block(b):
    if not isinstance(b, dict):
        return None
    t = b.get("type")
    if t not in TYPES:
        if b.get("text"):
            t = "prose"
        else:
            return None
    out = {"type": t}
    if t == "verse":
        sadr = (b.get("sadr") or "").strip()
        ajz = (b.get("ajz") or "").strip()
        if not sadr and not ajz:
            return None
        out["sadr"] = isolate_parens(sadr)
        out["ajz"] = isolate_parens(ajz)
        return out
    if t == "ornament":
        return out
    if t == "heading":
        try:
            out["level"] = max(1, min(3, int(b.get("level", 1))))
        except Exception:
            out["level"] = 1
        out["text"] = isolate_parens((b.get("text") or "").strip())
        return out if out["text"] else None
    if t == "tocrow":
        title = (b.get("title") or b.get("text") or "").strip()
        page = b.get("page", "")
        if isinstance(page, (int, float)):
            page = str(int(page))
        page = (str(page) if page is not None else "").strip()
        if not title:
            return None
        out["title"] = isolate_parens(title)
        out["page"] = page
        return out
    text = re.sub(r"^[\s*•·\-–—]+", "", (b.get("text") or "")).strip()
    if not text:
        return None
    out["text"] = isolate_parens(text)
    for k in ("ref", "repeat"):
        if b.get(k):
            out[k] = isolate_parens(str(b[k]).strip())
    return out

def main():
    pages = {}
    missing = []
    total_blocks = 0
    for p in REQUIRED:
        path = os.path.join(SRC, "p%03d.json" % p)
        if not os.path.exists(path):
            missing.append(p)
            continue
        try:
            with open(path, encoding="utf-8-sig") as f:
                d = json.load(f)
        except Exception as e:
            print("BAD JSON p%03d: %s" % (p, e))
            missing.append(p)
            continue
        blocks = []
        for b in d.get("blocks", []) or []:
            cb = clean_block(b)
            if cb:
                blocks.append(cb)
        printed = d.get("printed")
        if isinstance(printed, (int, float)):
            printed = str(int(printed))
        pages[str(p)] = {"pdf": p, "printed": printed, "blocks": blocks}
        total_blocks += len(blocks)
    payload = {"generated": time.strftime("%Y-%m-%d"), "pages": pages}
    js = ("/* نصوص الكتاب المفرّغة — يُولّد آليًا بواسطة tools/build_text.py من transcribe/pages */\n"
          "window.RIFAE_TEXT = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("pages:", len(pages), "blocks:", total_blocks, "missing:", len(missing), "bytes:", len(js.encode("utf-8")))
    if missing:
        print("MISSING:", ",".join(map(str, missing)))

if __name__ == "__main__":
    main()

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

FN_START_RE = re.compile(r"^\u2066\(([\u0660-\u0669]{1,2})\)\u2069[\s\.\-–—:،]*")
FN_MARK_RE = re.compile(r"\u2066\(([\u0660-\u0669])\)\u2069")

def norm_key(s):
    s = re.sub(r"[\u064B-\u0652\u0670\u0640\u2066-\u2069]", "", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "ء").replace("ئ", "ء")
    return re.sub(r"\s+", " ", s).strip()

def parse_entries_from_datajs():
    s = open(os.path.join(ROOT, "site", "assets", "js", "data.js"), encoding="utf-8").read()
    ents = []
    pat = re.compile(r'\{ id: "([^"]+)", book: "([^"]+)", title: "([^"]+)", pdf: (\d+), print: (null|\d+), toc: (true|false), kind: "([^"]+)"')
    for m in pat.finditer(s):
        ents.append({"id": m.group(1), "book": m.group(2), "title": m.group(3), "pdf": int(m.group(4)),
                     "print": None if m.group(5) == "null" else int(m.group(5)),
                     "toc": m.group(6) == "true", "kind": m.group(7)})
    return ents

def short_title(t):
    base = t.split(":")[0].strip()
    return base if len(base) >= 4 else t

def build_units(pages):
    """تقسيمة النص حسب الفهرس: كل باب/ورد/فصل/حزب/فهرس = وحدة نص واحدة تمتد عبر صفحات الكتاب."""
    ents = parse_entries_from_datajs()
    books = {"awrad": (3, 97), "bard": (99, 152)}
    fronts = {
        "awrad": {"id": "awrad-front", "book": "awrad", "title": "صفحة العنوان وحقوق الطبع", "short": "صفحة العنوان", "pdf": 3, "kind": "front"},
        "bard": {"id": "bard-front", "book": "bard", "title": "برد العليل — العنوان وحقوق الطبع", "short": "برد العليل", "pdf": 99, "kind": "front"},
    }
    units, warnings = [], []
    for book_id, (p0, p1) in books.items():
        flat = []
        for p in range(p0, p1 + 1):
            pg = pages.get(str(p))
            if not pg:
                continue
            for b in pg["blocks"]:
                bb = dict(b)
                bb["_p"] = p
                flat.append(bb)
        # لا وحدات لصفحات العنوان وحقوق الطبع: تظهر صورهما فقط في وضع «صفحة الأصل»
        starts = []
        for e in ents:
            if e["toc"] and e["book"] == book_id:
                starts.append({"id": e["id"], "book": book_id, "title": e["title"], "short": short_title(e["title"]),
                               "pdf": e["pdf"], "kind": e["kind"]})
        starts.sort(key=lambda u: u["pdf"])  # مستقر: ward3 ثم ward4
        cuts = []
        for idx, u in enumerate(starts):
            base = next((i for i, b in enumerate(flat) if b["_p"] >= u["pdf"]), None)
            if base is None:
                warnings.append("no blocks for unit " + u["id"]); cuts.append(None); continue
            if idx > 0 and starts[idx - 1]["pdf"] == u["pdf"]:
                key = norm_key(u["title"].split(":")[0])
                found = None
                i = cuts[-1] if cuts and cuts[-1] is not None else base
                while i < len(flat) and flat[i]["_p"] == u["pdf"]:
                    b = flat[i]
                    if b.get("type") == "heading" and key and key in norm_key(b.get("text", "")):
                        found = i; break
                    i += 1
                if found is None:
                    warnings.append("heading not found for unit %s on p%d" % (u["id"], u["pdf"]))
                    found = base
                cuts.append(found)
            else:
                cuts.append(base)
        for idx, u in enumerate(starts):
            if cuts[idx] is None:
                continue
            end = cuts[idx + 1] if idx + 1 < len(starts) and cuts[idx + 1] is not None else len(flat)
            blocks = flat[cuts[idx]:end]
            notes, kept = [], []
            for b in blocks:
                t = b.get("type")
                txt = b.get("text") or ""
                is_note = (t == "note") or (t in ("prose", "quran", "dua", "hadith", "quote") and FN_START_RE.match(txt))
                if is_note:
                    m = FN_START_RE.match(txt)
                    if m:
                        notes.append({"id": "%d-%s" % (b["_p"], m.group(1)), "n": m.group(1), "text": txt[m.end():].strip()})
                    elif notes and notes[-1].get("n"):
                        notes[-1]["text"] = (notes[-1]["text"] + " " + txt.strip()).strip()
                    else:
                        notes.append({"id": "x-%d-%d" % (b["_p"], len(notes)), "n": "", "text": txt.strip()})
                    continue
                kept.append(b)
            if u["id"] == "yasin":
                # سورة يس: دمج مقاطع الآيات في نصٍّ واحد متصل (بدل مستطيلات منفصلة لكل صفحة)
                # واستبعاد العبارة الزخرفية الهامشية التي ليست من السورة
                merged, buf = [], []
                def flush_yasin():
                    if buf:
                        merged.append({"type": "quran", "text": " ".join((x.get("text") or "").strip() for x in buf), "_p": buf[0]["_p"]})
                        buf.clear()
                for b in kept:
                    if b.get("type") == "quran":
                        buf.append(b)
                    elif b.get("type") == "prose" and len((b.get("text") or "").strip()) < 40:
                        continue
                    else:
                        flush_yasin()
                        merged.append(b)
                flush_yasin()
                kept = merged
            if not kept:
                warnings.append("empty unit " + u["id"]); continue
            units.append({
                "id": u["id"], "book": u["book"], "title": u["title"], "short": u.get("short") or u["title"],
                "kind": u.get("kind", "chapter"),
                "startPdf": kept[0]["_p"], "endPdf": kept[-1]["_p"],
                "blocks": kept, "notes": notes
            })
    # مرجع كل علامة حاشية (صفحة-رقم) → الوحدة التي وردت فيها
    marker_owner = {}
    for ui, unit in enumerate(units):
        for b in unit["blocks"]:
            for k in ("text", "sadr", "ajz", "title"):
                v = b.get(k)
                if not isinstance(v, str):
                    continue
                for mm in FN_MARK_RE.finditer(v):
                    marker_owner.setdefault("%d-%s" % (b["_p"], mm.group(1)), ui)
    # نقل الحاشية إلى الوحدة التي تحمل علامتها إن كانت في وحدة أخرى من الصفحة نفسها (مثل الورد الثالث/الرابع ص٢٠)
    for ui, unit in enumerate(units):
        kept_notes = []
        for nt in unit["notes"]:
            owner = marker_owner.get(nt["id"])
            if owner is not None and owner != ui and nt["id"] not in [x["id"] for x in units[owner]["notes"]]:
                units[owner]["notes"].append(nt)
            else:
                kept_notes.append(nt)
        unit["notes"] = kept_notes
    # إحصاء المراجع والحواشي غير المرتبطة بعلامة
    referenced_total = 0
    orphan_total = 0
    for unit in units:
        note_ids = set(x["id"] for x in unit["notes"] if x.get("n"))
        referenced = set()
        for b in unit["blocks"]:
            for k in ("text", "sadr", "ajz", "title"):
                v = b.get(k)
                if not isinstance(v, str):
                    continue
                for mm in FN_MARK_RE.finditer(v):
                    key = "%d-%s" % (b["_p"], mm.group(1))
                    referenced.add(key)
                    if key not in note_ids:
                        warnings.append("missing note %s (unit %s)" % (key, unit["id"]))
        referenced_total += len(note_ids & referenced)
        orphan_total += len(note_ids - referenced)
    print("notes: total=%d referenced=%d orphan=%d" % (sum(len(u["notes"]) for u in units), referenced_total, orphan_total))
    return units, warnings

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
    units, warnings = build_units(pages)
    payload = {"generated": time.strftime("%Y-%m-%d"), "pages": pages, "units": units}
    js = ("/* نصوص الكتاب المفرّغة — يُولّد آليًا بواسطة tools/build_text.py من transcribe/pages */\n"
          "window.RIFAE_TEXT = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("pages:", len(pages), "blocks:", total_blocks, "missing:", len(missing), "units:", len(units), "bytes:", len(js.encode("utf-8")))
    if missing:
        print("MISSING:", ",".join(map(str, missing)))
    if warnings:
        print("UNIT WARNINGS (%d):" % len(warnings))
        for w in warnings[:40]:
            print("  -", w)
    for u in units:
        print("  unit %-24s p%-3d-%-3d blocks=%-3d notes=%-2d %s" % (u["id"], u["startPdf"], u["endPdf"], len(u["blocks"]), len(u["notes"]), u["title"][:38]))

if __name__ == "__main__":
    main()

# -*- coding: utf-8 -*-
import json, glob, re, sys
from collections import Counter

PAIRS = {"(": ")", "[": "]", "{": "}", "«": "»", "﴿": "﴾"}
counts = Counter()
issues = []
refs_paren = []
nested = []
for f in sorted(glob.glob("transcribe/pages/p*.json")):
    d = json.load(open(f, encoding="utf-8"))
    p = d["pdf"]
    for i, b in enumerate(d["blocks"]):
        for k in ("text", "sadr", "ajz", "title", "ref", "repeat"):
            v = b.get(k)
            if not isinstance(v, str):
                continue
            for ch in v:
                if ch in PAIRS or ch in PAIRS.values():
                    counts[ch] += 1
            # balance check per bracket type using a stack
            stack = []
            for ch in v:
                if ch in PAIRS:
                    stack.append(ch)
                elif ch in PAIRS.values():
                    if not stack or PAIRS[stack[-1]] != ch:
                        issues.append((p, i, k, "mismatch " + ch, v[:90])); break
                    stack.pop()
            else:
                if stack:
                    issues.append((p, i, k, "unclosed " + stack[-1], v[:90]))
            if k == "ref" and ("(" in v or "[" in v or "«" in v):
                refs_paren.append((p, i, v))
            if "(" in v and re.search(r"\([^()]*\(", v):
                nested.append((p, i, k, v[:80]))
print("counts:", dict(counts))
print("balance issues:", len(issues))
for x in issues[:12]: print("  ", x)
print("refs with brackets:", len(refs_paren), refs_paren[:8])
print("blocks with nested parens:", len(nested))
for x in nested[:10]: print("  ", x)

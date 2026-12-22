/* محرّك عرض النصوص وتنسيقها لكتاب «الأوراد المختارة» ويليه «برد العليل»
   - الشعر: كل شطر في سطر، ويُمدّ بالكشيدة (التطويل) حتى تتساوى حافتا الشطرين
     وتنطبقا على عرض العمود، مع خط أفقي خفيف بين كل بيتين.
   - النثر: محاذاة الجانبين، وآخر سطر من الفقرة إلى جهة البداية (اليمين).
   - الدعاء والقرآن والأذكار: أنماط خاصة مع الحفاظ على المحاذاة. */
(function () {
  "use strict";

  var KASHIDA = "\u0640";
  var MAX_PER_GAP = 6;
  var LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  var MARK_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u200C\u200D]/;
  /* الحروف التي تتصل بما بعدها */
  var CONNECT_FWD = "بتثنيهكلمعغفقشصضطظجحخسئىپچژگک";
  var LAM_ALEF = "اأإآٱ";
  /* سياق الصفحة الحالية أثناء البناء (لربط رقم الحاشية بصفحته المصدر) */
  var curPage = 0, basePage = 0, referencedFn = null;

  function isLetter(ch) { return LETTER_RE.test(ch); }
  function connects(ch) { return CONNECT_FWD.indexOf(ch) >= 0; }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; }); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function escHTML(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* عنصر نصّي تُحوَّل فيه أرقام الحاشية (١) إلى مراجع صغيرة مرتفعة */
  function elHTML(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    e.innerHTML = fnHTML(text);
    return e;
  }

  /* ------------------------------------------------------------------ */
  /* تقطيع النص إلى مقاطع (حرف + حركاته) وتحديد مواضع الكشيدة            */
  /* ------------------------------------------------------------------ */
  function tokenize(text) {
    var tokens = [];
    var i = 0, n = text.length;
    while (i < n) {
      var ch = text[i];
      if (isLetter(ch)) {
        var j = i + 1;
        while (j < n && MARK_RE.test(text[j])) j++;
        tokens.push({ text: text.slice(i, j), base: ch, letter: true, cand: -1 });
        i = j;
      } else {
        tokens.push({ text: ch, base: ch, letter: false, cand: -1 });
        i++;
      }
    }
    // مواضع المدّ: بين حرفين متصلين داخل الكلمة
    var count = 0;
    for (var k = 0; k < tokens.length - 1; k++) {
      var a = tokens[k], b = tokens[k + 1];
      if (!a.letter || !b.letter) continue;
      if (!connects(a.base)) continue;
      if (a.base === "ل" && LAM_ALEF.indexOf(b.base) >= 0) continue;
      a.cand = count++;
    }
    markFootnotes(tokens);
    return { tokens: tokens, count: count };
  }

  /* أرقام الحاشية: مجموعة بين قوسين تحوي رقمًا واحدًا فقط مثل (١) أو (٣) — أولوية أولى
     في التنسيق قبل أي نمط آخر: تُغلَّف بـ <span class="fn"> فتُعرض أصغر من النص ومرتفعة. */
  var DIGIT_CHAR_RE = /[\u0660-\u0669]|[0-9]/;
  function markFootnotes(tokens) {
    var n = tokens.length;
    for (var i = 0; i < n; i++) {
      var j = i, hasL = false;
      if (tokens[j].text === "\u2066") { hasL = true; j++; }
      if (j >= n || tokens[j].text !== "(") continue;
      j++;
      if (j >= n || tokens[j].text.length !== 1 || !DIGIT_CHAR_RE.test(tokens[j].text)) continue;
      var fnDigit = tokens[j].text;
      j++;
      if (j >= n || tokens[j].text !== ")") continue;
      j++;
      if (hasL && j < n && tokens[j].text === "\u2069") j++;
      for (var k = i; k < j; k++) tokens[k].fn = (k === i ? "open" : (k === j - 1 ? "close" : "in"));
      tokens[i].fnDigit = fnDigit;
      i = j - 1;
    }
  }
  function fnHTML(text) {
    var tok = tokenize(String(text == null ? "" : text));
    var zero = [];
    for (var i = 0; i < tok.count; i++) zero.push(0);
    return applyCounts(tok.tokens, zero);
  }

  function balanceCounts(K, m) {
    var base = Math.floor(K / m), rem = K % m;
    var c = new Array(m);
    for (var i = 0; i < m; i++) c[i] = base;
    for (var r = 0; r < rem; r++) {
      var idx = Math.floor((r + 0.5) * m / rem);
      if (idx > m - 1) idx = m - 1;
      c[idx]++;
    }
    return c;
  }

  function applyCounts(tokens, counts) {
    var out = "";
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t.fn === "open") {
        var fid = curPage + "-" + t.fnDigit;
        if (referencedFn) referencedFn[fid] = true;
        out += '<span class="fn" data-fn="' + fid + '" role="button" tabindex="0" aria-label="حاشية (' + t.fnDigit + ')">';
      }
      out += escHTML(t.text);
      var c = t.cand;
      if (c >= 0 && counts[c] > 0) out += new Array(counts[c] + 1).join(KASHIDA);
      if (t.fn === "close") out += "</span>";
    }
    return out;
  }

  /* قياس عرض نص داخل الشطر (يُعيد العرض بالبكسل) — textContent أسرع عندما لا توجد حواشٍ */
  function measure(fit, html) {
    if (html.indexOf("<span") < 0) fit.textContent = html;
    else fit.innerHTML = html;
    return fit.getBoundingClientRect().width;
  }

  /* مدّ شطر واحد ليطابق العرض الهدف. القياس يتم في عنصر قياس منفصل خارج التدفّق
     (حتى لا يُعاد تخطيط الصفحة كلها مع كل تجربة كشيدة). يُعيد { width, ok } */
  function stretchHemi(fit, text, targetW, ms) {
    curPage = +fit.dataset.page || curPage;
    ms.dataset.page = fit.dataset.page || "";
    ms.style.wordSpacing = "";
    var natural = measure(ms, fnHTML(text));
    var tok = tokenize(text);
    var m = tok.count;
    if (natural >= targetW - 0.5) {
      // أطول من الهدف أو مساوٍ له: لا مدّ
      var wsA = "";
      if (natural > targetW + 0.5) {
        // احتياط: ضغط بسيط جدًا بمباعدة الكلمات إن أمكن (بحد أقصى ضئيل حتى لا تتقارب الكلمات)
        var sp = (text.match(/ /g) || []).length;
        if (sp > 0) wsA = Math.max(-2, (targetW - natural) / sp) + "px";
      }
      ms.style.wordSpacing = wsA;
      fit.innerHTML = fnHTML(text);
      fit.style.wordSpacing = wsA;
      return { width: wsA ? natural + (targetW - natural) : natural, ok: natural <= targetW + 1 };
    }
    if (m === 0) {
      // لا توجد حروف قابلة للمدّ: مباعدة الكلمات
      var spaces = (text.match(/ /g) || []).length;
      var ws0 = 0;
      if (spaces > 0) ws0 = (targetW - natural) / spaces;
      fit.innerHTML = fnHTML(text);
      fit.style.wordSpacing = ws0 ? ws0 + "px" : "";
      var w0 = ws0 ? measure(ms, fnHTML(text)) : natural;
      return { width: w0, ok: w0 >= targetW - 1, ws: ws0 };
    }

    // بحث ثنائي عن عدد الكشيدات الكلي K الذي يقترب من الهدف
    var maxK = m * MAX_PER_GAP;
    var lo = 0, hi = maxK;
    var bestK = 0, bestD = targetW - natural;
    var guard = 0;
    while (lo <= hi && guard++ < 40) {
      var mid = (lo + hi) >> 1;
      var w = measure(ms, applyCounts(tok.tokens, balanceCounts(mid, m)));
      var d = targetW - w;
      if (Math.abs(d) < Math.abs(bestD)) { bestD = d; bestK = mid; }
      if (d > 0.05) lo = mid + 1;
      else if (d < -0.05) hi = mid - 1;
      else break;
    }
    // تحسين موضعي سريع: نجرّب مواضع مرشّحة قليلة فقط (كل ما تبقّى يُضبط بمباعدة كلمات غير محسوسة)
    var counts = balanceCounts(bestK, m);
    var bestW = measure(ms, applyCounts(tok.tokens, counts));
    var residual0 = Math.abs(targetW - bestW);
    var maxIter = residual0 > 6 ? 4 : (residual0 > 1.2 ? 2 : 0);
    var step = Math.max(1, Math.floor(m / 6));
    for (var iter = 0; iter < maxIter && Math.abs(targetW - bestW) > 1.2; iter++) {
      var dir = bestW < targetW ? 1 : -1;
      var cand = null, candW = bestW, candDiff = Math.abs(targetW - bestW);
      for (var j = iter % step; j < m; j += step) {
        if (dir < 0 && counts[j] <= 0) continue;
        if (dir > 0 && counts[j] >= MAX_PER_GAP) continue;
        counts[j] += dir;
        var wj = measure(ms, applyCounts(tok.tokens, counts));
        counts[j] -= dir;
        var dj = Math.abs(targetW - wj);
        if (dj < candDiff - 0.05) { candDiff = dj; candW = wj; cand = j; }
      }
      if (cand == null) break;
      counts[cand] += dir;
      bestW = candW;
    }
    var finalHTML = applyCounts(tok.tokens, counts);

    // ضبط دقيق أخير (أجزاء البكسل المتبقية بعد الكشيدة) بمباعدة الكلمات ضبطًا غير محسوس
    var residual = targetW - bestW;
    var ws = 0;
    if (Math.abs(residual) > 0.12) {
      var spCount = (text.match(/ /g) || []).length;
      if (spCount > 0) {
        ws = residual / spCount;
        ms.style.wordSpacing = ws + "px";
        bestW = measure(ms, finalHTML);
      }
    }
    fit.innerHTML = finalHTML;
    fit.style.wordSpacing = ws ? ws + "px" : "";
    var limited = (bestK >= maxK - 1) && (targetW - bestW > 1.5);
    return { width: bestW, ok: residual <= 1.2, ws: ws, limited: limited };
  }

  /* ضبط كل أبيات الصفحة */
  function justifyVerses(root) {
    var groups = root.querySelectorAll(".tx-verses");
    Array.prototype.forEach.call(groups, function (group) {
      var bayts = Array.prototype.slice.call(group.querySelectorAll(".tx-bayt"));
      if (!bayts.length) return;

      // عنصر قياس منفصل خارج التدفّق: قياس سريع لا يعيد تخطيط الصفحة مع كل تجربة
      var ms = group.querySelector(".tx-measure");
      if (!ms) {
        ms = document.createElement("span");
        ms.className = "tx-fit tx-measure";
        ms.setAttribute("aria-hidden", "true");
        ms.setAttribute("dir", "rtl");
        group.appendChild(ms);
      }
      ms.style.wordSpacing = "";

      // إعادة الضبط: العرض الكامل وحجم الخط الأساسي
      group.style.fontSize = "";
      bayts.forEach(function (b) {
        b.style.width = "";
        b.classList.remove("is-pair");
        var hs = b.querySelectorAll(".tx-hemi");
        Array.prototype.forEach.call(hs, function (h) { h.style.wordSpacing = ""; });
        var fs = b.querySelectorAll(".tx-fit");
        Array.prototype.forEach.call(fs, function (f) { curPage = +f.dataset.page || 0; f.innerHTML = fnHTML(f.dataset.text || ""); f.style.wordSpacing = ""; });
      });

      var baseFont = parseFloat(window.getComputedStyle(group).fontSize) || 20;
      var containerW = bayts[0].getBoundingClientRect().width;
      if (!containerW) return;

      // 1) تصغير حجم المجموعة إن كانت أطول الأشطر أوسع من العمود
      var maxNatural = 0;
      bayts.forEach(function (b) {
        var fs = b.querySelectorAll(".tx-fit");
        Array.prototype.forEach.call(fs, function (f) {
          curPage = +f.dataset.page || 0;
          ms.dataset.page = f.dataset.page || "";
          var w = measure(ms, fnHTML(f.dataset.text || ""));
          if (w > maxNatural) maxNatural = w;
        });
      });
      if (maxNatural > containerW) {
        var scale = containerW / maxNatural;
        var newSize = Math.max(baseFont * scale * 0.995, 13);
        group.style.fontSize = newSize + "px";
      }

      // 2) عرض عمود الشعر: عمود واحد تتساوى فيه حافتا كل بيت مع حافتي بقية الأبيات،
      //    ويُمدّ بالكشيدة مدًّا معتدلًا (نحو ٣٠٪ فوق الطبيعي) بدل شده إلى كامل عرض الورقة.
      var maxHigh = 0;
      var pairs = [];
      bayts.forEach(function (b) {
        var s = b.querySelector(".tx-hemi--sadr .tx-fit");
        var a = b.querySelector(".tx-hemi--ajz .tx-fit");
        if (!s) return;
        var wS = s.getBoundingClientRect().width;
        if (!a) { pairs.push({ b: b, s: s, a: null, wS: wS, wA: 0 }); return; }
        var wA = a.getBoundingClientRect().width;
        var high = Math.max(wS, wA);
        if (high > maxHigh) maxHigh = high;
        pairs.push({ b: b, s: s, a: a, wS: wS, wA: wA });
      });
      if (!pairs.length) return;
      // مدّ معتدل: 10٪ فقط فوق أطول شطر (الباقي كشيدة قليلة توزَّع على المواضع)
      var T = Math.min(containerW, Math.max(maxHigh * 1.1, containerW * 0.56, maxHigh + 5));

      // 3) مدّ الأشطر إلى عرض العمود T
      pairs.forEach(function (p) {
        var b = p.b;
        b.style.width = T + "px";
        b.style.marginInline = "auto";
        b.classList.add("is-col");
        if (!p.a) return; // شطر مفرد: يبقى في عموده بلا مدّ
        curPage = +p.s.dataset.page || curPage;
        ms.dataset.page = p.s.dataset.page || "";
        var natS = measurePlain(ms, p.s.dataset.text);
        var natA = measurePlain(ms, p.a.dataset.text, p.a.dataset.page);
        var naturalHigh = Math.max(natS, natA);
        var r1 = stretchHemi(p.s, p.s.dataset.text, T, ms);
        var r2 = stretchHemi(p.a, p.a.dataset.text, T, ms);
        // إن كان البيت قصيرًا أو نفدت مواضع الكشيدة (فسيحتاج مباعدة كلمات محسوسة)،
        // نوافق بين شطريه على عرضهما الطبيعي مع بقاء توسيطه في العمود
        if ((r1.limited || r2.limited || r1.ws > 1 || r2.ws > 1) && naturalHigh < T - 2) {
          p.b.classList.add("is-pair");
          p.b.style.width = naturalHigh + "px";
          stretchHemi(p.s, p.s.dataset.text, naturalHigh, ms);
          stretchHemi(p.a, p.a.dataset.text, naturalHigh, ms);
        }
      });
    });
  }

  function measurePlain(ms, text, page) {
    if (page != null) { ms.dataset.page = page; curPage = +page || curPage; }
    else curPage = +ms.dataset.page || curPage;
    ms.style.wordSpacing = "";
    return measure(ms, fnHTML(text));
  }

  /* ------------------------------------------------------------------ */
  /* بناء عناصر الصفحة                                                   */
  /* ------------------------------------------------------------------ */
  function isBasmala(text) {
    var t = String(text || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").trim();
    return t.length <= 40 && /^بسم\s+الله/.test(t) && /الرحمن|الرحيم/.test(t);
  }

  function renderBlocks(root, blocks) {
    root.innerHTML = "";
    var i = 0, n = blocks.length;
    var prevKind = "";
    while (i < n) {
      var b = blocks[i] || {};
      var t = b.type;
      curPage = (b._p != null) ? +b._p : basePage;
      if (t === "verse") {
        // مجموعة أبيات متتالية
        var group = el("div", "tx-verses");
        while (i < n && blocks[i] && blocks[i].type === "verse") {
          var v = blocks[i];
          var bayt = el("div", "tx-bayt");
          var sadr = el("div", "tx-hemi tx-hemi--sadr");
          var fs = el("span", "tx-fit", v.sadr || "");
          fs.dataset.text = v.sadr || "";
          fs.dataset.page = String(curPage);
          fs.setAttribute("dir", "rtl");
          sadr.appendChild(fs);
          bayt.appendChild(sadr);
          if (v.ajz && String(v.ajz).trim()) {
            var ajz = el("div", "tx-hemi tx-hemi--ajz");
            var fa = el("span", "tx-fit", v.ajz);
            fa.dataset.text = v.ajz;
            fa.dataset.page = String(curPage);
            fa.setAttribute("dir", "rtl");
            ajz.appendChild(fa);
            bayt.appendChild(ajz);
          } else {
            bayt.classList.add("tx-bayt--single");
          }
          group.appendChild(bayt);
          i++;
        }
        root.appendChild(group);
        prevKind = "other";
        continue;
      }
      if (t === "heading" && isBasmala(b.text)) {
        // البسملة: سطر افتتاحي مميز بلا زخرفة عنوان ثقيلة
        root.appendChild(elHTML("p", "tx-basmala", b.text || ""));
        prevKind = "basmala";
      } else if (t === "heading") {
        var lvl = Math.max(1, Math.min(3, +b.level || 1));
        // عنوانان متتاليان بمستوى 1: الثاني عنوان فرعي حتى لا تتكرر الزخرفة والمستوى
        if (lvl === 1 && prevKind === "heading") lvl = 2;
        root.appendChild(elHTML("h3", "tx-heading tx-heading--" + lvl, b.text || ""));
        prevKind = "heading";
      } else if (t === "prose") {
        root.appendChild(elHTML("p", "tx-prose", b.text || ""));
      } else if (t === "quran") {
        // النص القرآني الطويل (كسورة يس) يُعرض نصًّا متصلًا بلا مستطيل
        var q = el("div", "tx-quran" + ((b.text || "").length > 500 ? " tx-quran--plain" : ""));
        q.appendChild(elHTML("p", "tx-quran__text", b.text || ""));
        if (b.ref) q.appendChild(el("span", "tx-quran__ref", b.ref));
        root.appendChild(q);
      } else if (t === "hadith") {
        var h = el("div", "tx-hadith");
        h.appendChild(elHTML("p", "tx-hadith__text", b.text || ""));
        if (b.ref) h.appendChild(el("span", "tx-hadith__ref", b.ref));
        root.appendChild(h);
      } else if (t === "dua") {
        var d = el("div", "tx-dua");
        d.appendChild(elHTML("p", "tx-dua__text", b.text || ""));
        root.appendChild(d);
      } else if (t === "dhikr") {
        var z = el("div", "tx-dhikr");
        z.appendChild(elHTML("p", "tx-dhikr__text", b.text || ""));
        if (b.repeat) z.appendChild(el("span", "tx-dhikr__repeat", b.repeat));
        root.appendChild(z);
      } else if (t === "quote") {
        root.appendChild(elHTML("blockquote", "tx-quote", b.text || ""));
      } else if (t === "note") {
        root.appendChild(el("p", "tx-note", b.text || ""));
      } else if (t === "tocrow") {
        var row = el("div", "tx-tocrow");
        row.appendChild(el("span", "tx-tocrow__title", b.title || ""));
        row.appendChild(el("span", "tx-tocrow__dots"));
        row.appendChild(el("span", "tx-tocrow__page", b.page != null ? String(b.page) : ""));
        root.appendChild(row);
      } else if (t === "ornament") {
        var orn = el("div", "tx-ornament");
        orn.setAttribute("aria-hidden", "true");
        orn.innerHTML = "<i></i><svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true'><path d='M12 1.5l2.6 6.4 6.9.5-5.3 4.4 1.7 6.7L12 15.8l-5.9 3.7 1.7-6.7L2.5 8.4l6.9-.5z' fill='currentColor'/></svg><i></i>";
        root.appendChild(orn);
      } else if (b.text) {
        root.appendChild(elHTML("p", "tx-prose", b.text));
      }
      if (t !== "heading") prevKind = "other";
      i++;
    }
  }

  /* نقطة الدخول: تعبئة حاوية الصفحة بمحتوى الصفحة */
  function render(container, page, opts) {
    opts = opts || {};
    if (!page || !Array.isArray(page.blocks) || !page.blocks.length) return false;
    container.innerHTML = "";
    var paper = el("article", "tx-paper");
    paper.setAttribute("dir", "rtl");
    paper.setAttribute("lang", "ar");
    paper.setAttribute("aria-label", opts.label || "نص الصفحة");
    var body = el("div", "tx-body");
    // الحواشي: تأتي جاهزة مع وحدة النص (page.notes)، أو تُستخرج من كتل note لصفحة مفردة
    var notes = Array.isArray(page.notes) ? page.notes.slice() : [];
    if (!notes.length && Array.isArray(page.blocks)) {
      var FN_START = /^\u2066\(([\u0660-\u0669]{1,2})\)\u2069[\s\.\-–—:،]*/;
      page.blocks.forEach(function (b) {
        if (b.type !== "note" || !b.text) return;
        var m = FN_START.exec(b.text);
        var pg = b._p != null ? +b._p : basePage;
        if (m) notes.push({ id: pg + "-" + m[1], n: m[1], text: b.text.slice(m[0].length).trim() });
        else if (notes.length && notes[notes.length - 1].n) notes[notes.length - 1].text += " " + b.text.trim();
        else notes.push({ id: "x-" + pg + "-" + notes.length, n: "", text: b.text.trim() });
      });
    }
    basePage = +page.pdf || 0;
    referencedFn = {};
    renderBlocks(body, page.blocks);
    paper.appendChild(body);
    // خاتمة الصفحة ورقمها المطبوع (أو نطاق الصفحات المطبوعة لوحدة النص)
    var foot = el("div", "tx-foot");
    var orn = el("span", "tx-foot__orn");
    orn.setAttribute("aria-hidden", "true");
    orn.innerHTML = "<i></i><b>✦</b><i></i>";
    foot.appendChild(orn);
    var pn = "";
    if (page.printed != null && String(page.printed).trim() !== "") pn = String(page.printed);
    else if (opts.printedLabel != null && String(opts.printedLabel).trim() !== "") pn = String(opts.printedLabel);
    if (pn) {
      var label = /[0-9]/.test(pn) ? ar(pn) : pn;
      foot.appendChild(el("span", "tx-foot__page", "ص " + label));
    }
    paper.appendChild(foot);
    container.appendChild(paper);

    // الانتظار قليلًا حتى تُطبَّق الأنماط ثم ضبط الأبيات
    justifyVerses(container);
    var refd = referencedFn || {};
    referencedFn = null;
    var orphans = notes.filter(function (nt) { return !refd[nt.id]; });
    if (orphans.length) {
      var nb = el("button", "tx-notesbtn", "الحواشي \u2066(" + ar(orphans.length) + ")\u2069");
      nb.type = "button";
      nb.setAttribute("data-open-notes", "1");
      nb.setAttribute("aria-label", "عرض حواشي هذا الموضع");
      foot.insertBefore(nb, foot.firstChild);
    }
    container._fnNotes = { notes: notes, orphans: orphans };
    // لا نعيد الضبط بعد اكتمال الخطوط إلا إذا لم تكن محمّلة بعد وقت البناء الأول
    if (document.fonts && document.fonts.status !== "loaded" && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (container.isConnected) justifyVerses(container);
      });
    }
    if (opts.afterLayout) opts.afterLayout(paper);
    return true;
  }

  function relayout(container) {
    if (!container) return;
    justifyVerses(container);
  }

  window.RIFAE_TYPESET = {
    render: render,
    relayout: relayout,
    justify: justifyVerses,
    getPage: function (pdf) {
      var T = window.RIFAE_TEXT;
      if (!T || !T.pages) return null;
      return T.pages[String(pdf)] || T.pages[pdf] || null;
    },
    hasPage: function (pdf) {
      var p = this.getPage(pdf);
      return !!(p && p.blocks && p.blocks.length);
    }
  };
})();

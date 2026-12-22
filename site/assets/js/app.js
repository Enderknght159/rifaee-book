/* الأوراد المختارة — منطق التطبيق */
(function () {
  "use strict";

  var D = window.RIFAE_DATA;
  if (!D) return;

  /* ------------------------------------------------------------------ */
  /* أدوات عامة                                                          */
  /* ------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }
  function toEnglishDigits(str) {
    return String(str)
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); });
  }
  function pad3(n) { return String(n).padStart(3, "0"); }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function icon(name, cls) {
    return '<svg class="icon' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }
  function normArabic(s) {
    return String(s || "")
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[ؤئ]/g, "ء")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }
  function prefersReduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ------------------------------------------------------------------ */
  /* التخزين المحلي                                                      */
  /* ------------------------------------------------------------------ */
  var PREFIX = "rifaee.v1.";
  function sget(key, fallback) {
    try {
      var raw = localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function sset(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) { /* تجاهل */ }
  }
  function sremove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch (e) { /* تجاهل */ }
  }

  function loadSettings() {
    var def = { theme: "original", saveLast: true, mode: "text", fontScale: 1 };
    var s = sget("settings", null);
    if (!s || typeof s !== "object") return def;
    var fs = parseFloat(s.fontScale);
    if (!isFinite(fs) || fs < 0.8 || fs > 2) fs = 1;
    return {
      theme: ["original", "warm", "dim"].indexOf(s.theme) >= 0 ? s.theme : def.theme,
      saveLast: s.saveLast !== false,
      mode: s.mode === "image" ? "image" : "text",
      fontScale: Math.round(fs * 10) / 10
    };
  }
  function loadBookmarks() {
    var b = sget("bookmarks", []);
    if (!Array.isArray(b)) return [];
    var seen = {};
    return b.filter(function (n) {
      n = +n;
      if (!isFinite(n) || n < 1 || n > D.totalPdfPages || seen[n]) return false;
      seen[n] = true;
      return true;
    });
  }
  function loadLastRead() {
    var lr = sget("lastRead", null);
    if (lr && typeof lr === "object" && +lr.pdf >= 1 && +lr.pdf <= D.totalPdfPages) {
      return { pdf: +lr.pdf, at: +lr.at || 0 };
    }
    return null;
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function loadDone() {
    var date = sget("doneDate", null);
    var list = sget("done", []);
    if (date !== todayKey() || !Array.isArray(list)) return [];
    return list.filter(function (n) { return n >= 1 && n <= 7; });
  }

  /* ------------------------------------------------------------------ */
  /* الحالة                                                              */
  /* ------------------------------------------------------------------ */
  var state = {
    currentMain: "home",
    lastMain: "home",
    restoreScrollAfterReader: false,
    scrollPositions: {},
    settings: loadSettings(),
    bookmarks: loadBookmarks(),
    lastRead: loadLastRead(),
    doneDate: todayKey(),
    done: loadDone(),
    selectedWird: null,
    reader: {
      open: false,
      page: 1,
      prevFocus: null,
      activeWird: null,
      loadToken: 0,
      touch: null,
      pinch: null,
      mode: "text"
    }
  };

  var VIEW_TITLES = {
    home: "الأوراد المختارة — جامع الشيخ عبد الكريم الرفاعي",
    awrad: "الأوراد السبعة — الأوراد المختارة",
    index: "الفهرس — الأوراد المختارة",
    saved: "محفوظاتي — الأوراد المختارة",
    about: "عن الكتاب — الأوراد المختارة"
  };

  /* ------------------------------------------------------------------ */
  /* مساعدات الكتاب                                                      */
  /* ------------------------------------------------------------------ */
  function bookForPage(pdf) {
    return pdf <= 98 ? D.books.awrad : D.books.bard;
  }
  function printedPage(pdf) {
    if (pdf >= 3 && pdf <= 97) return pdf - 2;
    if (pdf >= 99 && pdf <= 152) return pdf - 98;
    return null;
  }
  function pageLabel(pdf) {
    var p = printedPage(pdf);
    if (p != null) return "صفحة " + ar(p);
    if (pdf === 1) return "الغلاف";
    if (pdf === 2) return "وقف للمسجد";
    if (pdf === 98) return "صفحة فاصلة";
    if (pdf >= 153 && pdf <= 154) return "صفحة بيضاء";
    if (pdf === 155) return "الغلاف الخلفي";
    return "صفحة " + ar(pdf);
  }
  function sectionFor(pdf) {
    if (pdf <= 0) return { title: "الغلاف", book: "awrad" };
    if (pdf === 1) return { title: "الغلاف", book: "awrad" };
    if (pdf === 2) return { title: "وقف للمسجد", book: "awrad" };
    if (pdf === 20) return { title: "الورد الثالث والرابع", book: "awrad" };
    if (pdf === 98) return { title: "فاصل بين الكتابين", book: "awrad" };
    if (pdf === 153 || pdf === 154) return { title: "نهاية الكتاب", book: "bard" };
    if (pdf === 155) return { title: "الغلاف الخلفي", book: "bard" };
    var cur = null;
    for (var i = 0; i < D.entries.length; i++) {
      if (D.entries[i].pdf <= pdf) cur = D.entries[i];
    }
    return cur ? { title: cur.title, book: cur.book, entry: cur } : { title: "الغلاف", book: "awrad" };
  }
  function readerPageNumbers(pdf) {
    var book = bookForPage(pdf);
    var printed = printedPage(pdf);
    var sub;
    if (printed != null) sub = book.title + " · صفحة " + ar(printed) + " من " + ar(book.printedTotal);
    else if (pdf === 98) sub = "بين «الأوراد المختارة» و«برد العليل»";
    else sub = book.title;
    return { book: book, printed: printed, sub: sub };
  }
  function todayInfo() {
    var d = new Date();
    var w = D.awrad[0];
    for (var i = 0; i < D.awrad.length; i++) {
      if (D.awrad[i].dayIndex === d.getDay()) { w = D.awrad[i]; break; }
    }
    return {
      date: d,
      dayName: D.dayNames[d.getDay()],
      longDate: D.dayNames[d.getDay()] + " " + ar(d.getDate()) + " " + D.monthNames[d.getMonth()],
      wird: w
    };
  }
  function getWird(n) {
    for (var i = 0; i < D.awrad.length; i++) if (D.awrad[i].n === +n) return D.awrad[i];
    return null;
  }
  function doneCount() { return state.done.length; }
  function isWirdDone(n) { return state.done.indexOf(+n) >= 0; }

  function refreshDay() {
    var key = todayKey();
    if (state.doneDate !== key) {
      state.doneDate = key;
      state.done = [];
      sset("doneDate", key);
      sset("done", []);
    }
  }
  function saveDone() {
    sset("doneDate", state.doneDate);
    sset("done", state.done);
  }

  /* ------------------------------------------------------------------ */
  /* التنبيهات                                                           */
  /* ------------------------------------------------------------------ */
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-show"); }, 2700);
  }

  /* ------------------------------------------------------------------ */
  /* الواجهة الرئيسية: ورد اليوم                                         */
  /* ------------------------------------------------------------------ */
  function renderToday(focusN) {
    refreshDay();
    var panel = $("#todayPanel");
    if (!panel) return;
    var t = todayInfo();
    if (!state.selectedWird || !getWird(state.selectedWird)) state.selectedWird = t.wird.n;
    var selected = getWird(state.selectedWird);
    var selectedDone = isWirdDone(selected.n);
    var count = doneCount();
    var dateEl = $("#todayDate");
    if (dateEl) dateEl.textContent = "اليوم: " + t.longDate;

    var beads = D.awrad.map(function (w) {
      var sel = w.n === selected.n;
      var done = isWirdDone(w.n);
      return '<button type="button" class="bead' + (done ? " is-done" : "") + '" role="tab" id="bead-' + w.n + '" aria-controls="todayBody" aria-selected="' + (sel ? "true" : "false") + '" tabindex="' + (sel ? "0" : "-1") + '" data-bead="' + w.n + '">' +
        '<span class="bead__dotwrap"><span class="bead__dot">' + ar(w.n) + '</span><span class="bead__check" aria-hidden="true">' + icon("check") + '</span></span>' +
        '<span class="bead__day">' + esc(w.day) + '</span>' +
        '<span class="visually-hidden">' + esc(w.name + ": " + w.title) + (done ? " — تمّت قراءته اليوم" : "") + '</span>' +
        '</button>';
    }).join("");

    var html = '<div class="beads" role="tablist" aria-label="اختر وردًا من السبعة">' + beads + '</div>' +
      '<div class="today-body" id="todayBody" role="tabpanel" aria-labelledby="bead-' + selected.n + '">' +
        '<div class="today-main">' +
          '<p class="today-kicker">' + esc(selected.name) + ' · ' + esc(selected.label) + '</p>' +
          '<h3 class="today-title">' + esc(selected.title) + '</h3>' +
          '<div class="today-pills"><span class="pill-solid">' + icon("check") + esc(selected.count) + '</span><span class="pill-line">دليل الورد في صفحة ' + ar(printedPage(selected.pdf)) + '</span></div>' +
        '</div>' +
        '<div class="today-side">' +
          '<p class="today-note">' + esc(selected.note) + '</p>' +
          '<p class="today-source">' + esc(selected.source) + '</p>' +
          '<div class="today-actions">' +
            '<a class="btn btn--paper" href="#/read/' + selected.pdf + '" data-read-wird="' + selected.n + '">اقرأ الورد ' + icon("arrow-left") + '</a>' +
            '<button type="button" class="btn btn--ghost-light' + (selectedDone ? " is-done" : "") + '" data-done-wird="' + selected.n + '" aria-pressed="' + (selectedDone ? "true" : "false") + '">' + icon("check") + (selectedDone ? "تمّ اليوم" : "علّمه مقروءًا") + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="today-foot">' +
          '<span>أتممتَ اليوم <strong>' + ar(count) + '</strong> من ٧ أوراد</span>' +
          '<span class="today-foot__note">توزيع الأيام اقتراحٌ من التطبيق؛ والكتاب يذكر كلّ ورد: «كل يوم ١٠٠ مرة».</span>' +
        '</div>' +
      '</div>';

    panel.innerHTML = html;
    if (focusN) {
      var el = document.getElementById("bead-" + focusN);
      if (el) el.focus();
    }
  }

  function selectWird(n, focus) {
    n = clamp(+n, 1, 7);
    state.selectedWird = n;
    renderToday(focus ? n : null);
  }

  function syncDoneUI() {
    refreshDay();
    var count = doneCount();
    $$("[data-done-wird]").forEach(function (btn) {
      var n = +btn.dataset.doneWird;
      var done = isWirdDone(n);
      btn.setAttribute("aria-pressed", done ? "true" : "false");
      if (btn.classList.contains("done-toggle")) {
        btn.innerHTML = icon("check") + (done ? "تمّ اليوم" : "علّمه مقروءًا");
      } else {
        if (done) btn.classList.add("is-done"); else btn.classList.remove("is-done");
        btn.innerHTML = icon("check") + (done ? "تمّ اليوم" : "علّمه مقروءًا");
      }
    });
    $$(".misbaha__item").forEach(function (li) {
      li.classList.toggle("is-done", isWirdDone(li.dataset.wird));
    });
    var countEl = $("#awradDoneCount");
    if (countEl) countEl.textContent = ar(count);
    var hintEl = $("#awradAsideHint");
    if (hintEl) {
      if (count === 0) hintEl.textContent = "اختر وردًا واقرأه، ثم علّمه لتُضاء حبّته.";
      else if (count === 7) hintEl.textContent = "أتممتَ السُّبحة اليوم؛ تقبّل الله منك.";
      else hintEl.textContent = "بقي لك " + ar(7 - count) + " من الأوراد اليوم. أكمل السُّبحة.";
    }
    // حبّات الصفحة الرئيسية
    $$("#todayPanel .bead").forEach(function (b) {
      var n = +b.dataset.bead;
      b.classList.toggle("is-done", isWirdDone(n));
    });
    var selected = getWird(state.selectedWird);
    if (selected) {
      var doneBtn = $('#todayPanel [data-done-wird="' + selected.n + '"]');
      if (doneBtn) {
        var done = isWirdDone(selected.n);
        doneBtn.classList.toggle("is-done", done);
        doneBtn.setAttribute("aria-pressed", done ? "true" : "false");
        doneBtn.innerHTML = icon("check") + (done ? "تمّ اليوم" : "علّمه مقروءًا");
      }
      var foot = $("#todayPanel .today-foot span:first-child");
      if (foot) foot.innerHTML = "أتممتَ اليوم <strong>" + ar(count) + "</strong> من ٧ أوراد";
    }
  }

  function toggleWirdDone(n) {
    refreshDay();
    n = clamp(+n, 1, 7);
    var i = state.done.indexOf(n);
    if (i >= 0) state.done.splice(i, 1);
    else state.done.push(n);
    state.done.sort(function (a, b) { return a - b; });
    saveDone();
    syncDoneUI();
    var w = getWird(n);
    if (i >= 0) toast("أُزيل تعليم " + w.name + " لليوم");
    else toast("تمّ تعليم " + w.name + " لليوم — تقبّل الله");
  }

  /* ------------------------------------------------------------------ */
  /* الأوراد السبعة (العرض)                                              */
  /* ------------------------------------------------------------------ */
  function renderAwradView() {
    refreshDay();
    var list = $("#misbaha");
    if (list) {
      list.innerHTML = D.awrad.map(function (w) {
        var done = isWirdDone(w.n);
        return '<li class="misbaha__item' + (done ? " is-done" : "") + '" data-wird="' + w.n + '">' +
          '<span class="misbaha__bead" aria-hidden="true">' + ar(w.n) + '</span>' +
          '<div class="misbaha__body">' +
            '<p class="misbaha__name">' + esc(w.name) + ' · ' + esc(w.label) + '</p>' +
            '<h2 class="misbaha__title">' + esc(w.title) + '</h2>' +
            '<p class="misbaha__meta"><span>' + esc(w.count) + '</span><span class="dot" aria-hidden="true"></span><span class="is-day">اقتراح اليوم: ' + esc(w.day) + '</span></p>' +
            '<p class="misbaha__source">' + esc(w.source) + '</p>' +
            '<p class="misbaha__note">' + esc(w.note) + '</p>' +
          '</div>' +
          '<div class="misbaha__actions">' +
            '<a class="btn btn--green btn--sm" href="#/read/' + w.pdf + '" data-read-wird="' + w.n + '">اقرأ الورد</a>' +
            '<button type="button" class="done-toggle" data-done-wird="' + w.n + '" aria-pressed="' + (done ? "true" : "false") + '">' + icon("check") + (done ? "تمّ اليوم" : "علّمه مقروءًا") + '</button>' +
          '</div>' +
        '</li>';
      }).join("");
    }
    var more = $("#moreAwrad");
    if (more) {
      more.innerHTML = D.moreAwrad.map(function (m) {
        return '<li><a href="#/read/' + m.pdf + '">' +
          '<span><span class="rowlinks__title">' + esc(m.title) + '</span><span class="rowlinks__meta">' + esc(m.meta) + '</span></span>' +
          '<span class="rowlinks__page">ص ' + ar(m.print) + '</span>' +
          icon("arrow-left", "rowlinks__go") +
        '</a></li>';
      }).join("");
    }
    syncDoneUI();
  }

  /* ------------------------------------------------------------------ */
  /* الفهرس                                                              */
  /* ------------------------------------------------------------------ */
  var indexQuery = "";
  function indexHaystack(e) {
    return normArabic(e.title + " " + (e.keywords || "") + " " + (e.kind === "ward" ? "ورد" : ""));
  }
  function filterEntry(e, terms) {
    if (!terms.length) return true;
    var hay = indexHaystack(e);
    for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
    return true;
  }
  /* البحث بالكلمة في نصوص الكتاب كلها (بلا تشكيل ولا حساسية للهمزات والتاء المربوطة) */
  var searchIndex = null;
  var SEARCH_SHOW_LIMIT = 50;
  function buildNormMap(raw) {
    var out = "", map = [], prevSpace = true;
    for (var i = 0; i < raw.length; i++) {
      var ch = raw[i];
      if (/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED\u2066-\u2069\u200E\u200F\u061C]/.test(ch)) continue;
      var c = ch;
      if ("أإآٱ".indexOf(c) >= 0) c = "ا";
      else if (c === "ى") c = "ي";
      else if (c === "ة") c = "ه";
      else if (c === "ؤ" || c === "ئ") c = "ء";
      if (/\s/.test(c)) {
        if (prevSpace) continue;
        c = " "; prevSpace = true;
      } else {
        prevSpace = false;
        c = c.toLowerCase();
      }
      out += c; map.push(i);
    }
    var end = out.length;
    while (end > 0 && out[end - 1] === " ") end--;
    return { norm: out.slice(0, end), map: map.slice(0, end) };
  }
  function buildSearchIndex() {
    if (searchIndex) return searchIndex;
    searchIndex = [];
    var T = window.RIFAE_TEXT;
    if (!T || !T.pages) return searchIndex;
    Object.keys(T.pages).forEach(function (key) {
      var pg = T.pages[key];
      if (!pg || !pg.blocks || !pg.blocks.length) return;
      var pdf = +pg.pdf || +key;
      var items = [];
      pg.blocks.forEach(function (b) {
        var txt = "";
        if (b.type === "verse") txt = (b.sadr || "") + " " + (b.ajz || "");
        else if (b.type === "tocrow") txt = (b.title || "") + " " + (b.page || "");
        else txt = b.text || "";
        txt = String(txt || "").trim();
        if (!txt) return;
        var nm = buildNormMap(txt);
        if (!nm.norm) return;
        items.push({ type: b.type || "prose", raw: txt, norm: nm.norm, map: nm.map });
      });
      if (!items.length) return;
      searchIndex.push({ pdf: pdf, print: printedPage(pdf), book: bookForPage(pdf), title: sectionFor(pdf).title, items: items });
    });
    return searchIndex;
  }
  function searchText(terms) {
    var idx = buildSearchIndex();
    var hits = [];
    for (var i = 0; i < idx.length; i++) {
      var pg = idx[i], ok = true;
      for (var t = 0; t < terms.length && ok; t++) {
        var found = false;
        for (var k = 0; k < pg.items.length; k++) { if (pg.items[k].norm.indexOf(terms[t]) >= 0) { found = true; break; } }
        if (!found) ok = false;
      }
      if (!ok) continue;
      var best = null, bestScore = -1;
      pg.items.forEach(function (it) {
        var sc = 0;
        terms.forEach(function (term) { if (it.norm.indexOf(term) >= 0) sc++; });
        if (sc > bestScore || (sc === bestScore && best && it.raw.length < best.raw.length)) { bestScore = sc; best = it; }
      });
      if (best) hits.push({ pg: pg, item: best, score: bestScore });
    }
    return hits;
  }
  function snippetHtml(item, terms) {
    var norm = item.norm, map = item.map, raw = item.raw;
    var first = -1, firstLen = 0;
    terms.forEach(function (t) {
      var p = norm.indexOf(t);
      if (p >= 0 && (first < 0 || p < first)) { first = p; firstLen = t.length; }
    });
    if (first < 0) { first = 0; firstLen = 0; }
    var from = Math.max(0, first - 55), to = Math.min(norm.length, first + firstLen + 120);
    if (from > 0) { var s1 = norm.indexOf(" ", from); if (s1 >= 0 && s1 < first) from = s1 + 1; }
    if (to < norm.length) { var s2 = norm.lastIndexOf(" ", to); if (s2 > first + firstLen) to = s2; }
    var ranges = [];
    terms.forEach(function (t) {
      if (!t) return;
      var p = from;
      while ((p = norm.indexOf(t, p)) >= 0 && p + t.length <= to) { ranges.push([p, p + t.length]); p += t.length; }
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push([r[0], r[1]]);
    });
    var rawStart = map[from] != null ? map[from] : 0;
    var rawEnd = to < map.length ? map[to] : raw.length;
    var html = from > 0 ? "… " : "";
    var cursor = from;
    merged.forEach(function (r) {
      var a = cursor < map.length ? map[cursor] : rawEnd;
      var b = map[r[0]] != null ? map[r[0]] : rawEnd;
      var hb = r[1] - 1 < map.length ? map[r[1] - 1] + 1 : rawEnd;
      var nextRaw = r[1] < map.length ? map[r[1]] : rawEnd;
      if (nextRaw > hb && nextRaw - hb <= 3) hb = nextRaw;
      html += esc(raw.slice(a, b)) + "<mark>" + esc(raw.slice(b, hb)) + "</mark>";
      cursor = r[1];
    });
    var tail = cursor < map.length ? map[cursor] : rawEnd;
    html += esc(raw.slice(tail, rawEnd));
    if (to < norm.length) html += " …";
    return html;
  }
  function renderSearchResults(terms, query) {
    var box = $("#searchResults");
    if (!box) return { total: 0, shown: 0 };
    if (!terms.length) { box.hidden = true; box.innerHTML = ""; return { total: 0, shown: 0 }; }
    var hits = searchText(terms);
    var total = hits.length;
    if (!total) { box.hidden = true; box.innerHTML = ""; return { total: 0, shown: 0 }; }
    var shown = hits.slice(0, SEARCH_SHOW_LIMIT);
    var rows = shown.map(function (h) {
      var pg = h.pg;
      var tagCls = pg.book.id === "awrad" ? "search-hit__tag" : "search-hit__tag search-hit__tag--gold";
      return '<li><button type="button" class="search-hit" data-goto="' + pg.pdf + '">' +
        '<span class="search-hit__meta"><span class="' + tagCls + '">' + esc(pg.book.title) + '</span>' +
        '<span class="search-hit__title">' + esc(pg.title) + '</span>' +
        '<span class="search-hit__page">ص ' + ar(pg.print != null ? pg.print : pg.pdf) + '</span></span>' +
        '<span class="search-hit__snippet">' + snippetHtml(h.item, terms) + '</span>' +
        '</button></li>';
    }).join("");
    var more = total > shown.length
      ? '<p class="search-more">تظهر أول ' + ar(shown.length) + ' صفحة من ' + ar(total) + ' صفحة فيها «' + esc(query) + '»؛ أضف كلمةً أخرى لتحصيل النتائج.</p>'
      : "";
    box.innerHTML = '<div class="search-results__head"><h2>نتائج البحث في نصوص الكتاب</h2><span>' +
      (total > shown.length ? ar(total) + " صفحة" : "عدد الصفحات: " + ar(total)) + '</span></div>' +
      '<ol class="search-hits" role="list">' + rows + '</ol>' + more;
    box.hidden = false;
    return { total: total, shown: shown.length };
  }

  function renderIndex() {
    var wrap = $("#indexBooks");
    if (!wrap) return;
    var terms = normArabic(indexQuery).split(" ").filter(Boolean);
    var textInfo = renderSearchResults(terms, indexQuery.trim());
    var counts = { awrad: 0, bard: 0 };
    var totals = { awrad: 0, bard: 0 };

    var html = D.bookOrder.map(function (bookId) {
      var book = D.books[bookId];
      var all = D.entries.filter(function (e) { return e.toc && e.book === bookId; });
      totals[bookId] = all.length;
      var list = all.filter(function (e) { return filterEntry(e, terms); });
      counts[bookId] = list.length;
      if (!list.length) return "";
      var rows = list.map(function (e) {
        var cls = e.kind === "ward" ? " is-ward" : (e.kind === "index" ? " is-index" : "");
        return '<li><button type="button" class="toc-row' + cls + '" data-goto="' + e.pdf + '" data-entry="' + e.id + '">' +
          '<span class="toc-row__title">' + esc(e.title) + '</span>' +
          '<span class="toc-row__dots" aria-hidden="true"></span>' +
          '<span class="toc-row__page">ص ' + ar(e.print) + '</span>' +
          '</button></li>';
      }).join("");
      var thumb = bookId === "awrad"
        ? '<img class="index-book__thumb" src="assets/img/cover.webp" width="72" height="100" alt="" loading="lazy">'
        : '<img class="index-book__thumb index-book__thumb--bard" src="assets/img/bard-title.png" width="72" height="100" alt="" loading="lazy">';
      var note = bookId === "awrad"
        ? "انتقاء من خصيصة الأعلام المحترمة · للشيخ عبد الكريم الرفاعي"
        : "نظم الإمام البوصيري · شرح بلال سامر الرفاعي";
      return '<section class="index-book" data-book="' + bookId + '" aria-labelledby="index-' + bookId + '">' +
        '<header class="index-book__head"><div><p class="tag tag--' + (bookId === "awrad" ? "green" : "gold") + '">' + esc(book.part) + '</p>' +
        '<h2 id="index-' + bookId + '">' + esc(book.title) + '</h2>' +
        '<p class="index-book__note">' + esc(note) + '</p></div>' + thumb + '</header>' +
        '<ol class="toc-list">' + rows + '</ol>' +
        '</section>';
    }).join("");

    if (!html) {
      if (textInfo.total > 0) {
        html = '<div class="index-empty index-empty--soft"><h3>لا عناوين مطابقة</h3><p>لكن وردت الكلمة في نصوص الصفحات أعلاه؛ اضغط أي نتيجة لفتح صفحتها.</p></div>';
      } else {
        html = '<div class="index-empty"><h3>لا نتائج بهذه الكلمة</h3><p>جرّب كلمةً أخرى مثل: الاستغفار، الصلاة، يس، المولد، أو امسح البحث لعرض الفهرس كله.</p></div>';
      }
    }
    wrap.innerHTML = html;

    var countEl = $("#indexCount");
    if (countEl) {
      if (!terms.length) {
        countEl.textContent = "في الجزء الأول " + ar(totals.awrad) + " بابًا وفهرسًا، وفي الجزء الثاني " + ar(totals.bard) + " بابًا وفهرسًا. اضغط أيّ عنوانٍ لفتح صفحته، أو ابحث بأي كلمة في نصوص الكتاب.";
      } else {
        var total = counts.awrad + counts.bard;
        var parts = [];
        parts.push(total ? "عناوين مطابقة: " + ar(total) : "لا عناوين مطابقة");
        parts.push(textInfo.total ? "صفحات وردت فيها الكلمة: " + ar(textInfo.total) : "لم ترد الكلمة في النصوص");
        countEl.textContent = parts.join(" · ") + " — «" + indexQuery.trim() + "».";
      }
    }
    var clearBtn = $("#indexClear");
    if (clearBtn) clearBtn.hidden = !indexQuery;
  }

  function setIndexQuery(q, focus) {
    indexQuery = q;
    var input = $("#indexSearch");
    if (input && input.value !== q) input.value = q;
    renderIndex();
    if (focus && input) input.focus();
  }

  /* ------------------------------------------------------------------ */
  /* محفوظاتي                                                            */
  /* ------------------------------------------------------------------ */
  function bookStart(book) { return book.id === "awrad" ? 1 : 99; }
  function bookProgress(pdf) {
    var book = bookForPage(pdf);
    var start = bookStart(book);
    var end = book.end;
    if (pdf < start) return 0;
    return clamp(((pdf - start + 1) / (end - start + 1)) * 100, 0, 100);
  }

  function renderSavedView() {
    var resume = $("#resume");
    if (resume) {
      if (state.lastRead) {
        var pdf = state.lastRead.pdf;
        var book = bookForPage(pdf);
        var sec = sectionFor(pdf);
        var prog = Math.round(bookProgress(pdf));
        var img = book.id === "awrad"
          ? '<img class="resume__cover" src="assets/img/cover.webp" width="112" height="156" alt="">'
          : '<img class="resume__cover resume__cover--bard" src="assets/img/bard-title.png" width="112" height="156" alt="">';
        resume.innerHTML = '<div class="resume__card">' + img +
          '<div class="resume__body">' +
            '<p class="resume__label">متابعة القراءة</p>' +
            '<h2 class="resume__title" id="resumeHeading">' + esc(sec.title) + '</h2>' +
            '<p class="resume__meta">' + esc(book.title) + ' · ' + pageLabel(pdf) + ' · أُنجز ' + ar(prog) + '٪</p>' +
            '<div class="resume__bar" role="progressbar" aria-label="تقدّم القراءة في ' + esc(book.title) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prog + '"><i style="width:' + prog + '%"></i></div>' +
          '</div>' +
          '<div class="resume__actions">' +
            '<a class="btn btn--paper" href="#/read/' + pdf + '">تابع القراءة ' + icon("arrow-left") + '</a>' +
            '<button type="button" class="resume__reset" data-clear-lastread>مسح آخر موضع</button>' +
          '</div>' +
        '</div>';
      } else {
        resume.innerHTML = '<div class="resume__card resume__card--empty">' +
          '<div class="resume__body">' +
            '<p class="resume__label">ابدأ الآن</p>' +
            '<h2 class="resume__title" id="resumeHeading">لم تبدأ القراءة بعد</h2>' +
            '<p class="resume__meta">افتح الكتاب من مقدمته، أو ابدأ بوردٍ من الأوراد السبعة.</p>' +
          '</div>' +
          '<div class="resume__actions"><a class="btn btn--green" href="#/read/5">افتح الكتاب ' + icon("arrow-left") + '</a></div>' +
        '</div>';
      }
    }

    var listEl = $("#savedList");
    var emptyEl = $("#savedEmpty");
    var countEl = $("#savedCount");
    if (!listEl || !emptyEl) return;
    var items = state.bookmarks.slice().reverse();
    if (countEl) countEl.textContent = items.length ? ar(items.length) + " صفحة محفوظة" : "";
    if (!items.length) {
      listEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;
    listEl.innerHTML = items.map(function (pdf) {
      var sec = sectionFor(pdf);
      var book = bookForPage(pdf);
      return '<li class="saved-item" data-pdf="' + pdf + '">' +
        '<span class="saved-item__mark" aria-hidden="true">' + icon("bookmark") + '</span>' +
        '<div class="saved-item__body">' +
          '<p class="saved-item__title">' + esc(sec.title) + '</p>' +
          '<p class="saved-item__meta">' + esc(book.title) + ' · ' + pageLabel(pdf) + '</p>' +
        '</div>' +
        '<a class="btn btn--green saved-item__open" href="#/read/' + pdf + '">فتح</a>' +
        '<button type="button" class="saved-item__remove" data-remove-bookmark="' + pdf + '" aria-label="إزالة ' + esc(sec.title) + ' — ' + pageLabel(pdf) + ' من المحفوظات">' + icon("trash") + '</button>' +
      '</li>';
    }).join("");
  }

  function removeBookmark(pdf, silent) {
    var i = state.bookmarks.indexOf(+pdf);
    if (i < 0) return;
    state.bookmarks.splice(i, 1);
    sset("bookmarks", state.bookmarks);
    if (!silent) toast("أُزيلت الصفحة من المحفوظات");
    updateBookmarkUI();
    renderSavedView();
  }

  function updateReadCtas() {
    var href = state.lastRead ? "#/read/" + state.lastRead.pdf : "#/read/5";
    var label = state.lastRead ? "تابع القراءة" : "افتح الكتاب";
    $$("[data-read-main]").forEach(function (a) { a.setAttribute("href", href); });
    var heroLabel = $("#heroOpenLabel");
    if (heroLabel) heroLabel.textContent = label;
    var topLabel = $(".topbar__cta span");
    if (topLabel) topLabel.textContent = label;
  }

  /* ------------------------------------------------------------------ */
  /* الإعدادات                                                           */
  /* ------------------------------------------------------------------ */
  function saveSettings() { sset("settings", state.settings); }

  function syncSettingsUI() {
    $$("[data-setting]").forEach(function (btn) {
      var key = btn.dataset.setting;
      var val = btn.dataset.value;
      if (key === "theme") btn.setAttribute("aria-pressed", state.settings.theme === val ? "true" : "false");
      if (key === "mode") btn.setAttribute("aria-pressed", (state.settings.mode === "image" ? "image" : "text") === val ? "true" : "false");
    });
    var saveChecks = [$("#saveLastToggle"), $("#dialogSaveLast")];
    saveChecks.forEach(function (c) { if (c) c.checked = !!state.settings.saveLast; });
  }

  function applyReaderSettings() {
    var reader = $("#reader");
    if (!reader) return;
    reader.dataset.theme = state.settings.theme;
    reader.style.setProperty("--tx-scale", String(state.settings.fontScale || 1));
    updateFontUI();
  }

  /* حجم النص في وضع النص: ٨٠٪ إلى ٢٠٠٪ — بزرّي + و− داخل الشريط السفلي (بلا زيادة ارتفاعه) */
  var FONT_MIN = 0.8, FONT_MAX = 2.0, FONT_STEP = 0.1;
  function updateFontUI() {
    var textMode = !!(readerEl && readerEl.dataset.mode === "text");
    var s = state.settings.fontScale || 1;
    if (fontMinus) {
      fontMinus.hidden = !textMode;
      fontMinus.disabled = s <= FONT_MIN + 0.001;
    }
    if (fontPlus) {
      fontPlus.hidden = !textMode;
      fontPlus.disabled = s >= FONT_MAX - 0.001;
    }
    var jump = $("#readerJumpBtn");
    if (jump && readerEl && readerEl.dataset.mode === "text") {
      jump.title = "حجم النص الحالي " + ar(Math.round(s * 100)) + "٪ — اضغط للانتقال إلى صفحة";
    }
  }
  function setFontScale(next) {
    next = clamp(Math.round(next * 10) / 10, FONT_MIN, FONT_MAX);
    if (next === state.settings.fontScale) { updateFontUI(); return; }
    state.settings.fontScale = next;
    saveSettings();
    if (readerEl) readerEl.style.setProperty("--tx-scale", String(next));
    updateFontUI();
    if (readerText && readerEl && readerEl.dataset.mode === "text" && window.RIFAE_TYPESET) {
      requestAnimationFrame(function () {
        if (state.reader.open && readerEl.dataset.mode === "text") window.RIFAE_TYPESET.relayout(readerText);
      });
    }
  }
  function bumpFont(delta) { setFontScale((state.settings.fontScale || 1) + delta); }

  /* عرض الصفحة الحالية بعد تغيير طريقة العرض أو الحجم */
  function redrawCurrentPage() {
    if (!state.reader.open) return;
    setReaderPage(state.reader.page, "none", { animate: false, replaceHash: false, keepScroll: false });
  }

  function setSetting(key, val) {
    if (key === "theme") {
      if (["original", "warm", "dim"].indexOf(val) < 0) return;
      state.settings.theme = val;
      saveSettings();
      applyReaderSettings();
      syncSettingsUI();
    } else if (key === "mode") {
      var nextMode = val === "image" ? "image" : "text";
      if (state.settings.mode === nextMode) return;
      state.settings.mode = nextMode;
      saveSettings();
      syncSettingsUI();
      redrawCurrentPage();
    } else if (key === "saveLast") {
      state.settings.saveLast = !!val;
      saveSettings();
      syncSettingsUI();
      if (state.settings.saveLast && state.reader.open) {
        state.lastRead = { pdf: state.reader.page, at: Date.now() };
        sset("lastRead", state.lastRead);
        updateReadCtas();
        renderSavedView();
      }
    }
  }

  function resetAllData() {
    ["settings", "bookmarks", "lastRead", "done", "doneDate", "hintShown"].forEach(sremove);
    state.settings = { theme: "original", saveLast: true, mode: "text", fontScale: 1 };
    state.bookmarks = [];
    state.lastRead = null;
    state.doneDate = todayKey();
    state.done = [];
    state.selectedWird = todayInfo().wird.n;
    applyReaderSettings();
    syncSettingsUI();
    renderToday();
    renderAwradView();
    renderSavedView();
    updateReadCtas();
    updateBookmarkUI();
    toast("تم مسح البيانات المحفوظة");
  }

  /* ------------------------------------------------------------------ */
  /* قارئ الكتاب                                                          */
  /* ------------------------------------------------------------------ */
  var readerEl, readerImg, readerPage, readerStage, readerTitle, readerSub, readerProgress,
      readerPageLabel, bookmarkBtn, prevBtn, nextBtn, readerText, modeBtn, modeLabel,
      fontMinus, fontPlus, pageSlider, jumpChapter, sliderTimer = null;

  function updateModeUI(mode, hasText) {
    if (!modeBtn) return;
    var isText = mode === "text";
    var canToggle = !!hasText;
    modeBtn.disabled = !canToggle;
    if (modeLabel) modeLabel.textContent = isText ? "الأصل" : "النص";
    var use = modeBtn.querySelector("use");
    if (use) use.setAttribute("href", isText ? "#i-image" : "#i-text");
    var aria = !canToggle ? "لا يوجد نصّ مفرّغ لهذه الصفحة" : (isText ? "عرض صفحة الأصل الممسوحة" : "العرض بنمط النص المنسّق");
    modeBtn.setAttribute("aria-label", aria);
    modeBtn.title = aria;
  }

  var INERT_SELECTORS = [".topbar", ".main", ".footer", ".tabbar"];

  function setInert(on) {
    INERT_SELECTORS.forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      if ("inert" in el) el.inert = on;
      if (on) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
    });
  }

  function animatePage(dir) {
    if (prefersReduced() || (dir !== "next" && dir !== "prev")) return;
    readerPage.classList.remove("anim-next", "anim-prev");
    // إعادة تشغيل الحركة
    void readerPage.offsetWidth;
    readerPage.classList.add(dir === "next" ? "anim-next" : "anim-prev");
    readerPage.addEventListener("animationend", function handler() {
      readerPage.classList.remove("anim-next", "anim-prev");
      readerPage.removeEventListener("animationend", handler);
    });
  }

  function updateBookmarkUI() {
    if (!bookmarkBtn) return;
    var on = state.reader.open && state.bookmarks.indexOf(state.reader.page) >= 0;
    bookmarkBtn.setAttribute("aria-pressed", on ? "true" : "false");
    bookmarkBtn.setAttribute("aria-label", on ? "إزالة هذه الصفحة من المحفوظات" : "حفظ هذه الصفحة");
    bookmarkBtn.title = on ? "إزالة من المحفوظات" : "حفظ الصفحة";
  }

  function setReaderPage(n, dir, opts) {
    opts = opts || {};
    n = clamp(Math.round(+n || 1), 1, D.totalPdfPages);
    state.reader.page = n;
    if (opts.replaceHash !== false) {
      try { history.replaceState(null, "", "#/read/" + n); } catch (e) { /* تجاهل */ }
    }
    var info = readerPageNumbers(n);
    var sec = sectionFor(n);
    readerTitle.textContent = sec.title;
    readerSub.textContent = info.sub;

    var label = pageLabel(n);
    readerPageLabel.textContent = label;
    $("#readerJumpBtn").setAttribute("aria-label", "الانتقال إلى صفحة — الحالية " + label);

    // شريط التنقل بين صفحات الكتاب الحالي
    if (pageSlider) {
      var pr = printedPage(n);
      if (pr == null) pr = n < info.book.start ? 1 : info.book.printedTotal;
      pr = clamp(pr, 1, info.book.printedTotal);
      pageSlider.min = "1";
      pageSlider.max = String(info.book.printedTotal);
      pageSlider.value = String(pr);
      pageSlider.setAttribute("aria-valuetext", "صفحة " + ar(pr) + " من " + ar(info.book.printedTotal) + " في " + info.book.title);
    }

    var prog = 0;
    var start = bookStart(info.book);
    if (n >= start) prog = clamp(((n - start + 1) / (info.book.end - start + 1)) * 100, 0, 100);
    if (n === 98) prog = 100;
    readerProgress.style.width = prog + "%";

    prevBtn.disabled = n <= 1;
    nextBtn.disabled = n >= D.totalPdfPages;
    var zonePrev = $("#readerZonePrev");
    var zoneNext = $("#readerZoneNext");
    if (zonePrev) zonePrev.disabled = n <= 1;
    if (zoneNext) zoneNext.disabled = n >= D.totalPdfPages;

    // اختيار طريقة العرض: النص المنسّق هو الأساس، وصفحة الأصل للمقارنة
    var TS = window.RIFAE_TYPESET;
    var hasText = !!(TS && TS.hasPage(n));
    var mode = (state.settings.mode !== "image" && hasText) ? "text" : "image";
    state.reader.mode = mode;
    readerEl.dataset.mode = mode;
    readerPage.classList.toggle("is-text", mode === "text");
    updateModeUI(mode, hasText);
    updateFontUI();
    if (!opts.keepScroll) readerStage.scrollTop = 0;
    if (opts.animate && navigator.vibrate) { try { navigator.vibrate(7); } catch (e) { /* تجاهل */ } }

    var token = ++state.reader.loadToken;
    readerPage.classList.remove("is-loaded", "anim-next", "anim-prev");
    readerImg.alt = sec.title + " — " + info.sub;
    var url = "pages/p" + pad3(n) + ".webp";

    if (mode === "text") {
      readerImg.onload = null;
      readerImg.onerror = null;
      readerImg.removeAttribute("src");
      readerText.hidden = false;
      var pageData = TS.getPage(n);
      TS.render(readerText, pageData, { label: sec.title + " — " + info.sub });
      readerPage.classList.add("is-loaded");
      if (opts.animate) animatePage(dir);
    } else {
      readerText.hidden = true;
      readerText.innerHTML = "";
      readerImg.onload = function () {
        if (token !== state.reader.loadToken) return;
        readerPage.classList.add("is-loaded");
        if (opts.animate) animatePage(dir);
      };
      readerImg.onerror = function () {
        if (token !== state.reader.loadToken) return;
        readerPage.classList.add("is-loaded");
        readerSub.textContent = "تعذّر تحميل الصورة";
      };
      readerImg.src = url;

      // تحميل الصفحتين المجاورتين
      [n + 1, n - 1].forEach(function (p) {
        if (p >= 1 && p <= D.totalPdfPages) {
          var pre = new Image();
          pre.src = "pages/p" + pad3(p) + ".webp";
        }
      });
    }

    // حفظ آخر موضع
    if (state.settings.saveLast) {
      state.lastRead = { pdf: n, at: Date.now() };
      sset("lastRead", state.lastRead);
      updateReadCtas();
      renderSavedView();
    }

    updateBookmarkUI();
    document.title = sec.title + " — الأوراد المختارة";

    // حفظ الورد المقروء تلقائيًا عند الوصول إلى آخر صفحته
    if (state.reader.activeWird) {
      var w = getWird(state.reader.activeWird);
      if (w && n === w.endPdf) {
        state.reader.activeWird = null;
        refreshDay();
        if (!isWirdDone(w.n)) {
          state.done.push(w.n);
          state.done.sort(function (a, b) { return a - b; });
          saveDone();
          syncDoneUI();
          renderToday();
          renderAwradView();
          setTimeout(function () { toast("تمّت قراءة " + w.name + " — سُجّل لليوم"); }, 350);
        }
      }
    }
  }

  function openReader(page, opts) {
    opts = opts || {};
    page = clamp(+page || 1, 1, D.totalPdfPages);
    if (!state.reader.open) {
      state.reader.prevFocus = document.activeElement;
      state.reader.open = true;
      state.lastMain = state.currentMain;
      state.restoreScrollAfterReader = true;
      document.body.classList.add("reader-open");
      readerEl.hidden = false;
      setInert(true);
      applyReaderSettings();
    }
    applyReaderSettings();
    setReaderPage(page, "none", { animate: false, replaceHash: false });
    // تلميح السحب مرة واحدة للتعريف بطرق التنقل
    if (!sget("hintShown", false)) {
      sset("hintShown", true);
      setTimeout(function () {
        if (state.reader.open) toast("اسحب يمينًا أو يسارًا لتقليب الصفحات");
      }, 700);
    }
    // تركيز زر الرجوع بعد ظهور القارئ
    setTimeout(function () {
      if (state.reader.open && document.activeElement !== readerEl) {
        var back = $("#readerBack");
        if (back) back.focus({ preventScroll: true });
      }
    }, 40);
  }

  function closeReaderUI() {
    if (!state.reader.open) return;
    state.reader.open = false;
    state.reader.activeWird = null;
    state.reader.touch = null;
    state.reader.pinch = null;
    readerEl.hidden = true;
    document.body.classList.remove("reader-open");
    setInert(false);
    $$("dialog[open]").forEach(function (d) { d.close(); });
    document.title = VIEW_TITLES[state.currentMain] || VIEW_TITLES.home;
    updateBookmarkUI();
    // إعادة التركيز إلى العنصر الذي فتح القارئ
    var prev = state.reader.prevFocus;
    if (prev && document.body.contains(prev) && typeof prev.focus === "function") {
      try { prev.focus({ preventScroll: true }); } catch (e) { /* تجاهل */ }
    }
    state.reader.prevFocus = null;
  }

  function goToPage(n, dir, keepWird) {
    if (!state.reader.open) return;
    if (!keepWird) state.reader.activeWird = null;
    var target = clamp(+n, 1, D.totalPdfPages);
    if (target === state.reader.page && dir !== "next" && dir !== "prev") return;
    setReaderPage(target, dir, { animate: true, replaceHash: true });
  }
  function nextPage(keepWird) {
    if (state.reader.page >= D.totalPdfPages) return;
    goToPage(state.reader.page + 1, "next", keepWird);
  }
  function prevPage(keepWird) {
    if (state.reader.page <= 1) return;
    goToPage(state.reader.page - 1, "prev", keepWird);
  }

  function toggleBookmark() {
    if (!state.reader.open) return;
    var p = state.reader.page;
    var i = state.bookmarks.indexOf(p);
    if (i >= 0) {
      state.bookmarks.splice(i, 1);
      sset("bookmarks", state.bookmarks);
      toast("أُزيلت الصفحة من المحفوظات");
    } else {
      state.bookmarks.push(p);
      sset("bookmarks", state.bookmarks);
      toast("حُفظت الصفحة في محفوظاتي");
    }
    updateBookmarkUI();
    renderSavedView();
  }

  /* ------------------------------------------------------------------ */
  /* نوافذ الحوار                                                        */
  /* ------------------------------------------------------------------ */
  function openJumpDialog() {
    var dlg = $("#jumpDialog");
    var input = $("#jumpInput");
    var page = state.reader.page;
    var book = bookForPage(page);
    var printed = printedPage(page);
    var current = printed != null ? printed : 1;
    input.max = String(book.printedTotal);
    input.value = String(current);
    $("#jumpHint").textContent = "أنت في «" + book.title + "». أدخل رقم الصفحة كما هو مطبوع، من ١ إلى " + ar(book.printedTotal) + "، أو اختر بابًا من القائمة.";
    $("#jumpError").hidden = true;
    $("#jumpError").textContent = "";
    // قائمة الأبواب والأوراد للانتقال المباشر
    var sel = $("#jumpChapter");
    if (sel) {
      var opts = D.entries.filter(function (e) { return e.toc && e.book === book.id && e.kind !== "index"; });
      sel.innerHTML = '<option value="">— اختر الباب أو الورد —</option>' + opts.map(function (e) {
        return '<option value="' + e.print + '">' + esc(e.title) + " · ص " + ar(e.print) + "</option>";
      }).join("");
      sel.value = "";
    }
    dlg.showModal();
    setTimeout(function () { input.focus(); input.select(); }, 40);
  }

  function jumpFromSlider(printedVal) {
    if (!state.reader.open) return;
    var book = bookForPage(state.reader.page);
    var pdf = clamp(printedVal, 1, book.printedTotal) + (book.id === "awrad" ? 2 : 98);
    if (pdf === state.reader.page) return;
    state.reader.activeWird = null;
    goToPage(pdf, "none", false);
  }

  function submitJump(e) {
    if (e) e.preventDefault();
    var input = $("#jumpInput");
    var err = $("#jumpError");
    var book = bookForPage(state.reader.page);
    var val = parseInt(toEnglishDigits(input.value), 10);
    if (!isFinite(val) || val < 1 || val > book.printedTotal) {
      err.textContent = "أدخل رقمًا صحيحًا بين ١ و" + ar(book.printedTotal) + ".";
      err.hidden = false;
      input.focus();
      return;
    }
    var pdf = val + (book.id === "awrad" ? 2 : 98);
    $("#jumpDialog").close();
    state.reader.activeWird = null;
    goToPage(pdf, "none", false);
  }

  /* ------------------------------------------------------------------ */
  /* التوجيه والعروض                                                     */
  /* ------------------------------------------------------------------ */
  function parseHash() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    if (!h) return { view: "home" };
    var parts = h.split("/");
    if (parts[0] === "read") {
      var n = parseInt(parts[1], 10);
      if (isFinite(n) && n >= 1 && n <= D.totalPdfPages) return { view: "read", page: n };
      return { view: "home" };
    }
    if (["home", "awrad", "index", "saved", "about"].indexOf(parts[0]) >= 0) return { view: parts[0] };
    return { view: "home" };
  }

  var revealObserver = null;
  function initReveals(root) {
    if (!("IntersectionObserver" in window)) return;
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    }
    $$(".reveal:not(.is-visible)", root || document).forEach(function (el, i) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92 && r.bottom > 0) {
        el.classList.remove("will-reveal");
        el.classList.add("is-visible");
      } else {
        el.classList.add("will-reveal");
        el.style.transitionDelay = ((i % 3) * 80) + "ms";
        revealObserver.observe(el);
      }
    });
  }

  function showView(view) {
    $$(".view").forEach(function (sec) {
      var on = sec.dataset.view === view;
      sec.hidden = !on;
      sec.classList.toggle("is-active", on);
    });
    $$("[data-nav]").forEach(function (a) {
      var on = a.dataset.nav === view;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.title = VIEW_TITLES[view] || VIEW_TITLES.home;
    var footer = $("#footer");
    if (footer) footer.hidden = view === "home" ? false : true;
    var panel = $('.view[data-view="' + view + '"]');
    if (panel) requestAnimationFrame(function () { initReveals(panel); });
  }

  function handleRoute() {
    var r = parseHash();
    if (r.view === "read") {
      if (!state.reader.open) {
        openReader(r.page, { fromRoute: true });
      } else if (state.reader.page !== r.page) {
        state.reader.activeWird = null;
        setReaderPage(r.page, "none", { animate: false, replaceHash: false });
      }
      return;
    }

    // الانتقال إلى عرض رئيسي
    var cameFromReader = state.reader.open;
    if (cameFromReader) closeReaderUI();

    var view = r.view;
    if (view === "home") { refreshDay(); renderToday(); }
    if (view === "awrad") renderAwradView();
    if (view === "index") renderIndex();
    if (view === "saved") renderSavedView();
    if (view === "about") syncSettingsUI();

    var sameView = state.currentMain === view && !cameFromReader;
    state.currentMain = view;
    showView(view);

    if (cameFromReader && state.restoreScrollAfterReader) {
      var y = state.scrollPositions[view] || 0;
      state.restoreScrollAfterReader = false;
      requestAnimationFrame(function () { window.scrollTo(0, y); });
    } else if (sameView) {
      window.scrollTo({ top: 0, behavior: prefersReduced() ? "auto" : "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  }

  function navigateTo(view) {
    if (("#/" + view) === location.hash) { handleRoute(); return; }
    location.hash = "#/" + view;
  }

  /* ------------------------------------------------------------------ */
  /* ربط الأحداث                                                         */
  /* ------------------------------------------------------------------ */
  function bindEvents() {
    /* العودة من القارئ */
    $("#readerBack").addEventListener("click", function () {
      state.restoreScrollAfterReader = true;
      var target = "#/" + (state.lastMain || "home");
      if (location.hash === target) handleRoute(); else location.hash = target;
    });

    /* أزرار القارئ */
    bookmarkBtn.addEventListener("click", toggleBookmark);
    if (modeBtn) {
      modeBtn.addEventListener("click", function () {
        setSetting("mode", state.reader.mode === "text" ? "image" : "text");
      });
    }
    if (fontMinus) fontMinus.addEventListener("click", function () { bumpFont(-FONT_STEP); });
    if (fontPlus) fontPlus.addEventListener("click", function () { bumpFont(FONT_STEP); });
    $("#readerSettingsBtn").addEventListener("click", function () {
      syncSettingsUI();
      $("#settingsDialog").showModal();
    });
    $("#readerJumpBtn").addEventListener("click", openJumpDialog);
    prevBtn.addEventListener("click", function () { prevPage(true); });
    nextBtn.addEventListener("click", function () { nextPage(true); });
    $("#readerZonePrev").addEventListener("click", function () { prevPage(true); });
    $("#readerZoneNext").addEventListener("click", function () { nextPage(true); });

    /* مظهر الصفحة والزرّ المكبّر (في أي مكان) */
    document.addEventListener("click", function (e) {
      var setBtn = e.target.closest("[data-setting]");
      if (setBtn) {
        setSetting(setBtn.dataset.setting, setBtn.dataset.value);
        return;
      }
      var readWird = e.target.closest("[data-read-wird]");
      if (readWird) {
        // يُترك الرابط يعمل بشكل طبيعي، ونسجّل الورد الجاري
        state.reader.activeWird = +readWird.dataset.readWird;
        return;
      }
      var doneBtn = e.target.closest("[data-done-wird]");
      if (doneBtn) {
        toggleWirdDone(+doneBtn.dataset.doneWird);
        return;
      }
      var bead = e.target.closest("[data-bead]");
      if (bead) {
        selectWird(+bead.dataset.bead, false);
        return;
      }
      var toc = e.target.closest("[data-goto]");
      if (toc) {
        state.reader.activeWird = null;
        location.hash = "#/read/" + toc.dataset.goto;
        return;
      }
      var rm = e.target.closest("[data-remove-bookmark]");
      if (rm) {
        removeBookmark(+rm.dataset.removeBookmark, false);
        return;
      }
      var clearLast = e.target.closest("[data-clear-lastread]");
      if (clearLast) {
        state.lastRead = null;
        sset("lastRead", null);
        updateReadCtas();
        renderSavedView();
        toast("تم مسح آخر موضع قراءة");
        return;
      }
      // النقر على خلفية نافذة الحوار يغلقها
      if (e.target && e.target.tagName === "DIALOG" && e.target.classList.contains("sheet")) {
        e.target.close();
      }
    });

    /* لوحة المفاتيح داخل حبّات السبحة */
    $("#todayPanel").addEventListener("keydown", function (e) {
      var bead = e.target.closest(".bead");
      if (!bead) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        var cur = +bead.dataset.bead;
        var next = e.key === "ArrowLeft" ? cur + 1 : cur - 1;
        if (next < 1) next = 7;
        if (next > 7) next = 1;
        selectWird(next, true);
      }
    });

    /* البحث في الفهرس */
    var searchInput = $("#indexSearch");
    if (searchInput) {
      searchInput.addEventListener("input", function () { setIndexQuery(searchInput.value, false); });
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && searchInput.value) {
          e.preventDefault();
          setIndexQuery("", true);
        }
      });
    }
    var clearSearch = $("#indexClear");
    if (clearSearch) clearSearch.addEventListener("click", function () { setIndexQuery("", true); });

    /* الإعدادات في «عن الكتاب» */
    var saveToggle = $("#saveLastToggle");
    if (saveToggle) saveToggle.addEventListener("change", function () { setSetting("saveLast", saveToggle.checked); });
    var dialogSave = $("#dialogSaveLast");
    if (dialogSave) dialogSave.addEventListener("change", function () { setSetting("saveLast", dialogSave.checked); });

    /* مسح البيانات */
    var resetBtn = $("#resetDataBtn");
    if (resetBtn) resetBtn.addEventListener("click", function () { $("#confirmDialog").showModal(); });
    var confirmCancel = $("#confirmCancel");
    if (confirmCancel) confirmCancel.addEventListener("click", function () { $("#confirmDialog").close(); });
    var confirmReset = $("#confirmReset");
    if (confirmReset) confirmReset.addEventListener("click", function () {
      $("#confirmDialog").close();
      resetAllData();
    });

    /* الانتقال إلى صفحة */
    $("#jumpForm").addEventListener("submit", submitJump);
    $("#jumpCancel").addEventListener("click", function () { $("#jumpDialog").close(); });
    $("#jumpMinus").addEventListener("click", function () { stepJump(-1); });
    $("#jumpPlus").addEventListener("click", function () { stepJump(1); });
    $("#jumpInput").addEventListener("input", function () { $("#jumpError").hidden = true; });
    $("#jumpFirst").addEventListener("click", function () {
      var input = $("#jumpInput");
      input.value = "1";
      submitJump(null);
    });
    $("#jumpIndex").addEventListener("click", function () {
      var book = bookForPage(state.reader.page);
      var input = $("#jumpInput");
      input.value = String(book.id === "awrad" ? 95 : 54);
      submitJump(null);
    });
    $("#jumpInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submitJump(null); }
    });
    var jc = $("#jumpChapter");
    if (jc) jc.addEventListener("change", function () {
      if (!jc.value) return;
      $("#jumpInput").value = jc.value;
      submitJump(null);
    });

    /* شريط التنقل بين الصفحات */
    if (pageSlider) {
      pageSlider.addEventListener("input", function () {
        var book = bookForPage(state.reader.page);
        var v = clamp(parseInt(pageSlider.value, 10) || 1, 1, book.printedTotal);
        readerPageLabel.textContent = "صفحة " + ar(v);
        pageSlider.setAttribute("aria-valuetext", "صفحة " + ar(v) + " من " + ar(book.printedTotal));
        clearTimeout(sliderTimer);
        sliderTimer = setTimeout(function () { jumpFromSlider(v); }, 170);
      });
      pageSlider.addEventListener("change", function () {
        clearTimeout(sliderTimer);
        var book = bookForPage(state.reader.page);
        jumpFromSlider(clamp(parseInt(pageSlider.value, 10) || 1, 1, book.printedTotal));
      });
    }

    /* لوحة المفاتيح: القارئ */
    document.addEventListener("keydown", function (e) {
      if (document.querySelector("dialog[open]")) return;
      if (state.reader.open) {
        var tag = (e.target && e.target.tagName) || "";
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === "ArrowLeft" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) {
          e.preventDefault(); nextPage(false);
        } else if (e.key === "ArrowRight" || e.key === "PageUp" || (e.key === " " && e.shiftKey)) {
          e.preventDefault(); prevPage(false);
        } else if (e.key === "Escape") {
          e.preventDefault();
          $("#readerBack").click();
        } else if (e.key.toLowerCase() === "b") {
          e.preventDefault(); toggleBookmark();
        } else if ((e.key === "+" || e.key === "=") && state.reader.mode === "text") {
          e.preventDefault(); bumpFont(FONT_STEP);
        } else if ((e.key === "-" || e.key === "_") && state.reader.mode === "text") {
          e.preventDefault(); bumpFont(-FONT_STEP);
        }
      }
    });

    /* اللمس: السحب يمينًا/يسارًا للتقليب، وضمّ الإصبعين (القرصة) لتكبير النص وتصغيره */
    function touchDist(t) {
      var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }
    readerStage.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2 && readerEl.dataset.mode === "text") {
        state.reader.pinch = { d0: touchDist(e.touches), scale0: state.settings.fontScale || 1, last: state.settings.fontScale || 1 };
        state.reader.touch = null;
        return;
      }
      state.reader.pinch = null;
      if (e.touches.length !== 1) { state.reader.touch = null; return; }
      var t = e.touches[0];
      state.reader.touch = { x: t.clientX, y: t.clientY, time: Date.now() };
    }, { passive: true });
    readerStage.addEventListener("touchmove", function (e) {
      var p = state.reader.pinch;
      if (!p || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      var next = clamp(Math.round(p.scale0 * (touchDist(e.touches) / p.d0) * 20) / 20, FONT_MIN, FONT_MAX);
      p.last = next;
      readerEl.style.setProperty("--tx-scale", String(next));
    }, { passive: false });
    readerStage.addEventListener("touchend", function (e) {
      var p = state.reader.pinch;
      if (p) {
        if (!e.touches || e.touches.length < 2) {
          state.reader.pinch = null;
          setFontScale(p.last);
        }
        state.reader.touch = null;
        return;
      }
      var start = state.reader.touch;
      state.reader.touch = null;
      if (!start || !e.changedTouches || !e.changedTouches.length) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - start.x;
      var dy = t.clientY - start.y;
      if (Math.abs(dx) < 52 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
      if (Date.now() - start.time > 900) return;
      if (dx < 0) nextPage(false); else prevPage(false);
    }, { passive: true });
    readerStage.addEventListener("touchcancel", function () {
      var p = state.reader.pinch;
      state.reader.pinch = null;
      state.reader.touch = null;
      if (p) setFontScale(p.last);
    }, { passive: true });

    /* حجم الشاشة */
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (state.reader.open) {
          if (state.reader.mode === "text" && readerText && window.RIFAE_TYPESET) window.RIFAE_TYPESET.relayout(readerText);
        } else {
          initReveals($(".view.is-active"));
        }
      }, 160);
    });

    window.addEventListener("hashchange", handleRoute);
  }

  function stepJump(delta) {
    var input = $("#jumpInput");
    var max = parseInt(input.max, 10) || 1;
    var cur = parseInt(toEnglishDigits(input.value), 10);
    if (!isFinite(cur)) cur = 1;
    var next = clamp(cur + delta, 1, max);
    input.value = String(next);
    $("#jumpError").hidden = true;
    input.focus();
  }

  /* ------------------------------------------------------------------ */
  /* الإقلاع                                                             */
  /* ------------------------------------------------------------------ */
  function init() {
    readerEl = $("#reader");
    readerImg = $("#readerImg");
    readerPage = $("#readerPage");
    readerStage = $("#readerStage");
    readerTitle = $("#readerTitle");
    readerSub = $("#readerSub");
    readerProgress = $("#readerProgress");
    readerPageLabel = $("#readerPageLabel");
    bookmarkBtn = $("#readerBookmark");
    prevBtn = $("#readerPrev");
    nextBtn = $("#readerNext");
    readerText = $("#readerText");
    modeBtn = $("#readerModeBtn");
    modeLabel = $("#readerModeLabel");
    fontMinus = $("#fontMinus");
    fontPlus = $("#fontPlus");
    pageSlider = $("#pageSlider");
    jumpChapter = $("#jumpChapter");

    // الحالة الأولية: ورد اليوم المقترح
    state.selectedWird = todayInfo().wird.n;
    state.currentMain = "home";
    applyReaderSettings();
    syncSettingsUI();
    renderToday();
    renderAwradView();
    renderIndex();
    renderSavedView();
    updateReadCtas();
    bindEvents();

    // التوجيه الأولي دون إضافة تاريخ جديد
    if (!location.hash) {
      try { history.replaceState(null, "", "#/home"); } catch (e) { /* تجاهل */ }
    }
    var r = parseHash();
    if (r.view === "read") {
      state.lastMain = "home";
      openReader(r.page, { fromRoute: true });
    } else {
      state.currentMain = r.view;
      if (r.view === "home") renderToday();
      if (r.view === "awrad") renderAwradView();
      if (r.view === "index") renderIndex();
      if (r.view === "saved") renderSavedView();
      if (r.view === "about") syncSettingsUI();
      showView(r.view);
    }

    // تسجيل عامل الخدمة عند العمل عبر http/https
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () { /* تجاهل */ });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

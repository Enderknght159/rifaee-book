/* الأوراد المختارة — منطق التطبيق */
(function () {
  "use strict";

  var D = window.RIFAE_DATA;
  if (!D) return;

  /* ------------------------------------------------------------------ */
  /* وحدات النص: تقسيمة الفهرس (كل باب/ورد/فصل/حزب/فهرس = صفحة نص واحدة) */
  /* ------------------------------------------------------------------ */
  var TEXT_UNITS = (window.RIFAE_TEXT && window.RIFAE_TEXT.units) || [];
  function unitById(id) {
    for (var i = 0; i < TEXT_UNITS.length; i++) if (TEXT_UNITS[i].id === id) return TEXT_UNITS[i];
    return null;
  }
  function unitsOfBook(bookId) {
    return TEXT_UNITS.filter(function (u) { return u.book === bookId; });
  }
  function unitForPdf(pdf) {
    if (!TEXT_UNITS.length) return null;
    var list = unitsOfBook(pdf <= 98 ? "awrad" : "bard");
    var i;
    for (i = 0; i < list.length; i++) if (list[i].startPdf === pdf) return list[i];
    for (i = 0; i < list.length; i++) if (pdf >= list[i].startPdf && pdf <= list[i].endPdf) return list[i];
    return null;
  }
  function unitHash(u) { return "#/read/" + u.startPdf + "/" + u.id; }
  function locKeyFor(unit, pdf) { return unit ? "u:" + unit.id : "p:" + pdf; }
  function parseLocKey(key) {
    if (typeof key === "number") return key >= 1 && key <= D.totalPdfPages ? { type: "page", pdf: key } : null;
    key = String(key == null ? "" : key);
    if (key.indexOf("u:") === 0) { var u = unitById(key.slice(2)); return u ? { type: "unit", unit: u } : null; }
    var n = parseInt(key.replace(/^p:/, ""), 10);
    return (isFinite(n) && n >= 1 && n <= D.totalPdfPages) ? { type: "page", pdf: n } : null;
  }
  function locInfo(key) {
    var loc = parseLocKey(key);
    if (!loc) return null;
    if (loc.type === "unit") {
      var u = loc.unit, bk = D.books[u.book];
      var pf = printedPage(u.startPdf), pt = printedPage(u.endPdf);
      var lbl = pf == null ? bk.title : (pf === pt ? "ص " + ar(pf) : "ص " + ar(pf) + "–" + ar(pt));
      return { key: "u:" + u.id, href: unitHash(u), pdf: u.startPdf, unit: u, book: bk, title: u.title, label: lbl, printed: pf };
    }
    var pdf = loc.pdf, book = bookForPage(pdf);
    return { key: "p:" + pdf, href: "#/read/" + pdf, pdf: pdf, unit: null, book: book, title: sectionFor(pdf).title, label: pageLabel(pdf), printed: printedPage(pdf) };
  }
  function wirdHref(n, fallbackPdf) {
    var u = unitById("ward" + n);
    return u ? unitHash(u) : "#/read/" + fallbackPdf;
  }
  function unitPrintLabel(u) {
    var pf = printedPage(u.startPdf), pt = printedPage(u.endPdf);
    if (pf == null) return "";
    return pf === pt ? ar(pf) : ar(pf) + "–" + ar(pt);
  }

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
      mode: "text", // الوضع الأساسي دائمًا هو النص؛ التبديل إلى «صفحة الأصل» مؤقت داخل الجلسة
      fontScale: Math.round(fs * 10) / 10
    };
  }
  /* المواضع المحفوظة تُخزَّن كمفاتيح: "u:<unit-id>" لوحدة نصية أو "p:<pdf>" لصفحة أصل */
  function loadBookmarks() {
    var b = sget("bookmarks", []);
    if (!Array.isArray(b)) return [];
    var seen = {}, out = [];
    b.forEach(function (raw) {
      var loc = parseLocKey(raw);
      if (!loc) return;
      var key = loc.type === "unit" ? "u:" + loc.unit.id : "p:" + loc.pdf;
      if (seen[key]) return;
      seen[key] = true;
      out.push(key);
    });
    return out;
  }
  function loadLastRead() {
    var lr = sget("lastRead", null);
    if (!lr || typeof lr !== "object") return null;
    var raw = lr.key != null ? lr.key : (lr.unit ? "u:" + lr.unit : (lr.pdf != null ? "p:" + lr.pdf : null));
    var loc = raw != null ? parseLocKey(raw) : null;
    if (!loc) return null;
    return { key: loc.type === "unit" ? "u:" + loc.unit.id : "p:" + loc.pdf, at: +lr.at || 0 };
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
      drag: null,
      lastDragEnd: 0,
      unit: null,
      mode: "text"
    },
    readerSkipAnim: false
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
            '<a class="btn btn--paper" href="' + wirdHref(selected.n, selected.pdf) + '" data-read-wird="' + selected.n + '">اقرأ الورد ' + icon("arrow-left") + '</a>' +
            '<button type="button" class="btn btn--ghost-light' + (selectedDone ? " is-done" : "") + '" data-done-wird="' + selected.n + '" aria-pressed="' + (selectedDone ? "true" : "false") + '">' + icon("check") + (selectedDone ? "تمّ اليوم" : "علّمه مقروءًا") + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="today-foot">' +
          '<span>أتممتَ اليوم <strong>' + ar(count) + '</strong> من ٧ أوراد</span>' +
          '<span class="today-foot__note">توزيع الأيام اقتراحٌ لبدء اليوم بوردٍ واحد؛ والكتاب يذكر كلّ ورد: «كل يوم ١٠٠ مرة».</span>' +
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
            '<a class="btn btn--green btn--sm" href="' + wirdHref(w.n, w.pdf) + '" data-read-wird="' + w.n + '">اقرأ الورد</a>' +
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
    // الفهرس يُبنى على وحدات النص (تقسيمة الفهرس) ليعرف كل نتيجة بابها/وردها
    if (TEXT_UNITS.length) {
      TEXT_UNITS.forEach(function (u) {
        var items = [];
        (u.blocks || []).forEach(function (b) {
          var txt = "";
          if (b.type === "verse") txt = (b.sadr || "") + " " + (b.ajz || "");
          else if (b.type === "tocrow") txt = (b.title || "") + " " + (b.page || "");
          else txt = b.text || "";
          txt = String(txt || "").trim();
          if (!txt) return;
          var nm = buildNormMap(txt);
          if (!nm.norm) return;
          items.push({ type: b.type || "prose", raw: txt, norm: nm.norm, map: nm.map, page: b._p || u.startPdf });
        });
        if (!items.length) return;
        searchIndex.push({ unitId: u.id, pdf: u.startPdf, book: D.books[u.book], title: u.title, items: items });
      });
      return searchIndex;
    }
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
      var hitPage = pg.unitId ? (h.item.page || pg.pdf) : pg.pdf;
      var hitPrint = printedPage(hitPage);
      if (hitPrint == null) hitPrint = pg.print != null ? pg.print : hitPage;
      return '<li><button type="button" class="search-hit" data-goto="' + hitPage + '"' + (pg.unitId ? ' data-unit="' + pg.unitId + '"' : "") + '>' +
        '<span class="search-hit__meta"><span class="' + tagCls + '">' + esc(pg.book.title) + '</span>' +
        '<span class="search-hit__title">' + esc(pg.title) + '</span>' +
        '<span class="search-hit__page">ص ' + ar(hitPrint) + '</span></span>' +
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
        return '<li><button type="button" class="toc-row' + cls + '" data-goto="' + e.pdf + '" data-unit="' + e.id + '" data-entry="' + e.id + '">' +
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
      var rli = state.lastRead ? locInfo(state.lastRead.key) : null;
      if (rli) {
        var book = rli.book;
        var pdf = rli.pdf;
        var prog = Math.round(bookProgress(pdf));
        var img = book.id === "awrad"
          ? '<img class="resume__cover" src="assets/img/cover.webp" width="112" height="156" alt="">'
          : '<img class="resume__cover resume__cover--bard" src="assets/img/bard-title.png" width="112" height="156" alt="">';
        resume.innerHTML = '<div class="resume__card">' + img +
          '<div class="resume__body">' +
            '<p class="resume__label">متابعة القراءة</p>' +
            '<h2 class="resume__title" id="resumeHeading">' + esc(rli.title) + '</h2>' +
            '<p class="resume__meta">' + esc(book.title) + ' · ' + esc(rli.label) + ' · أُنجز ' + ar(prog) + '٪</p>' +
            '<div class="resume__bar" role="progressbar" aria-label="تقدّم القراءة في ' + esc(book.title) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + prog + '"><i style="width:' + prog + '%"></i></div>' +
          '</div>' +
          '<div class="resume__actions">' +
            '<a class="btn btn--paper" href="' + rli.href + '">تابع القراءة ' + icon("arrow-left") + '</a>' +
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
    listEl.innerHTML = items.map(function (key) {
      var li = locInfo(key);
      if (!li) return "";
      return '<li class="saved-item">' +
        '<span class="saved-item__mark" aria-hidden="true">' + icon("bookmark") + '</span>' +
        '<div class="saved-item__body">' +
          '<p class="saved-item__title">' + esc(li.title) + '</p>' +
          '<p class="saved-item__meta">' + esc(li.book.title) + ' · ' + esc(li.label) + '</p>' +
        '</div>' +
        '<a class="btn btn--green saved-item__open" href="' + li.href + '">فتح</a>' +
        '<button type="button" class="saved-item__remove" data-remove-bookmark="' + esc(li.key) + '" aria-label="إزالة ' + esc(li.title) + ' — ' + esc(li.label) + ' من المحفوظات">' + icon("trash") + '</button>' +
      '</li>';
    }).join("");
  }

  function removeBookmark(key, silent) {
    var i = state.bookmarks.indexOf(String(key));
    if (i < 0) return;
    state.bookmarks.splice(i, 1);
    sset("bookmarks", state.bookmarks);
    if (!silent) toast("أُزيل الموضع من المحفوظات");
    updateBookmarkUI();
    renderSavedView();
  }

  function updateReadCtas() {
    var li = state.lastRead ? locInfo(state.lastRead.key) : null;
    var href = li ? li.href : "#/read/5";
    var label = li ? "تابع القراءة" : "افتح الكتاب";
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

  /* حجم النص في وضع النص: ٨٠٪ إلى ٢٠٠٪ — بضمّ الإصبعين (قرصة) أو مفتاحي + و− في لوحة المفاتيح */
  var FONT_MIN = 0.8, FONT_MAX = 2.0, FONT_STEP = 0.1;
  function updateFontUI() {
    var s = state.settings.fontScale || 1;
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
    setReaderPage(state.reader.page, "none", { animate: false, replaceHash: false, keepScroll: false, unitId: state.reader.unit ? state.reader.unit.id : null });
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

  /* إنهاء أي سحب جارٍ وإعادة الصفحة إلى موضعها (يُستدعى عند تقليب الصفحة أو إغلاق القارئ) */
  function resetDragUI() {
    var d = state.reader.drag;
    if (d && d.peek && d.peek.parentNode) d.peek.parentNode.removeChild(d.peek);
    if (d && d.timer) clearTimeout(d.timer);
    state.reader.drag = null;
    if (readerPage) {
      readerPage.style.transition = "";
      readerPage.style.transform = "";
      readerPage.classList.remove("is-dragging");
    }
    if (readerStage) readerStage.classList.remove("is-swiping");
  }

  function updateModeUI(mode, hasText) {
    if (!modeBtn) return;
    var isText = mode === "text";
    var canToggle = !!hasText;
    modeBtn.disabled = !canToggle;
    if (modeLabel) modeLabel.textContent = isText ? "الأصل" : "النص";
    var use = modeBtn.querySelector("use");
    if (use) use.setAttribute("href", isText ? "#i-image" : "#i-text");
    var aria = !canToggle ? "هذه الصفحة من الطبعة الأصلية" : (isText ? "عرض صورة الصفحة من الطبعة الأصلية" : "العرض بنمط النص");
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
    var key = state.reader.mode === "text" && state.reader.unit ? "u:" + state.reader.unit.id : "p:" + state.reader.page;
    var on = state.reader.open && state.bookmarks.indexOf(key) >= 0;
    bookmarkBtn.setAttribute("aria-pressed", on ? "true" : "false");
    bookmarkBtn.setAttribute("aria-label", on ? "إزالة هذا الموضع من المحفوظات" : "حفظ هذا الموضع");
    bookmarkBtn.title = on ? "إزالة من المحفوظات" : "حفظ الموضع";
  }

  /* عرض موضع في القارئ:
     - وضع النص: وحدة نصية كاملة حسب تقسيمة الفهرس (opts.unitId، أو وحدة تحتوي الصفحة n). الصفحة n تصبح بداية الوحدة.
     - وضع صفحة الأصل: الصفحة المطبوعة n كما هي. */
  function setReaderPage(n, dir, opts) {
    opts = opts || {};
    // عند إتمام السحب تظهر الصفحة الجديدة مباشرةً بلا أنيميشن إضافي (الأنيميشن حدث أثناء السحب)
    var skipAnim = !!state.readerSkipAnim;
    state.readerSkipAnim = false;
    resetDragUI();
    n = clamp(Math.round(+n || 1), 1, D.totalPdfPages);
    var wantUnit = null;
    if (state.settings.mode !== "image" && TEXT_UNITS.length) {
      wantUnit = opts.unitId ? unitById(opts.unitId) : null;
      if (!wantUnit) wantUnit = unitForPdf(n);
    }
    var unit = wantUnit;
    var mode = unit ? "text" : "image";
    if (unit) n = unit.startPdf;
    state.reader.page = n;
    state.reader.unit = unit;
    state.reader.mode = mode;

    var info, sec, label, subText, hashStr, atStart, atEnd, prog = 0;
    var book, list = null, uidx = -1;
    var jumpEl = $("#readerJumpBtn");
    if (unit) {
      book = D.books[unit.book];
      list = unitsOfBook(unit.book);
      uidx = list.indexOf(unit);
      sec = { title: unit.title, book: unit.book };
      var range = unitPrintLabel(unit);
      info = { book: book, sub: book.title + (range ? " · ص " + range : "") + " · " + ar(uidx + 1) + " من " + ar(list.length) };
      label = unit.short || unit.title;
      subText = info.sub;
      hashStr = "#/read/" + unit.startPdf + "/" + unit.id;
      atStart = uidx <= 0;
      atEnd = uidx >= list.length - 1;
      var st = bookStart(book);
      prog = clamp(((unit.startPdf - st + 1) / (book.end - st + 1)) * 100, 0, 100);
    } else {
      info = readerPageNumbers(n);
      sec = sectionFor(n);
      book = info.book;
      label = pageLabel(n);
      subText = info.sub;
      hashStr = "#/read/" + n;
      atStart = n <= 1;
      atEnd = n >= D.totalPdfPages;
      var st2 = bookStart(book);
      if (n >= st2) prog = clamp(((n - st2 + 1) / (book.end - st2 + 1)) * 100, 0, 100);
      if (n === 98) prog = 100;
    }
    if (opts.replaceHash !== false) {
      try { history.replaceState(null, "", hashStr); } catch (e) { /* تجاهل */ }
    }
    readerTitle.textContent = sec.title;
    readerSub.textContent = subText;
    readerPageLabel.textContent = label;
    if (jumpEl) jumpEl.setAttribute("aria-label", (unit ? "الانتقال إلى باب أو صفحة — الحالي " : "الانتقال إلى صفحة — الحالية ") + label);

    // شريط التنقل: في وضع النص يتنقل بين وحدات الكتاب (تقسيمة الفهرس)، وفي وضع الأصل بين الصفحات المطبوعة
    if (pageSlider) {
      if (unit) {
        pageSlider.min = "1";
        pageSlider.max = String(list.length);
        pageSlider.value = String(uidx + 1);
        pageSlider.setAttribute("aria-valuetext", "الوحدة " + ar(uidx + 1) + " من " + ar(list.length) + ": " + unit.title);
      } else {
        var pr = printedPage(n);
        if (pr == null) pr = n < book.start ? 1 : book.printedTotal;
        pr = clamp(pr, 1, book.printedTotal);
        pageSlider.min = "1";
        pageSlider.max = String(book.printedTotal);
        pageSlider.value = String(pr);
        pageSlider.setAttribute("aria-valuetext", "صفحة " + ar(pr) + " من " + ar(book.printedTotal) + " في " + book.title);
      }
    }

    readerProgress.style.width = prog + "%";
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    var zonePrev = $("#readerZonePrev");
    var zoneNext = $("#readerZoneNext");
    if (zonePrev) zonePrev.disabled = atStart;
    if (zoneNext) zoneNext.disabled = atEnd;

    // زرّ التبديل بين النص وصفحة الأصل
    var TS = window.RIFAE_TYPESET;
    var canToggle = unit ? true : !!unitForPdf(n);
    readerEl.dataset.mode = mode;
    readerPage.classList.toggle("is-text", mode === "text");
    updateModeUI(mode, canToggle);
    updateFontUI();
    if (!opts.keepScroll) readerStage.scrollTop = 0;
    if (opts.animate && !skipAnim && navigator.vibrate) { try { navigator.vibrate(7); } catch (e) { /* تجاهل */ } }

    var token = ++state.reader.loadToken;
    readerPage.classList.remove("is-loaded", "anim-next", "anim-prev");
    readerImg.alt = sec.title + " — " + subText;
    var url = "pages/p" + pad3(n) + ".webp";

    if (mode === "text") {
      readerImg.onload = null;
      readerImg.onerror = null;
      readerImg.removeAttribute("src");
      readerText.hidden = false;
      // يبدأ الأنيميشن فورًا قبل بناء النص، حتى لا يتأخر ظهور الحركة أثناء التجهيز
      if (opts.animate && !skipAnim) animatePage(dir);
      var printedLabel = unitPrintLabel(unit);
      TS.render(readerText, unit, { label: sec.title + " — " + subText, printedLabel: printedLabel });
      readerPage.classList.add("is-loaded");
    } else {
      readerText.hidden = true;
      readerText.innerHTML = "";
      readerText._fnNotes = null;
      readerImg.onload = function () {
        if (token !== state.reader.loadToken) return;
        readerPage.classList.add("is-loaded");
        if (opts.animate && !skipAnim) animatePage(dir);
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
      state.lastRead = { key: locKeyFor(unit, n), at: Date.now() };
      sset("lastRead", state.lastRead);
      updateReadCtas();
      renderSavedView();
    }

    updateBookmarkUI();
    document.title = sec.title + " — الأوراد المختارة";

    // حفظ الورد المقروء تلقائيًا عند الوصول إلى وحدته (أو آخر صفحته في وضع الأصل)
    if (state.reader.activeWird) {
      var w = getWird(state.reader.activeWird);
      var reached = w && (unit ? unit.id === "ward" + w.n : n === w.endPdf);
      if (reached) {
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
      // كل فتح جديد للقارئ يبدأ بوضع النص
      state.settings.mode = "text";
      document.body.classList.add("reader-open");
      readerEl.hidden = false;
      setInert(true);
      applyReaderSettings();
    }
    applyReaderSettings();
    setReaderPage(page, "none", { animate: false, replaceHash: false, unitId: opts.unitId || null });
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
    state.reader.unit = null;
    state.reader.lastDragEnd = 0;
    resetDragUI();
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

  /* الانتقال إلى موضع: pdf مع اختياري وحدة نصية (unitId) */
  function goToPage(n, dir, keepWird, unitId) {
    if (!state.reader.open) return;
    if (!keepWird) state.reader.activeWird = null;
    n = clamp(+n || 1, 1, D.totalPdfPages);
    var targetUnit = null;
    if (state.settings.mode !== "image" && TEXT_UNITS.length) {
      targetUnit = unitId ? unitById(unitId) : unitForPdf(n);
    }
    var targetPdf = targetUnit ? targetUnit.startPdf : n;
    var same = targetPdf === state.reader.page && ((!targetUnit && !state.reader.unit) || (targetUnit && state.reader.unit && state.reader.unit.id === targetUnit.id));
    if (same && dir !== "next" && dir !== "prev") return;
    setReaderPage(targetPdf, dir, { animate: true, replaceHash: true, unitId: targetUnit ? targetUnit.id : null });
  }
  function nextPage(keepWird) {
    if (state.reader.mode === "text" && state.reader.unit) {
      var list = unitsOfBook(state.reader.unit.book);
      var i = list.indexOf(state.reader.unit);
      if (i < list.length - 1) goToPage(list[i + 1].startPdf, "next", keepWird, list[i + 1].id);
      return;
    }
    if (state.reader.page >= D.totalPdfPages) return;
    goToPage(state.reader.page + 1, "next", keepWird);
  }
  function prevPage(keepWird) {
    if (state.reader.mode === "text" && state.reader.unit) {
      var list = unitsOfBook(state.reader.unit.book);
      var i = list.indexOf(state.reader.unit);
      if (i > 0) goToPage(list[i - 1].startPdf, "prev", keepWird, list[i - 1].id);
      return;
    }
    if (state.reader.page <= 1) return;
    goToPage(state.reader.page - 1, "prev", keepWird);
  }

  function toggleBookmark() {
    if (!state.reader.open) return;
    var unit = state.reader.mode === "text" ? state.reader.unit : null;
    var key = locKeyFor(unit, state.reader.page);
    var i = state.bookmarks.indexOf(key);
    if (i >= 0) {
      state.bookmarks.splice(i, 1);
      sset("bookmarks", state.bookmarks);
      toast("أُزيل الموضع من المحفوظات");
    } else {
      state.bookmarks.push(key);
      sset("bookmarks", state.bookmarks);
      toast(unit ? "حُفظ الباب في محفوظاتي" : "حُفظت الصفحة في محفوظاتي");
    }
    updateBookmarkUI();
    renderSavedView();
  }

  /* ------------------------------------------------------------------ */
  /* نوافذ الحوار                                                        */
  /* ------------------------------------------------------------------ */
  /* إغلاق ناعم للنوافذ المنبثقة (حركة خروج ثم إغلاق فعلي) */
  function closeDialogAnimated(dlg) {
    if (!dlg || !dlg.open || dlg.classList.contains("is-closing")) return;
    if (prefersReduced()) { try { dlg.close(); } catch (e) { /* تجاهل */ } return; }
    dlg.classList.add("is-closing");
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      dlg.classList.remove("is-closing");
      try { dlg.close(); } catch (e) { /* تجاهل */ }
    }
    dlg.addEventListener("animationend", function onEnd(ev) {
      if (ev.target !== dlg) return;
      dlg.removeEventListener("animationend", onEnd);
      finish();
    });
    setTimeout(finish, 340);
  }

  /* قائمة أبواب الكتاب (تُستخدم في نافذة الانتقال وفي قائمة العنوان أسفل القارئ) */
  function pickListHTML(bookId, currentUnitId) {
    return unitsOfBook(bookId).map(function (u, i) {
      var r = unitPrintLabel(u);
      var cur = u.id === currentUnitId;
      return '<button type="button" style="animation-delay:' + (Math.min(i, 9) * 26) + 'ms" class="pick__item' + (cur ? " is-current" : "") + '" role="option" aria-selected="' + (cur ? "true" : "false") + '" data-unit="' + esc(u.id) + '" data-print="' + (printedPage(u.startPdf) || "") + '">' +
        '<span class="pick__num" aria-hidden="true">' + ar(i + 1) + '</span>' +
        '<span class="pick__title">' + esc(u.title) + '</span>' +
        (r ? '<span class="pick__meta">ص ' + r + '</span>' : '') +
        (cur ? '<span class="pick__check" aria-hidden="true">' + icon("check") + '</span>' : '') +
        '</button>';
    }).join("");
  }

  function openTitlesDialog() {
    var dlg = $("#titlesDialog");
    if (!dlg) return;
    var book = state.reader.mode === "text" && state.reader.unit ? D.books[state.reader.unit.book] : bookForPage(state.reader.page);
    var cur = state.reader.unit ? state.reader.unit.id : null;
    var list = unitsOfBook(book.id);
    $("#titlesTitle").textContent = "الأبواب والأوراد";
    $("#titlesSub").textContent = "«" + book.title + "» — " + ar(list.length) + " بابًا في الفهرس";
    $("#titlesList").innerHTML = pickListHTML(book.id, cur);
    dlg.showModal();
    var curEl = $("#titlesList .is-current");
    if (curEl && curEl.scrollIntoView) {
      setTimeout(function () { try { curEl.scrollIntoView({ block: "center" }); } catch (e) { /* تجاهل */ } }, 30);
    }
  }

  function openJumpDialog() {
    var dlg = $("#jumpDialog");
    var input = $("#jumpInput");
    var page = state.reader.page;
    var book = state.reader.mode === "text" && state.reader.unit ? D.books[state.reader.unit.book] : bookForPage(page);
    var printed = printedPage(page);
    var current = printed != null ? printed : 1;
    input.max = String(book.printedTotal);
    input.value = String(current);
    $("#jumpHint").textContent = "أنت في «" + book.title + "». اختر بابًا أو وردًا من القائمة، أو أدخل رقم الصفحة كما هو مطبوع (من ١ إلى " + ar(book.printedTotal) + ") للانتقال إلى موضعه.";
    $("#jumpError").hidden = true;
    $("#jumpError").textContent = "";
    // قائمة الأبواب والأوراد المخصصة (بدل القائمة المنسدلة الافتراضية)
    var pickBox = $("#jumpChapter");
    if (pickBox) {
      pickBox.innerHTML = unitsOfBook(book.id).map(function (u, i) {
        var r = unitPrintLabel(u);
        return '<button type="button" style="animation-delay:' + (Math.min(i, 8) * 22) + 'ms" class="pick__item" role="option" aria-selected="false" data-unit="' + esc(u.id) + '" data-print="' + (printedPage(u.startPdf) || "") + '">' +
          '<span class="pick__title">' + esc(u.title) + '</span>' +
          (r ? '<span class="pick__meta">ص ' + r + '</span>' : '') +
          '</button>';
      }).join("");
    }
    var pickLabel = $("#jumpPickLabel");
    if (pickLabel) pickLabel.textContent = "أو انتقل مباشرةً إلى بابٍ أو ورد في «" + book.title + "»";
    dlg.showModal();
    setTimeout(function () { input.focus(); input.select(); }, 40);
  }

  function jumpFromSlider(v) {
    if (!state.reader.open) return;
    if (state.reader.mode === "text" && state.reader.unit) {
      var list = unitsOfBook(state.reader.unit.book);
      var u = list[clamp(v, 1, list.length) - 1];
      if (!u || state.reader.unit.id === u.id) return;
      state.reader.activeWird = null;
      goToPage(u.startPdf, "none", false, u.id);
      return;
    }
    var book = bookForPage(state.reader.page);
    var pdf = clamp(v, 1, book.printedTotal) + (book.id === "awrad" ? 2 : 98);
    if (pdf === state.reader.page) return;
    state.reader.activeWird = null;
    goToPage(pdf, "none", false);
  }

  function submitJump(e, unitIdOpt) {
    if (e) e.preventDefault();
    var input = $("#jumpInput");
    var err = $("#jumpError");
    if (unitIdOpt) {
      var u = unitById(unitIdOpt);
      if (u) {
        closeDialogAnimated($("#jumpDialog"));
        state.reader.activeWird = null;
        goToPage(u.startPdf, "none", false, u.id);
        return;
      }
    }
    var book = state.reader.mode === "text" && state.reader.unit ? D.books[state.reader.unit.book] : bookForPage(state.reader.page);
    var val = parseInt(toEnglishDigits(input.value), 10);
    if (!isFinite(val) || val < 1 || val > book.printedTotal) {
      err.textContent = "أدخل رقمًا صحيحًا بين ١ و" + ar(book.printedTotal) + ".";
      err.hidden = false;
      input.focus();
      return;
    }
    var pdf = val + (book.id === "awrad" ? 2 : 98);
    closeDialogAnimated($("#jumpDialog"));
    state.reader.activeWird = null;
    goToPage(pdf, "none", false);
  }

  /* عرض حاشية عند الضغط على رقمها (أو قائمة حواشي الموضع غير المرتبطة بأرقام في النص) */
  function openFootnote(id, allOrphans) {
    var dlg = $("#fnDialog"), title = $("#fnTitle"), body = $("#fnBody");
    if (!dlg || !body) return;
    var info = readerText && readerText._fnNotes;
    var notes = info && info.notes ? info.notes : [];
    var list = [];
    if (allOrphans && info && info.orphans) {
      list = info.orphans.slice();
    } else if (id) {
      for (var i = 0; i < notes.length; i++) if (notes[i].id === id) { list = [notes[i]]; break; }
      if (!list.length && notes.length) list = notes.slice();
    } else {
      list = notes.slice();
    }
    if (title) {
      if (id && !allOrphans && list.length === 1) title.textContent = "حاشية " + (list[0].n ? "\u2066(" + list[0].n + ")\u2069" : "");
      else title.textContent = "حواشي هذا الموضع";
    }
    if (!list.length) {
      body.innerHTML = '<p class="fn-note__empty">لا توجد حاشية لهذا الرقم في هذا الموضع.</p>';
    } else {
      body.innerHTML = list.map(function (nt) {
        var num = nt.n ? '<span class="fn-note__num">\u2066(' + esc(nt.n) + ')\u2069</span>' : "";
        return '<div class="fn-note">' + num + '<p class="fn-note__text">' + esc(nt.text) + '</p></div>';
      }).join("");
    }
    dlg.showModal();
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
      if (isFinite(n) && n >= 1 && n <= D.totalPdfPages) {
        var uid = parts[2] ? decodeURIComponent(parts[2]) : null;
        if (uid && !unitById(uid)) uid = null;
        return { view: "read", page: n, unitId: uid };
      }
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
    if (panel) {
      // أنيميشن دخول الشاشة (ease-out ناعم) ثم إظهار العناصر تدريجيًا
      panel.classList.remove("view-enter");
      void panel.offsetWidth;
      panel.classList.add("view-enter");
      requestAnimationFrame(function () { initReveals(panel); });
    }
  }

  function handleRoute() {
    var r = parseHash();
    if (r.view === "read") {
      if (!state.reader.open) {
        openReader(r.page, { fromRoute: true, unitId: r.unitId });
      } else {
        // هل الرابط يشير إلى الموضع المعروض أصلًا؟
        var wantUnit = null;
        if (state.settings.mode !== "image" && TEXT_UNITS.length) {
          wantUnit = r.unitId ? unitById(r.unitId) : unitForPdf(r.page);
        }
        var same;
        if (wantUnit) same = !!(state.reader.unit && state.reader.unit.id === wantUnit.id);
        else same = state.reader.page === r.page && !state.reader.unit;
        if (!same) {
          state.reader.activeWird = null;
          setReaderPage(r.page, "none", { animate: false, replaceHash: false, unitId: r.unitId });
        }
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
    /* الضغط على رقم الحاشية (١) يفتح نص الحاشية */
    if (readerText) {
      readerText.addEventListener("click", function (e) {
        var fn = e.target.closest ? e.target.closest(".fn") : null;
        if (!fn) return;
        if (Date.now() - (state.reader.lastDragEnd || 0) < 350) return;
        openFootnote(fn.getAttribute("data-fn"));
      });
      readerText.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        var fn = e.target.closest ? e.target.closest(".fn") : null;
        if (!fn) return;
        e.preventDefault();
        e.stopPropagation();
        openFootnote(fn.getAttribute("data-fn"));
      });
    }
    $("#readerSettingsBtn").addEventListener("click", function () {
      syncSettingsUI();
      $("#settingsDialog").showModal();
    });
    $("#readerJumpBtn").addEventListener("click", function () {
      // في وضع النص: عنوان الباب يفتح قائمة الأبواب؛ وفي وضع الأصل: رقم الصفحة يفتح نافذة الانتقال
      if (state.reader.mode === "text" && state.reader.unit) openTitlesDialog();
      else openJumpDialog();
    });
    prevBtn.addEventListener("click", function () { prevPage(true); });
    nextBtn.addEventListener("click", function () { nextPage(true); });
    // الضغط على طرف الشاشة: يمين = السابق، يسار = التالي (مع تجاهل النقرة التي تعقب سحبًا)
    $("#readerZonePrev").addEventListener("click", function () {
      if (Date.now() - (state.reader.lastDragEnd || 0) < 350) return;
      prevPage(true);
    });
    $("#readerZoneNext").addEventListener("click", function () {
      if (Date.now() - (state.reader.lastDragEnd || 0) < 350) return;
      nextPage(true);
    });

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
        var gotoUnit = toc.dataset.unit ? unitById(toc.dataset.unit) : null;
        location.hash = gotoUnit ? unitHash(gotoUnit) : "#/read/" + toc.dataset.goto;
        return;
      }
      var pick = e.target.closest(".pick__item");
      if (pick) {
        var uid = pick.dataset.unit;
        if (pick.closest("#titlesList")) {
          var pu = unitById(uid);
          if (pu) {
            state.reader.activeWird = null;
            var td = $("#titlesDialog");
            if (td) closeDialogAnimated(td);
            goToPage(pu.startPdf, "none", false, pu.id);
          }
          return;
        }
        if (pick.closest("#jumpChapter")) {
          var pr = pick.dataset.print || "";
          if (pr) { var ji = $("#jumpInput"); if (ji) ji.value = pr; }
          submitJump(null, uid);
          return;
        }
      }
      var notesBtn = e.target.closest("[data-open-notes]");
      if (notesBtn) {
        openFootnote(null, true);
        return;
      }
      var rm = e.target.closest("[data-remove-bookmark]");
      if (rm) {
        removeBookmark(rm.dataset.removeBookmark, false);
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
        closeDialogAnimated(e.target);
      }
    });

    /* إغلاق النوافذ بحركة ناعمة: أزرار الإغلاق/الإرسال، ومفتاح Esc */
    document.addEventListener("submit", function (e) {
      var f = e.target;
      if (f && f.tagName === "FORM" && f.closest) {
        var d = f.closest("dialog.sheet");
        if (d) {
          e.preventDefault();
          if (f.id === "jumpForm") submitJump(null);
          else closeDialogAnimated(d);
        }
      }
    }, true);
    document.addEventListener("cancel", function (e) {
      var d = e.target;
      if (d && d.tagName === "DIALOG" && d.classList.contains("sheet")) {
        e.preventDefault();
        closeDialogAnimated(d);
      }
    }, true);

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
    if (confirmCancel) confirmCancel.addEventListener("click", function () { closeDialogAnimated($("#confirmDialog")); });
    var confirmReset = $("#confirmReset");
    if (confirmReset) confirmReset.addEventListener("click", function () {
      closeDialogAnimated($("#confirmDialog"));
      resetAllData();
    });

    /* الانتقال إلى صفحة */
    $("#jumpForm").addEventListener("submit", submitJump);
    $("#jumpCancel").addEventListener("click", function () { closeDialogAnimated($("#jumpDialog")); });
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
    /* اختيار بابٍ من القوائم المخصصة (قائمة العنوان أسفل القارئ، أو نافذة الانتقال) */
    var titlesClose = $("#titlesClose");
    if (titlesClose) titlesClose.addEventListener("click", function () { closeDialogAnimated($("#titlesDialog")); });

    /* شريط التنقل: بين وحدات النص (تقسيمة الفهرس) في وضع النص، وبين الصفحات المطبوعة في وضع الأصل */
    if (pageSlider) {
      pageSlider.addEventListener("input", function () {
        var v = parseInt(pageSlider.value, 10) || 1;
        if (state.reader.mode === "text" && state.reader.unit) {
          var list = unitsOfBook(state.reader.unit.book);
          var u = list[clamp(v, 1, list.length) - 1];
          if (u) {
            readerPageLabel.textContent = u.short || u.title;
            pageSlider.setAttribute("aria-valuetext", "الوحدة " + ar(v) + " من " + ar(list.length) + ": " + u.title);
          }
        } else {
          var book = bookForPage(state.reader.page);
          v = clamp(v, 1, book.printedTotal);
          readerPageLabel.textContent = "صفحة " + ar(v);
          pageSlider.setAttribute("aria-valuetext", "صفحة " + ar(v) + " من " + ar(book.printedTotal));
        }
        clearTimeout(sliderTimer);
        sliderTimer = setTimeout(function () { jumpFromSlider(v); }, 170);
      });
      pageSlider.addEventListener("change", function () {
        clearTimeout(sliderTimer);
        var v = parseInt(pageSlider.value, 10) || 1;
        if (!(state.reader.mode === "text" && state.reader.unit)) v = clamp(v, 1, bookForPage(state.reader.page).printedTotal);
        jumpFromSlider(v);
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

    /* السحب التفاعلي مثل معرض الصور:
       RTL: السحب نحو اليمين يجلب الصفحة التالية من اليسار، والسحب نحو اليسار يعيد السابقة من اليمين.
       تتحرك الصفحة مع الإصبع، وتعود إلى موضعها إن أُفلتت قبل المسافة/السرعة المطلوبة.
       وضمّ الإصبعين (القرصة) يكبّر النص ويصغّره. */
    function touchDist(t) {
      var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }
    /* الوحدة المجاورة في وضع النص (حسب الفهرس) أو الصفحة المجاورة في وضع الأصل */
    function neighborUnitOf(dir) {
      if (!(state.reader.mode === "text" && state.reader.unit)) return null;
      var list = unitsOfBook(state.reader.unit.book);
      var i = list.indexOf(state.reader.unit) + (dir === "next" ? 1 : -1);
      return (i >= 0 && i < list.length) ? list[i] : null;
    }
    function neighborOf(dir) {
      if (state.reader.mode === "text" && state.reader.unit) {
        var u = neighborUnitOf(dir);
        return u ? u.startPdf : null;
      }
      var p = state.reader.page + (dir === "next" ? 1 : -1);
      return (p >= 1 && p <= D.totalPdfPages) ? p : null;
    }
    function buildPeek(dir) {
      if (!neighborOf(dir)) return null;
      var peek = document.createElement("div");
      peek.className = "reader__peek";
      peek.setAttribute("aria-hidden", "true");
      peek.style.transform = "translate3d(" + (dir === "next" ? "-100%" : "100%") + ",0,0)";
      if (state.reader.mode === "text" && state.reader.unit && window.RIFAE_TYPESET) {
        var nu = neighborUnitOf(dir);
        if (!nu) return null;
        var holder = document.createElement("div");
        holder.className = "reader__text";
        peek.appendChild(holder);
        readerPage.appendChild(peek);
        window.RIFAE_TYPESET.render(holder, nu, { label: "", printedLabel: unitPrintLabel(nu) });
      } else {
        var target = neighborOf(dir);
        peek.classList.add("reader__peek--img");
        var img = document.createElement("img");
        img.className = "reader__peek-img";
        img.alt = "";
        img.draggable = false;
        img.src = "pages/p" + pad3(target) + ".webp";
        peek.appendChild(img);
        readerPage.appendChild(peek);
      }
      return peek;
    }
    function dragStart(x, y) {
      resetDragUI();
      state.reader.drag = {
        x: x, y: y, time: Date.now(), dx: 0, locked: false, dir: null,
        peek: null, neighbor: false, timer: null,
        W: Math.max(1, readerPage.clientWidth || readerStage.clientWidth)
      };
      state.reader.touch = { x: x, y: y, time: Date.now() };
    }
    function dragMove(x, y, ev) {
      var d = state.reader.drag;
      if (!d) return;
      var dx = x - d.x, dy = y - d.y;
      if (!d.locked) {
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
        d.locked = true;
        d.dir = dx > 0 ? "next" : "prev"; // RTL
        d.neighbor = !!neighborOf(d.dir);
        // عند أول/آخر وحدة: لا سحب ولا حركة إطلاقًا
        if (!d.neighbor) { d.blocked = true; return; }
        d.peek = buildPeek(d.dir);
        readerPage.classList.add("is-dragging");
        readerStage.classList.add("is-swiping");
      }
      if (d.blocked) return;
      if (ev && ev.cancelable) ev.preventDefault();
      d.dx = dx;
      var eff = clamp(dx, -d.W, d.W);
      readerPage.style.transform = "translate3d(" + eff + "px,0,0)";
    }
    function dragFinish(commit) {
      var d = state.reader.drag;
      state.reader.touch = null;
      if (!d) return;
      if (!d.locked || d.blocked) { resetDragUI(); return; }
      state.reader.lastDragEnd = Date.now();
      state.reader.drag = null;
      readerStage.classList.remove("is-swiping");
      var complete = !!commit && d.neighbor;
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        if (d.peek && d.peek.parentNode) d.peek.parentNode.removeChild(d.peek);
        readerPage.style.transition = "";
        readerPage.style.transform = "";
        readerPage.classList.remove("is-dragging");
        if (complete) {
          // الصفحة الجديدة ظهرت بالفعل أثناء السحب؛ لا نعيد تشغيل أنيميشن التقليب مرة ثانية
          state.readerSkipAnim = true;
          if (d.dir === "next") nextPage(false); else prevPage(false);
          state.readerSkipAnim = false;
        }
      }
      if (prefersReduced() || !d.W) { finish(); return; }
      var target = complete ? (d.dir === "next" ? d.W : -d.W) : 0;
      readerPage.style.transition = "transform 0.36s cubic-bezier(0.32, 0.72, 0, 1)";
      readerPage.style.transform = "translate3d(" + target + "px,0,0)";
      d.timer = setTimeout(finish, 400);
      readerPage.addEventListener("transitionend", function onEnd(ev) {
        if (ev.target !== readerPage || ev.propertyName !== "transform") return;
        readerPage.removeEventListener("transitionend", onEnd);
        finish();
      });
    }
    function shouldCommit(d) {
      var dist = Math.abs(d.dx), elapsed = Date.now() - d.time;
      var velocity = dist / Math.max(elapsed, 1);
      var threshold = Math.min(d.W * 0.26, 96);
      return dist > threshold || (velocity > 0.5 && dist > 26);
    }
    readerStage.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2 && readerEl.dataset.mode === "text") {
        state.reader.pinch = { d0: touchDist(e.touches), scale0: state.settings.fontScale || 1, last: state.settings.fontScale || 1 };
        state.reader.touch = null;
        resetDragUI();
        return;
      }
      state.reader.pinch = null;
      if (e.touches.length !== 1) { state.reader.touch = null; resetDragUI(); return; }
      var t = e.touches[0];
      dragStart(t.clientX, t.clientY);
    }, { passive: true });
    readerStage.addEventListener("touchmove", function (e) {
      var p = state.reader.pinch;
      if (p) {
        if (e.touches.length !== 2) return;
        if (e.cancelable) e.preventDefault();
        var next = clamp(Math.round(p.scale0 * (touchDist(e.touches) / p.d0) * 20) / 20, FONT_MIN, FONT_MAX);
        p.last = next;
        readerEl.style.setProperty("--tx-scale", String(next));
        return;
      }
      if (!e.touches || e.touches.length !== 1) return;
      dragMove(e.touches[0].clientX, e.touches[0].clientY, e);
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
      var d = state.reader.drag;
      if (!d) return;
      if (!d.locked) { dragFinish(false); return; }
      dragFinish(shouldCommit(d));
    }, { passive: true });
    readerStage.addEventListener("touchcancel", function () {
      var p = state.reader.pinch;
      state.reader.pinch = null;
      if (p) setFontScale(p.last);
      dragFinish(false);
    }, { passive: true });

    /* السحب بالفأرة على سطح المكتب (نفس السلوك) */
    readerStage.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || (e.target.closest && e.target.closest("button"))) return;
      dragStart(e.clientX, e.clientY);
      function onMove(ev) { dragMove(ev.clientX, ev.clientY, ev); }
      function onUp() {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        var d = state.reader.drag;
        if (!d) return;
        if (!d.locked) { dragFinish(false); return; }
        dragFinish(shouldCommit(d));
      }
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });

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
      openReader(r.page, { fromRoute: true, unitId: r.unitId });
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

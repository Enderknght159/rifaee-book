(async () => {
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = {};
  try {
    log.mode0 = $("#reader").dataset.mode;
    log.paper0 = !!$(".tx-paper");
    log.bayt0 = document.querySelectorAll(".tx-bayt").length;
    log.ferr0 = Math.max.apply(null, Array.from(document.querySelectorAll(".tx-bayt")).map((b) => {
      const s = b.querySelector(".tx-hemi--sadr .tx-fit"), a = b.querySelector(".tx-hemi--ajz .tx-fit");
      if (!s || !a) return 0;
      const rs = s.getBoundingClientRect(), ra = a.getBoundingClientRect();
      return Math.max(Math.abs(rs.left - ra.left), Math.abs(rs.right - ra.right));
    }));
    // التبديل إلى صفحة الأصل
    $("#readerModeBtn").click();
    await sleep(700);
    log.mode1 = $("#reader").dataset.mode;
    log.imgSrc1 = $("#readerImg").getAttribute("src");
    log.textHidden1 = $("#readerText").hidden;
    log.modeLabel1 = $("#readerModeLabel").textContent;
    log.loaded1 = $("#readerPage").classList.contains("is-loaded");
    // العودة إلى النص
    $("#readerModeBtn").click();
    await sleep(500);
    log.mode2 = $("#reader").dataset.mode;
    log.paper2 = !!$(".tx-paper");
    // الصفحة التالية
    $("#readerNext").click();
    await sleep(500);
    log.pageAfterNext = location.hash;
    log.label = $("#readerPageLabel").textContent;
    log.paperAfterNext = !!$(".tx-paper");
    // التكبير
    const fs0 = parseFloat(getComputedStyle($(".tx-paper")).fontSize);
    document.querySelector('[data-setting="zoom"][data-value="large"]').click();
    await sleep(600);
    const fs1 = parseFloat(getComputedStyle($(".tx-paper")).fontSize);
    log.zoom = [Math.round(fs0 * 10) / 10, Math.round(fs1 * 10) / 10, $("#reader").classList.contains("is-zoomed")];
    // المظهر
    document.querySelector('[data-setting="theme"][data-value="warm"]').click();
    await sleep(250);
    log.theme = $("#reader").dataset.theme;
    // الحفظ
    $("#readerBookmark").click();
    await sleep(150);
    log.bm = $("#readerBookmark").getAttribute("aria-pressed");
    // صفحة الغلاف: لا نص لها
    location.hash = "#/read/1";
    await sleep(900);
    log.p1 = { mode: $("#reader").dataset.mode, disabled: $("#readerModeBtn").disabled, hidden: $("#readerText").hidden, img: !!$("#readerImg").getAttribute("src") };
    // العودة للصفحة 58 للتأكد من حفظ الوضع
    location.hash = "#/read/58";
    await sleep(900);
    log.back58 = { mode: $("#reader").dataset.mode, theme: $("#reader").dataset.theme, zoomed: $("#reader").classList.contains("is-zoomed") };
  } catch (e) {
    log.error = String(e && e.stack || e);
  }
  return JSON.stringify(log);
})()

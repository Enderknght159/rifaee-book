/* بيانات كتاب «الأوراد المختارة» ويليه «برد العليل»
   الصفحات هنا هي أرقام صفحات ملف الكتاب المصوّر (١–١٥٥)،
   وأرقام «ص» هي أرقام الصفحات المطبوعة في الكتاب. */
(function () {
  "use strict";

  var BOOK_ONE = {
    id: "awrad",
    part: "الجزء الأول",
    title: "الأوراد المختارة",
    subtitle: "انتقاء من خصيصة الأعلام المحترمة",
    author: "الشيخ عبد الكريم الرفاعي",
    start: 3,
    end: 97,
    firstPrint: 1,
    lastPrint: 95,
    printedTotal: 95
  };

  var BOOK_TWO = {
    id: "bard",
    part: "الجزء الثاني",
    title: "برد العليل",
    subtitle: "نظم الإمام أبي عبد الله محمد بن سعيد البوصيري (٦٠٨–٦٩٦هـ)",
    author: "شرح وتعليق: بلال سامر الرفاعي",
    start: 99,
    end: 152,
    firstPrint: 1,
    lastPrint: 54,
    printedTotal: 54
  };

  /* كل مدخل: الكتاب، العنوان، ص PDF، ص المطبوعة، هل يظهر في الفهرس؟ */
  var entries = [
    { id: "awrad-cover", book: "awrad", title: "الغلاف", pdf: 1, print: null, toc: false, kind: "cover" },
    { id: "awrad-title", book: "awrad", title: "صفحة العنوان", pdf: 3, print: 1, toc: false, kind: "front" },
    { id: "awrad-rights", book: "awrad", title: "حقوق الطبع", pdf: 4, print: 2, toc: false, kind: "front" },
    { id: "muqaddima", book: "awrad", title: "المقدمة", pdf: 5, print: 3, toc: true, kind: "chapter", keywords: "مقدمة تعريف الكتاب الذكر" },
    { id: "ayat", book: "awrad", title: "أما الآيات فهي", pdf: 12, print: 10, toc: true, kind: "chapter", keywords: "آيات قرآن أدلة" },
    { id: "ahadith", book: "awrad", title: "وأما الأحاديث فمنها ما قاله النووي في الأذكار", pdf: 16, print: 14, toc: true, kind: "chapter", keywords: "أحاديث النووي الأذكار" },
    { id: "ward1", book: "awrad", title: "الورد الأول: أستغفر الله", pdf: 18, print: 16, toc: true, kind: "ward", wird: 1, keywords: "الاستغفار التوبة" },
    { id: "ward2", book: "awrad", title: "الورد الثاني: لا إله إلا الله الملك الحق المبين", pdf: 19, print: 17, toc: true, kind: "ward", wird: 2, keywords: "التوحيد الملك الحق المبين" },
    { id: "ward3", book: "awrad", title: "الورد الثالث: حسبنا الله ونعم الوكيل", pdf: 20, print: 18, toc: true, kind: "ward", wird: 3, keywords: "التوكل الوكيل" },
    { id: "ward4", book: "awrad", title: "الورد الرابع: لا حول ولا قوة إلا بالله", pdf: 20, print: 18, toc: true, kind: "ward", wird: 4, keywords: "الحول القوة كنز الجنة" },
    { id: "ward5", book: "awrad", title: "الورد الخامس: سبحان الله والحمد لله ولا إله إلا الله والله أكبر", pdf: 21, print: 19, toc: true, kind: "ward", wird: 5, keywords: "التسبيح التحميد التهليل التكبير" },
    { id: "ward6", book: "awrad", title: "الورد السادس: سبحان الله وبحمده، سبحان الله العظيم، أستغفر الله", pdf: 22, print: 20, toc: true, kind: "ward", wird: 6, keywords: "التسبيح الاستغفار الكلمتان" },
    { id: "ward7", book: "awrad", title: "الورد السابع: صلى الله عليه وسلم", pdf: 24, print: 22, toc: true, kind: "ward", wird: 7, keywords: "الصلاة على النبي المصطفى" },
    { id: "quran-duas", book: "awrad", title: "أدعية القرآن الكريم", pdf: 25, print: 23, toc: true, kind: "chapter", keywords: "أدعية قرآن دعاء" },
    { id: "hizb-nasr", book: "awrad", title: "حزب النصر لسيدنا أبي الحسن الشاذلي", pdf: 33, print: 31, toc: true, kind: "chapter", keywords: "حزب النصر الشاذلي" },
    { id: "nawawi-wird", book: "awrad", title: "ورد الإمام النووي", pdf: 37, print: 35, toc: true, kind: "chapter", keywords: "النووي ورد" },
    { id: "istighfar-kabir", book: "awrad", title: "الاستغفار الكبير", pdf: 43, print: 41, toc: true, kind: "chapter", keywords: "استغفار" },
    { id: "muzdawaja", book: "awrad", title: "المزدوجة الحسناء", pdf: 44, print: 42, toc: true, kind: "chapter", keywords: "المزدوجة الحسناء النبهاني أسماء الله الحسنى" },
    { id: "dua-yaafi", book: "awrad", title: "دعاء واستغاثة لسيدي عمر اليافي رضي الله عنه", pdf: 53, print: 51, toc: true, kind: "chapter", keywords: "دعاء استغاثة اليافي" },
    { id: "salat-azima", book: "awrad", title: "الصلاة العظيمة", pdf: 57, print: 55, toc: true, kind: "chapter", keywords: "الصلاة على النبي" },
    { id: "qasida-muhammadiyya", book: "awrad", title: "القصيدة المحمدية للإمام البوصيري", pdf: 58, print: 56, toc: true, kind: "chapter", keywords: "القصيدة المحمدية البوصيري" },
    { id: "adhkar", book: "awrad", title: "أذكار الصباح والمساء", pdf: 61, print: 59, toc: true, kind: "chapter", keywords: "أذكار الصباح المساء" },
    { id: "sighas", book: "awrad", title: "صيغ الصلاة على النبي ﷺ", pdf: 70, print: 68, toc: true, kind: "chapter", keywords: "الصلاة على النبي صيغ" },
    { id: "munajat", book: "awrad", title: "مناجاة للملا علي القاري", pdf: 75, print: 73, toc: true, kind: "chapter", keywords: "مناجاة الملا علي القاري" },
    { id: "safar", book: "awrad", title: "دعاء السفر", pdf: 87, print: 85, toc: true, kind: "chapter", keywords: "دعاء السفر" },
    { id: "yasin", book: "awrad", title: "سورة يس", pdf: 89, print: 87, toc: true, kind: "chapter", keywords: "يس سورة" },
    { id: "awrad-index", book: "awrad", title: "الفهرس", pdf: 97, print: 95, toc: true, kind: "index", keywords: "فهرس محتويات" },

    { id: "bard-title", book: "bard", title: "برد العليل", pdf: 99, print: 1, toc: false, kind: "front" },
    { id: "bard-rights", book: "bard", title: "حقوق الطبع", pdf: 100, print: 2, toc: false, kind: "front" },
    { id: "bard-muqaddima", book: "bard", title: "مقدمة", pdf: 101, print: 3, toc: true, kind: "chapter", keywords: "مقدمة شرح" },
    { id: "fasl1", book: "bard", title: "الفصل الأول: في الغزل وشكوى الغرام", pdf: 105, print: 7, toc: true, kind: "chapter", keywords: "الغزل شكوى الغرام" },
    { id: "fasl2", book: "bard", title: "الفصل الثاني: في التحذير من هوى النفس", pdf: 109, print: 11, toc: true, kind: "chapter", keywords: "هوى النفس التحذير" },
    { id: "fasl3", book: "bard", title: "الفصل الثالث: في مدح النبي ﷺ", pdf: 114, print: 16, toc: true, kind: "chapter", keywords: "مدح النبي" },
    { id: "fasl4", book: "bard", title: "الفصل الرابع: في مولده ﷺ", pdf: 122, print: 24, toc: true, kind: "chapter", keywords: "المولد النبوي مولده" },
    { id: "fasl5", book: "bard", title: "الفصل الخامس: في معجزاته ﷺ", pdf: 126, print: 28, toc: true, kind: "chapter", keywords: "المعجزات معجزاته" },
    { id: "fasl6", book: "bard", title: "الفصل السادس: في شرف القرآن ومدحه", pdf: 130, print: 32, toc: true, kind: "chapter", keywords: "شرف القرآن مدحه" },
    { id: "fasl7", book: "bard", title: "الفصل السابع: في إسرائه ومعراجه ﷺ", pdf: 134, print: 36, toc: true, kind: "chapter", keywords: "الإسراء المعراج" },
    { id: "fasl8", book: "bard", title: "الفصل الثامن: في جهاد النبي ﷺ", pdf: 138, print: 40, toc: true, kind: "chapter", keywords: "الجهاد جهاد النبي" },
    { id: "fasl9", book: "bard", title: "الفصل التاسع: في التوسل بالنبي ﷺ", pdf: 145, print: 47, toc: true, kind: "chapter", keywords: "التوسل" },
    { id: "fasl10", book: "bard", title: "الفصل العاشر: في المناجاة وعرض الحاجات", pdf: 148, print: 50, toc: true, kind: "chapter", keywords: "المناجاة عرض الحاجات" },
    { id: "bard-index", book: "bard", title: "الفهرس", pdf: 152, print: 54, toc: true, kind: "index", keywords: "فهرس محتويات" }
  ];

  var books = { awrad: BOOK_ONE, bard: BOOK_TWO };

  /* الأوراد السبعة: النص كما ورد في الكتاب، وتكرارها اليومي مئة مرة */
  var awrad = [
    {
      n: 1,
      day: "السبت",
      dayIndex: 6,
      name: "الورد الأول",
      title: "أستغفر الله",
      label: "الاستغفار",
      count: "كل يوم ١٠٠ مرة",
      pdf: 18,
      endPdf: 18,
      source: "سورة نوح ١٠–١٢، وحديث «من لزم الاستغفار…» — رواه أبو داود والنسائي وابن ماجه والحاكم والبيهقي.",
      note: "من لزم الاستغفار جعل الله له من كل همّ فرجًا، ومن كل ضيق مخرجًا، ورزقه من حيث لا يحتسب."
    },
    {
      n: 2,
      day: "الأحد",
      dayIndex: 0,
      name: "الورد الثاني",
      title: "لا إله إلا الله الملك الحق المبين",
      label: "كلمة التوحيد",
      count: "كل يوم ١٠٠ مرة",
      pdf: 19,
      endPdf: 19,
      source: "أثر عن سيدنا علي بن أبي طالب رضي الله عنه، أورده المصنف في فضل هذه الكلمة.",
      note: "كنز من كنوز الجنة، وتفتح به أبواب الفرج لمن قالها بصدق وإخلاص."
    },
    {
      n: 3,
      day: "الاثنين",
      dayIndex: 1,
      name: "الورد الثالث",
      title: "حسبنا الله ونعم الوكيل",
      label: "التوكل",
      count: "كل يوم ١٠٠ مرة",
      pdf: 20,
      endPdf: 20,
      source: "سورة آل عمران، الآية ١٧٣.",
      note: "قالها إبراهيم عليه السلام حين أُلقي في النار، وقالها أصحاب النبي ﷺ حين قيل لهم: إن الناس قد جمعوا لكم."
    },
    {
      n: 4,
      day: "الثلاثاء",
      dayIndex: 2,
      name: "الورد الرابع",
      title: "لا حول ولا قوة إلا بالله",
      label: "كنز من كنوز الجنة",
      count: "كل يوم ١٠٠ مرة",
      pdf: 20,
      endPdf: 21,
      source: "عن أبي موسى الأشعري رضي الله عنه، عن النبي ﷺ: «ألا أدلك على كنز من كنوز الجنة؟» — رواه البخاري ومسلم.",
      note: "كلمة استسلام واستعانة: لا تحوّل ولا قوة إلا بالله العلي العظيم."
    },
    {
      n: 5,
      day: "الأربعاء",
      dayIndex: 3,
      name: "الورد الخامس",
      title: "سبحان الله والحمد لله ولا إله إلا الله والله أكبر",
      label: "الباقيات الصالحات",
      count: "كل يوم ١٠٠ مرة",
      pdf: 21,
      endPdf: 21,
      source: "عن سمرة بن جندب رضي الله عنه، عن النبي ﷺ: «أفضل الكلام أربع…» — رواه مسلم.",
      note: "أربع كلمات هنّ أفضل الكلام، وأحبّه إلى الله سبحانه."
    },
    {
      n: 6,
      day: "الخميس",
      dayIndex: 4,
      name: "الورد السادس",
      title: "سبحان الله وبحمده، سبحان الله العظيم، أستغفر الله",
      label: "الكلمتان والاستغفار",
      count: "كل يوم ١٠٠ مرة",
      pdf: 22,
      endPdf: 23,
      source: "عن أبي هريرة رضي الله عنه، عن النبي ﷺ: «كلمتان خفيفتان على اللسان…» — رواه البخاري ومسلم.",
      note: "كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن."
    },
    {
      n: 7,
      day: "الجمعة",
      dayIndex: 5,
      name: "الورد السابع",
      title: "صلى الله عليه وسلم",
      label: "الصلاة على النبي ﷺ",
      count: "كل يوم ١٠٠ مرة",
      pdf: 24,
      endPdf: 24,
      source: "سورة الأحزاب، الآية ٥٦، وحديث «من صلى عليّ واحدة صلى الله عليه عشرًا» — رواه مسلم.",
      note: "من صلى على النبي ﷺ واحدة صلى الله عليه بها عشرًا."
    }
  ];

  /* ملاحظة: هذا التوزيع اقتراح من التطبيق لبدء اليوم بورد واحد،
     والكتاب يذكر عند الأوراد السبعة جميعًا: «كل يوم ١٠٠ مرة». */
  var dayNames = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var monthNames = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var moreAwrad = [
    { title: "أدعية القرآن الكريم", pdf: 25, print: 23, meta: "من سورة الفاتحة إلى خواتيم المعوذتين" },
    { title: "أذكار الصباح والمساء", pdf: 61, print: 59, meta: "من كتاب الأذكار للإمام النووي" },
    { title: "صيغ الصلاة على النبي ﷺ", pdf: 70, print: 68, meta: "ثماني صيغ مأثورة" },
    { title: "حزب النصر", pdf: 33, print: 31, meta: "لسيدنا أبي الحسن الشاذلي" },
    { title: "ورد الإمام النووي", pdf: 37, print: 35, meta: "رضي الله عنه" }
  ];

  window.RIFAE_DATA = {
    totalPdfPages: 155,
    books: books,
    bookOrder: ["awrad", "bard"],
    entries: entries,
    awrad: awrad,
    moreAwrad: moreAwrad,
    dayNames: dayNames,
    monthNames: monthNames
  };
})();

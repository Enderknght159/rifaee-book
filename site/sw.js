/* عامل الخدمة لتطبيق «الأوراد المختارة» — تخزين مؤقت للعمل دون اتصال */
var CACHE = "rifaee-book-v6";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./assets/css/app.css",
  "./assets/js/data.js",
  "./assets/js/text.js",
  "./assets/js/text-data.js",
  "./assets/js/app.js",
  "./assets/fonts/HacenAlgeria.ttf",
  "./assets/fonts/HacenAlgeriaHD.ttf",
  "./assets/fonts/Amiri-Regular-ar.woff2",
  "./assets/fonts/Amiri-Regular-latin.woff2",
  "./assets/fonts/Amiri-Bold-ar.woff2",
  "./assets/fonts/Amiri-Bold-latin.woff2",
  "./assets/img/cover.webp",
  "./assets/img/bard-title.png",
  "./assets/img/logo-color.png",
  "./assets/img/logo-white.png",
  "./assets/img/bg-haze-960.jpg",
  "./assets/img/bg-haze-1920.jpg",
  "./assets/img/pattern-stars.svg",
  "./assets/img/icon-192.png",
  "./assets/img/icon-512.png",
  "./assets/img/icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // التنقل: من الكاش أولًا (التطبيق صفحة واحدة) ثم الشبكة
  if (req.mode === "navigate") {
    event.respondWith(
      caches.match("./index.html").then(function (cached) { return cached || fetch(req); })
    );
    return;
  }

  // بقية الملفات: الكاش أولًا ثم الشبكة مع تخزين النسخة الجديدة
  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok && !url.pathname.endsWith("/sw.js")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html");
      });
    })
  );
});

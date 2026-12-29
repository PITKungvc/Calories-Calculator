// CalSnap Service Worker - PWA standalone + ใช้งานออฟไลน์ (cache ก่อน อัปเดตเบื้องหลัง)
const CACHE_NAME = 'calsnap-v72';
const PRECACHE = ['/', '/manifest.json', '/js/adaptive-tdee.js', '/js/muscle-map.js', '/js/exercise-animator.js', '/js/exercises.js', '/js/workout.js', '/js/workout-nutrition.js', '/js/body-progress.js', '/js/food-camera.js', '/js/onboarding.js', '/js/mascot-coach.js', '/js/account-switcher.js', '/js/sync-merge.js', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/assets/nutrients/protein.jpg', '/assets/nutrients/carbs.jpg', '/assets/nutrients/fat.jpg', '/assets/nutrients/sugar.jpg', '/assets/nutrients/sodium.jpg', '/assets/nutrients/fiber.jpg', '/assets/mascot/panhoon-logo-nobg.png', '/assets/mascot/mascot-wave-nobg.png', '/assets/mascot/mascot-flex-nobg.png', '/assets/mascot/mascot-cheer-nobg.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => clients.claim())
  );
});

// HTML navigation ใช้ Network-First เพื่อให้เห็นอัปเดตล่าสุดทันที ส่วน static assets ใช้ cache ก่อนแล้วอัปเดตเบื้องหลัง
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  const url = new URL(req.url);
  // ไม่แคช API เพราะต้องเป็นข้อมูลสดเสมอ
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  // ไม่แคชเรื่อง login: คำตอบจาก Supabase และ URL ขากลับที่มี ?code=
  if (url.hostname.endsWith('.supabase.co') || url.searchParams.has('code')) return;

  const isHtmlNav = req.mode === 'navigate' || (url.origin === location.origin && (url.pathname === '/' || url.pathname === '/index.html'));
  if (isHtmlNav) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('/')))
    );
    return;
  }

  const cached = caches.match(req);
  const fresh = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone();
      return caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {}).then(() => res);
    }
    return res;
  });

  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(
    cached.then((hit) => hit || fresh.catch(() => Response.error()))
  );
});

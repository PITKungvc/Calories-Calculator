// CalSnap Service Worker - PWA standalone + ใช้งานออฟไลน์ (cache ก่อน อัปเดตเบื้องหลัง)
const CACHE_NAME = 'calsnap-v39';
const PRECACHE = ['/', '/manifest.json', '/js/adaptive-tdee.js', '/js/muscle-map.js', '/js/exercise-animator.js', '/js/exercises.js', '/js/workout.js', '/js/workout-nutrition.js', '/js/body-progress.js', '/js/onboarding.js', '/js/account-switcher.js', '/js/sync-merge.js', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/assets/nutrients/protein.jpg', '/assets/nutrients/carbs.jpg', '/assets/nutrients/fat.jpg', '/assets/nutrients/sugar.jpg', '/assets/nutrients/sodium.jpg', '/assets/nutrients/fiber.jpg'];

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

// ใช้ของในเครื่องก่อนแล้วอัปเดตเบื้องหลัง (เวอร์ชันใหม่จะเห็นในการเปิดครั้งถัดไป)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  const url = new URL(req.url);
  // ไม่แคช API เพราะต้องเป็นข้อมูลสดเสมอ
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  // ไม่แคชเรื่อง login: คำตอบจาก Supabase และ URL ขากลับที่มี ?code=
  if (url.hostname.endsWith('.supabase.co') || url.searchParams.has('code')) return;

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
    cached.then((hit) => hit || fresh.catch(() => (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  );
});

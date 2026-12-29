// PEA Survey v2 — service worker: ใช้งานออฟไลน์ + จำภาพแผนที่ที่เคยเปิด
const CACHE = 'pea-survey-v2-38';
const TILES = 'pea-survey-tiles-v1';
const MAX_TILES = 3000;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './config.js',
  './js/app.js', './js/labels.js', './js/wires.js', './js/dfc.js', './js/geo.js', './js/gismap.js', './js/gispack.js', './js/export.js', './js/cloud.js', './js/advisor.js', './js/demo.js', './js/guide.js', './js/icons.js', './data/catalog.js',
  './fonts/fonts.css', './fonts/plexthai-400-thai.woff2', './fonts/plexthai-400-latin.woff2', './fonts/plexthai-500-thai.woff2', './fonts/plexthai-500-latin.woff2',
  './fonts/plexthai-600-thai.woff2', './fonts/plexthai-600-latin.woff2', './fonts/plexthai-700-thai.woff2', './fonts/plexthai-700-latin.woff2',
  './icons/logo.svg', './icons/icon-v2-192.png', './icons/icon-v2-512.png', './icons/favicon-v2-64.png', './icons/apple-touch-v2-180.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const isTile = u => /tile\.openstreetmap\.org|arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery|gisne2\.pea\.co\.th\/arcgis\/rest\/services\/\w+\/MapServer\/tile\//.test(u);
let trimAt = 0; /* ล้างภาพแผนที่เกินโควตา อย่างมากนาทีละครั้ง (เดิมนับทั้งแคชทุกภาพที่โหลด ทำให้เลื่อนแผนที่หน่วง) */
async function trimTiles() { if (Date.now() - trimAt < 60000) return; trimAt = Date.now(); const c = await caches.open(TILES), k = await c.keys(); for (let i = 0; i < k.length - MAX_TILES; i++) await c.delete(k[i]) }
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/supabase\.co$/.test(url.hostname)) return; // ข้อมูลออนไลน์ไม่แคช
  if (url.hostname === 'gisne2.pea.co.th' && url.pathname.endsWith('/export')) return; // ภาพระบบไฟฟ้าเดิม: ทุกครั้งที่เลื่อน URL ไม่ซ้ำ — แคชแล้วเต็มเครื่องเปล่าๆ
  if (isTile(req.url)) { // ภาพแผนที่: ใช้ของในเครื่องก่อน แล้วค่อยโหลดใหม่
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); trimTiles() } return r }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  const shell = url.origin === location.origin && (req.mode === 'navigate' || /\.(html|js|css)$/.test(url.pathname) || url.pathname.endsWith('/'));
  if (shell) { // ตัวแอป: เน็ตก่อน (ได้เวอร์ชันใหม่ทันที) ออฟไลน์ใช้แคช
    e.respondWith(fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-store' }).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(h => h || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(h => h || fetch(req).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)) } return r })));
});

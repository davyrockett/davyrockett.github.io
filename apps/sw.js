// Offline copy of the app suite's home screen (www.davyrockett.com/apps/).
// Each app keeps its own offline copy (its own sw.js); this one only covers the launcher and the icons.
//
// Opens straight from the saved copy (page, its styles and script, icons, Google Fonts), then looks for a newer
// page in the background. Until 2026-12-16 it asked the internet first, so on a weak phone signal the screen stayed
// blank for many seconds (David: "taking so long to open").
// A newer page is saved only together with the exact styles and script it names (launcher.js?v=<commit>), so the
// page and its script always match; then the open screen is told (launcher.js reloads if it was just opened).
const CACHE = 'davyrockett-apps-v36';
const APPS = ['rundown', 'first-frets', 'first-beats', 'first-keys', 'first-strums', 'page-fright', 'lip-service', 'jam-session', 'memory-lane', 'song-party', 'session-notes',
  'sos-band-editor', 'sos-band', 'ge150-presets', 'health-log', 'z4-log', 'call-time', 'launch-control', 'off-book', 'brain-dump'];
const STATIC = [
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/apple-touch-icon.png',
  '../images/logo.png',
  '../images/figure.png',
  ...APPS.map((a) => `../${a}/icons/icon-192.png`),
];
// Same address as the <link> in index.html: a slow answer from Google held up the whole screen.
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Questrial&display=swap';
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const PAGE = new URL('./', location).href;
const HOME = new URL('./', location).pathname;   // /apps/

// Saves one version of the page with the styles and scripts it names. Nothing is saved unless all of them arrive.
async function saveVersion(pageRes) {
  const html = await pageRes.clone().text();
  const refs = [...html.matchAll(/<(?:link[^>]*rel="stylesheet"[^>]*href|script[^>]*src)="([^"]+)"/g)]
    .map((m) => new URL(m[1], PAGE))
    .filter((u) => u.origin === location.origin && u.pathname.startsWith(HOME));
  const files = await Promise.all(refs.map(async (u) => {
    const res = await fetch(u.href, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${u.pathname} ${res.status}`);
    return [u.href, res];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([url, res]) => cache.put(url, res)));
  await cache.put(PAGE, pageRes);
  // Drop the styles and scripts of older versions (launcher.js?v=<old commit>).
  const keep = new Set(files.map(([url]) => url));
  const paths = new Set(refs.map((u) => u.pathname));
  for (const req of await cache.keys()) {
    if (paths.has(new URL(req.url).pathname) && !keep.has(req.url)) await cache.delete(req);
  }
}

// Looks for a newer page; true when one was saved. One check at a time.
let checking = null;
function checkForUpdate() {
  if (checking) return checking;
  checking = (async () => {
    try {
      const res = await fetch(PAGE, { cache: 'no-cache', credentials: 'same-origin' });
      if (!res.ok) return false;
      const saved = await caches.match(PAGE);
      if (saved && (await saved.text()) === (await res.clone().text())) return false;
      await saveVersion(res);
      return true;
    } catch { return false; }   // offline or a weak signal: try again next time
    finally { checking = null; }
  })();
  return checking;
}

async function tellScreens() {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'apps-updated' });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(STATIC);
    const page = await fetch(PAGE, { cache: 'no-cache', credentials: 'same-origin' });
    if (!page.ok) throw new Error(`page ${page.status}`);
    await saveVersion(page);
    try { await cache.put(FONT_CSS, await fetch(FONT_CSS, { mode: 'no-cors' })); } catch { /* saved on first use instead */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('davyrockett-apps-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The screen asks when it comes back to the front, and from Settings → Updates (with a reply port).
self.addEventListener('message', (event) => {
  if (event.data !== 'check') return;
  event.waitUntil(checkForUpdate().then((updated) => {
    if (event.ports[0]) event.ports[0].postMessage(updated);
    else if (updated) return tellScreens();
  }));
});

const save = (key, res) => { const copy = res.clone(); return caches.open(CACHE).then((c) => c.put(key, copy)); };

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Google Fonts never change at the same address: saved copy first, internet only the first time.
  if (FONTS.test(request.url)) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok || res.type === 'opaque') event.waitUntil(save(request, res));
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;

  // The page: saved copy at once, newer one looked for in the background.
  if (request.mode === 'navigate') {
    event.respondWith(caches.match(PAGE).then((hit) => {
      if (hit) {
        event.waitUntil(checkForUpdate().then((updated) => updated && tellScreens()));
        return hit;
      }
      return fetch(request).then((res) => {
        if (res.ok) event.waitUntil(saveVersion(res.clone()).catch(() => {}));
        return res;
      });
    }));
    return;
  }

  // This screen's own styles and script: the exact saved version the page names.
  if (url.pathname.startsWith(HOME) && (request.destination === 'style' || request.destination === 'script')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) event.waitUntil(save(request, res));
      return res;
    }).catch(() => caches.match(request, { ignoreSearch: true }))));
    return;
  }

  // Icons and pictures: saved copy at once, refreshed in the background for next time.
  if (request.destination === 'image') {
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => {
      const fresh = fetch(request).then((res) => (res.ok ? save(request, res).then(() => res) : res));
      if (hit) { event.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh;
    }));
    return;
  }

  // Everything else (gigs.json, the TV script, …): internet first, saved copy when offline, as before.
  event.respondWith(
    fetch(request)
      .then((res) => { if (res.ok) event.waitUntil(save(request, res)); return res; })
      .catch(() => caches.match(request, { ignoreSearch: true }))
  );
});

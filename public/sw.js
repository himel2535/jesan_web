/// <reference lib="webworker" />

/*
 * Offline shell (DECISIONS.md, "PWA offline"):
 *  - pages: network-first; every good page is kept (as a clean, non-redirected copy) so a visited or
 *    warmed page opens with no network. An unknown page falls back to the nearest known one.
 *  - /_next/static: cache-first (file names carry a hash, so they never change).
 *  - /api/v1 GET: network-first, last good answer as fallback. A miss is a real network error so
 *    the app's own offline reader (IndexedDB) can answer.
 *  - Next's client navigations (RSC fetches) are left alone: offline they fail, and Next then does
 *    a normal page load, which lands here.
 *  - A signed-out user's data never stays: the app sends `clear-caches` on logout.
 */

const VERSION = 'jesan-v4';
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const API = `${VERSION}-api`;
const ALL = [PAGES, ASSETS, API];

const NAVIGATION_TIMEOUT_MS = 6000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(ASSETS)
      .then((cache) => cache.addAll(['/icons/icon-192x192.png', '/icons/icon-512x512.png'])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !ALL.includes(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

/** A copy that may be served for any request: a redirected response is refused for navigations. */
async function cleanCopy(response) {
  const body = await response.clone().blob();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  return new Response(body, { status: 200, statusText: 'OK', headers });
}

function isHtml(response) {
  return (response.headers.get('content-type') || '').includes('text/html');
}

/** `true` when the page was kept. */
async function storePage(request, response) {
  if (!response.ok || !isHtml(response)) return false;
  const finalUrl = new URL(response.url || request.url);
  if (finalUrl.pathname.startsWith('/login')) return false;
  const copy = await cleanCopy(response);
  const cache = await caches.open(PAGES);
  const key = (u) => new URL(u.pathname, self.location.origin).href;
  await cache.put(key(finalUrl), copy.clone());
  const asked = new URL(request.url);
  if (asked.pathname !== finalUrl.pathname) await cache.put(key(asked), copy.clone());
  await keepTemplate(finalUrl.pathname, copy);
  return true;
}

/**
 * A record's page (`.../sales/<id>`) is the same page for every record: the record's id is the only
 * thing in it that differs, and its data is fetched by the page itself. One kept copy per kind of
 * record (the "template") therefore opens any record offline, with its id put in place of the
 * kept one (see `fromNearest`).
 */
const TEMPLATE_PREFIX = '/__template__';

function templateKey(parentPath) {
  return new URL(TEMPLATE_PREFIX + parentPath, self.location.origin).href;
}

async function keepTemplate(pathname, copy) {
  const parts = pathname.split('/').filter(Boolean);
  const id = parts.pop();
  if (!id || !RECORD_ID.test(id)) return;
  const headers = new Headers(copy.headers);
  headers.set('X-Template-Id', id);
  const body = await copy.clone().blob();
  const cache = await caches.open(PAGES);
  await cache.put(templateKey('/' + parts.join('/')), new Response(body, { status: 200, headers }));
}

async function cachedPage(pathname) {
  const cache = await caches.open(PAGES);
  return cache.match(new URL(pathname, self.location.origin).href, { ignoreVary: true });
}

function offlineNotice() {
  const html =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Offline</title><body style="font-family:system-ui;padding:2rem;text-align:center">' +
    '<h1>Offline</h1><p>This page is not saved on this device yet. Connect to the internet and wait a little, then try again.</p>' +
    '<p>এই পেজটা এখনো এই ডিভাইসে রাখা হয়নি। নেট চালু করে একটু অপেক্ষা করুন, তারপর আবার চেষ্টা করুন।</p>' +
    '<p><a href="/">Home</a></p></body>';
  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

const RECORD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A page never opened or kept: only a record's page (`.../sales/<id>`) may be made from the kept
 * template of its kind (its id put in place). Any other page served in another's place would run
 * with the wrong page's data and break, so the user is told plainly instead.
 */
async function fromNearest(pathname) {
  const exact = await cachedPage(pathname);
  if (exact) return exact;
  const parts = pathname.split('/').filter(Boolean);
  const last = parts.pop();
  if (last && RECORD_ID.test(last)) {
    const cache = await caches.open(PAGES);
    const template = await cache.match(templateKey('/' + parts.join('/')));
    const was = template && template.headers.get('X-Template-Id');
    if (template && was) {
      const html = (await template.text()).split(was).join(last);
      const headers = new Headers(template.headers);
      headers.delete('X-Template-Id');
      headers.delete('content-length');
      return new Response(html, { status: 200, statusText: 'OK', headers });
    }
  }
  return offlineNotice();
}

async function navigate(request) {
  const url = new URL(request.url);
  const known = await cachedPage(url.pathname);
  if (self.navigator && self.navigator.onLine === false) return known || fromNearest(url.pathname);

  const network = fetch(request).then(async (response) => {
    void storePage(request, response.clone());
    return response;
  });
  try {
    if (!known) return await network;
    // A copy is on hand: a slow or dead connection must not keep the user waiting.
    return await Promise.race([
      network,
      new Promise((_, reject) => setTimeout(reject, NAVIGATION_TIMEOUT_MS)),
    ]);
  } catch {
    return known || fromNearest(url.pathname);
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  // A file's name carries its hash, so the same file under another `?dpl=` (the deployment id a
  // host such as Vercel adds to every script address) is the same file.
  const hit = await cache.match(request);
  if (hit) return hit;
  // Not under that exact address: try the bare file (no `?dpl=`), kept by the warm-up. A plain
  // lookup by address: `ignoreSearch` would scan the whole cache on every script request.
  const url = new URL(request.url);
  if (url.search) {
    const bare = await cache.match(url.origin + url.pathname);
    if (bare) return bare;
  }
  const response = await fetch(request);
  if (response.ok) void cache.put(request, response.clone());
  return response;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) void cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;
  // POST/PATCH mutations go through the app's outbox, never through the worker.
  if (request.method !== 'GET') return;
  // Next's client-side navigation and prefetch: leave to the browser (see the note on top).
  if (request.headers.get('RSC') || url.searchParams.has('_rsc')) return;

  if (url.pathname.startsWith('/api/')) {
    // Never keep sign-in, refresh or health answers: they must always come from the server.
    if (url.pathname.includes('/auth/') || url.pathname.endsWith('/health')) return;
    event.respondWith(networkFirst(request, API));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request));
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.pathname.startsWith('/_next/')) return;

  event.respondWith(networkFirst(request, ASSETS));
});

/** `/_next/static/...` files a page needs, found in its HTML (script tags and the flight data). */
function assetUrlsOf(html) {
  const found = new Set();
  // `?dpl=<deployment>` follows the file name on Vercel: keep it, as the browser asks with it.
  const re =
    /static\/(?:immutable\/)?(?:chunks|css|media)\/[A-Za-z0-9_\-./~%[\]()]+?\.(?:js|css|woff2?)(?:\?dpl=[A-Za-z0-9_-]+)?/g;
  for (const match of html.matchAll(re)) found.add('/_next/' + match[0]);
  return [...found];
}

async function runPool(items, size, work) {
  const queue = [...items];
  const workers = Array.from({ length: size }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      try {
        await work(item);
      } catch {
        // One page that fails (no permission, offline) must not stop the others.
      }
    }
  });
  await Promise.all(workers);
}

/**
 * Fetch pages the user will need offline and keep them, with the scripts they load. Returns the
 * pages that could not be kept and why (HTTP status; 0 = no answer; 'login' = signed out), so the
 * app can tell the user plainly instead of leaving a page half ready.
 */
async function warm(paths) {
  const assets = new Set();
  const failed = [];
  await runPool(paths, 3, async (path) => {
    try {
      const request = new Request(path, {
        credentials: 'include',
        headers: { Accept: 'text/html' },
      });
      const response = await fetch(request);
      if (!(await storePage(request, response.clone()))) {
        const login = new URL(response.url || request.url).pathname.startsWith('/login');
        failed.push({ path, status: login ? 'login' : response.ok ? 'not-html' : response.status });
        return;
      }
      for (const asset of assetUrlsOf(await response.text())) assets.add(asset);
    } catch {
      failed.push({ path, status: 0 });
    }
  });
  const cache = await caches.open(ASSETS);
  // A script also loads others when it runs (a form's own code, a library): their names are inside
  // it, not in the page. Read each script for them too, so no page stops on "Failed to load chunk"
  // with no connection. A few rounds at most; every file is fetched once.
  const seen = new Set(assets);
  let round = [...assets];
  for (let depth = 0; depth < 4 && round.length > 0; depth += 1) {
    const next = new Set();
    await runPool(round, 6, async (asset) => {
      let response = await cache.match(asset);
      if (!response) {
        response = await fetch(asset);
        if (!response.ok) return;
        // Under its address with `?dpl=` (as the page asks) and bare, for a request that lacks it.
        const bare = asset.split('?')[0];
        if (bare !== asset) await cache.put(bare, response.clone());
        await cache.put(asset, response.clone());
      }
      if (!asset.split('?')[0].endsWith('.js')) return;
      for (const found of assetUrlsOf(await response.text())) {
        if (!seen.has(found)) {
          seen.add(found);
          next.add(found);
        }
      }
    });
    round = [...next];
  }
  return failed;
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'clear-caches') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(keys.filter((k) => k.startsWith('jesan-')).map((k) => caches.delete(k))),
        )
        .then(() => event.source && event.source.postMessage({ type: 'sw:cleared' })),
    );
  } else if (data.type === 'warm' && Array.isArray(data.paths)) {
    event.waitUntil(
      warm(data.paths.filter((p) => typeof p === 'string' && p.startsWith('/')))
        .catch(() => [])
        .then((failed) => event.source && event.source.postMessage({ type: 'sw:warmed', failed })),
    );
  }
});

// Background Sync: when the browser wakes us, tell the app to process its outbox.
self.addEventListener('sync', (event) => {
  if (event.tag === 'outbox-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'sw:trigger-sync' });
        }
      }),
    );
  }
});

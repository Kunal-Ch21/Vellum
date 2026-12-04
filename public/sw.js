/* Vellum transactional delta cache. A single meta record is the commit pointer. */
const META = 'vellum-meta-v1';
const KEY = '/__vellum_cache_state';
let syncing = false;
async function state() {
  const c = await caches.open(META);
  const r = await c.match(KEY);
  return r ? await r.json() : {};
}
async function setState(s) {
  await (await caches.open(META)).put(KEY, new Response(JSON.stringify(s)));
}
async function broadcast(type) {
  for (const c of await self.clients.matchAll()) c.postMessage({ type });
}
async function digest(buf) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
async function check() {
  if (syncing) return;
  syncing = true;
  let stage;
  try {
    const response = await fetch('/app/version/index.json', { cache: 'no-store' });
    if (!response.ok) throw Error('Manifest unavailable');
    const remote = await response.json();
    if (!remote.version || !remote.files || remote.version === 'development') return;
    const old = await state();
    if (
      old.version === remote.version ||
      old.pendingVersion === remote.version ||
      old.failedVersion === remote.version
    )
      return;
    const entries = Object.entries(remote.files);
    if (entries.length > 20000) throw Error('Invalid manifest');
    stage = 'vellum-stage-' + remote.version;
    await caches.delete(stage);
    const cache = await caches.open(stage);
    const active = old.active ? await caches.open(old.active) : null;
    for (const [url, hash] of entries) {
      if (
        !url.startsWith('/') ||
        url.startsWith('//') ||
        !/^\/[\w./%()\-\[\]@]+$/.test(url) ||
        !/^[a-f0-9]{64}$/.test(hash)
      )
        throw Error('Unsafe manifest entry');
      let result = old.files?.[url] === hash && active ? await active.match(url) : null;
      if (!result) {
        result = await fetch(url, { cache: 'no-store' });
        if (!result.ok || (await digest(await result.clone().arrayBuffer())) !== hash)
          throw Error('Integrity verification failed: ' + url);
      }
      await cache.put(url, result);
    }
    // Only listed files are copied: deleted resources disappear in the next active cache.
    if (!old.active) {
      await setState({ active: stage, version: remote.version, files: remote.files });
    } else {
      await setState({
        ...old,
        pending: stage,
        pendingVersion: remote.version,
        pendingFiles: remote.files,
      });
      if (old.pending && old.pending !== stage) await caches.delete(old.pending);
      await broadcast('UPDATE_READY');
    }
  } catch (e) {
    if (stage) await caches.delete(stage);
    console.warn('Vellum update left active cache untouched', e);
  } finally {
    syncing = false;
  }
}
self.addEventListener('install', (event) => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('message', (event) => {
  event.waitUntil(
    (async () => {
      const s = await state();
      switch (event.data?.type) {
        case 'CHECK_UPDATE':
          await check();
          break;
        case 'ACTIVATE_UPDATE':
          if (s.pending)
            await setState({
              active: s.pending,
              version: s.pendingVersion,
              files: s.pendingFiles,
              previous: s.active,
              previousVersion: s.version,
              previousFiles: s.files,
              unconfirmed: true,
            });
          event.ports?.[0]?.postMessage({ ok: true });
          break;
        case 'BOOT_OK':
          if (s.unconfirmed) {
            await setState({ ...s, unconfirmed: false });
            if (s.previous) await caches.delete(s.previous);
          }
          break;
        case 'BOOT_ERROR':
          if (s.unconfirmed && s.previous) {
            await setState({
              active: s.previous,
              version: s.previousVersion,
              files: s.previousFiles,
              failedVersion: s.version,
            });
            await broadcast('ROLLED_BACK');
          }
          break;
      }
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  if (
    event.request.method !== 'GET' ||
    new URL(event.request.url).origin !== self.location.origin ||
    event.request.url.includes('/app/version')
  )
    return;
  event.respondWith(
    (async () => {
      let s = await state();
      if (s.unconfirmed && event.request.mode === 'navigate') {
        if (s.bootStarted && s.previous) {
          await setState({
            active: s.previous,
            version: s.previousVersion,
            files: s.previousFiles,
            failedVersion: s.version,
          });
          s = await state();
        } else await setState({ ...s, bootStarted: true });
      }
      const cache = s.active ? await caches.open(s.active) : null;
      const url = new URL(event.request.url);
      const candidate = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
      const match = cache && ((await cache.match(event.request)) || (await cache.match(candidate)));
      if (match) return match;
      try {
        return await fetch(event.request);
      } catch {
        if (event.request.mode === 'navigate' && cache)
          return (await cache.match('/index.html')) || Response.error();
        return Response.error();
      }
    })(),
  );
});

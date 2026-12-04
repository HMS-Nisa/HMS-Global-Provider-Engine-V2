// Staging no-op service worker: no precache, no offline cache, no file list.
// The real site/sw.js precaches the whole site; on this trimmed staging that
// would 404. This replaces it so registration succeeds cleanly and nothing is
// cached or fetched that is not present here.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function hasCoiFlag(rawUrl) {
  if (!rawUrl) return false;
  return /(?:^|[?&])ps_coi=1(?:&|$)/.test(rawUrl);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch {
    return;
  }

  if (reqUrl.origin !== self.location.origin) return;
  if (!hasCoiFlag(req.url) && !hasCoiFlag(req.referrer)) return;

  const dest = req.destination || '';
  if (
    req.mode !== 'navigate' &&
    dest !== 'document' &&
    dest !== 'iframe' &&
    dest !== 'worker' &&
    dest !== 'sharedworker'
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((response) => {
        if (!response || response.status === 0 || response.type === 'opaque') {
          return response;
        }
        const headers = new Headers(response.headers);
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      })
      .catch((err) => {
        throw err;
      })
  );
});

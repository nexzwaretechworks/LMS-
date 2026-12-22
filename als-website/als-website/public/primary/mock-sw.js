/* Mock mode only (VITE_API_MODE=mock). Wraps MSW's generated worker (mockServiceWorker.js, kept unmodified).
 * Audio/video requests skip MSW and go straight to the network: MSW's passthrough loses the Range header,
 * which makes <video> unseekable (no resume). Registered first, so it runs before MSW's fetch listener. */
self.addEventListener('fetch', (event) => {
  const d = event.request.destination;
  if (d === 'video' || d === 'audio' || d === 'track') event.stopImmediatePropagation();
});
importScripts('/primary/mockServiceWorker.js');

/* Deployment configuration.
   scormPlayerOrigin: origin that serves scorm-player.html + scorm-sw.js for SCORM previews.
   Production should use a separate origin (e.g. https://scorm-preview.example.edu) so package
   code cannot reach the Admin page, its storage or its session. Empty = same origin as the
   Admin (development fallback; the preview shows an isolation warning). */
/* accessApiBaseUrl: base URL of the ALS backend that answers GET /me/access with the signed-in
   School Admin's permissions (see permissions.ts and docs/access.md). Empty = frontend-only mock
   accounts (today). */
window.LU_CONFIG = {
  scormPlayerOrigin: '',
  accessApiBaseUrl: '',
};

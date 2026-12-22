import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The shared ALS content contract (LMS complete folder/shared/als-content), used by src/content.
const sharedContent = fileURLToPath(new URL('../shared/als-content/src', import.meta.url));
const root = fileURLToPath(new URL('.', import.meta.url));

// A frontend-only app: all data lives in the browser, so no API proxy is needed.
// `base: './'` lets the built site open from any folder or static host.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: { alias: { '@als/content': `${sharedContent}/index.ts` } },
  server: { fs: { allow: [root, sharedContent] } },
});

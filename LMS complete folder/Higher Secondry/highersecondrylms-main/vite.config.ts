import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The shared ALS content contract (LMS complete folder/shared/als-content), used by src/content.
const sharedContent = fileURLToPath(new URL('../../shared/als-content/src', import.meta.url));
const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@als/content': `${sharedContent}/index.ts` } },
  server: { fs: { allow: [root, sharedContent] } },
});

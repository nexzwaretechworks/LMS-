import { defineConfig, loadEnv, searchForWorkspaceRoot, type Plugin } from 'vite';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** A live build must not ship the mock layer: drop the MSW worker, fake media and fake rooms copied from public/. */
function stripMockFiles(live: boolean): Plugin {
  let outDir = 'dist';
  return {
    name: 'als-strip-mock-files',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      if (!live) return;
      for (const f of ['mockServiceWorker.js', 'mock-sw.js', 'mock-live-room.html', 'mock-media']) rmSync(join(outDir, f), { recursive: true, force: true });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    stripMockFiles(loadEnv(mode, process.cwd(), 'VITE_').VITE_API_MODE === 'live' || process.env.VITE_API_MODE === 'live'),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: false, // public/manifest.webmanifest is hand-written
      workbox: {
        // Precache the app shell only: code, styles, fonts, the manifest and its icons.
        // Never API responses, private media (videos, uploads, recordings) or the mock layer.
        globPatterns: ['**/*.{js,css,html,woff2}', 'manifest.webmanifest', 'icons/*.{png,svg}'],
        globIgnores: ['**/mockServiceWorker.js', '**/mock-sw.js', 'mock-media/**', 'mock-live-room.html', '**/mocks-*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/mock-/],
        runtimeCaching: [
          {
            // Theme art from the build (hashed file names, public, same origin): cached the first time it is shown.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/.+\.(webp|png|svg|jpe?g)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'als-theme-art', expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      // The shared ALS content contract (LMS complete folder/shared/als-content).
      '@als/content': r('../../../shared/als-content/src/index.ts'),
      '@primary': r('./src/modules/student/primary'),
      '@': r('./src'),
    },
  },
  server: { port: 5173, fs: { allow: [searchForWorkspaceRoot(process.cwd()), r('../../../shared/als-content/src')] } },
  // No base64 inlining: the theme's image map would otherwise put every small icon into the JS of every screen.
  build: { target: 'es2022', sourcemap: true, assetsInlineLimit: 0 },
}));

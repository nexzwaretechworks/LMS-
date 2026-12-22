/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const sharedContent = path.resolve(__dirname, '../../shared/als-content/src');

export default defineConfig({
  plugins: [react()],
  // @als/content: the shared ALS content contract (LMS complete folder/shared/als-content).
  resolve: { alias: { '@als/content': sharedContent, '@': path.resolve(__dirname, 'src') } },
  server: { fs: { allow: [__dirname, sharedContent] } },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          editor: ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/extension-image', '@tiptap/extension-table'],
          charts: ['recharts'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 15000,
  },
});

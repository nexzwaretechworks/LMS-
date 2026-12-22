
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Dedicated port: 5173 is used by Super Admin and Primary. The ALS main website
    // (src/config/portals.js, TEACHER_PORTAL_URL) redirects here after Teacher Login.
    port: 5174,
    strictPort: true,
    allowedHosts: [
      'salami-pronounce-symphony.ngrok-free.dev'
    ]
  }
})

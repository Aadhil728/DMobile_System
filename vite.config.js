import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const api = { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' };

// The API runs separately (npm run dev:api); proxying keeps the session cookie same-origin.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',          // the app shows an "Update" bar instead of reloading mid-sale
      injectRegister: false,           // registered in src/utils/pwa.jsx
      includeAssets: ['logo.jpeg', 'apple-touch-icon.png', 'favicon.png'],
      manifest: {
        id: '/',
        name: 'DMobile POS & Stock',
        short_name: 'DMobile',
        description: 'Point of sale, stock and repair tickets for the DMobile shop.',
        lang: 'en',
        start_url: '/admin/dashboard',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ffffff',
        theme_color: '#111315',
        categories: ['business', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'POS register', short_name: 'POS', url: '/admin/pos', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Repairs', short_name: 'Repairs', url: '/admin/repairs', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Sales & reports', short_name: 'Sales', url: '/admin/sales', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpeg,svg,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          // Business data is never cached: a stale stock count or total would be worse than an error.
          { urlPattern: ({ url }) => url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
          // Product photos and the shop logo never change at the same URL.
          { urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'), handler: 'CacheFirst', options: { cacheName: 'uploads', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 } } },
          { urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com', handler: 'StaleWhileRevalidate', options: { cacheName: 'google-fonts-css' } },
          { urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com', handler: 'CacheFirst', options: { cacheName: 'google-fonts-files', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } } },
        ],
      },
    }),
  ],
  server: { proxy: api },
  preview: { proxy: api },
});

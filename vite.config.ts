import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'zustand'],
          'three-core': ['three'],
          'r3f-vendor': ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192.png', 'pwa-512.png', 'push-sw.js'],
      manifest: {
        name: 'Đảo Chi Tiêu Gia Đình 3D',
        short_name: 'ChiTiêu 3D',
        description: 'Ứng dụng PWA quản lý chi tiêu gia đình dạng 3D trực quan',
        theme_color: '#f8fafc',
        background_color: '#e0f2fe',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'Ghi nhanh chi tiêu',
            short_name: 'Ghi nhanh',
            url: '/?quick=1',
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Kể chi tiêu bằng AI',
            short_name: 'Ghi bằng AI',
            url: '/?voice=1',
            icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,glb,gltf,woff2}'],
        globIgnores: [
          'models/furniture/bear.glb',
          'models/furniture/bookcase.glb',
          'models/furniture/chair.glb',
          'models/furniture/coat-rack.glb',
          'models/furniture/coffee-machine.glb',
          'models/furniture/desk.glb',
          'models/furniture/dining-table.glb',
          'models/furniture/fridge.glb',
          'models/furniture/lamp.glb',
          'models/furniture/laptop.glb',
          'models/furniture/potted-plant.glb',
          'models/furniture/rug.glb',
          'models/mini-market/cash-register.glb',
          'models/mini-market/shelf-bags.glb',
          'models/car/cone.glb',
          'models/car/tire.glb',
          'models/holiday/present-b.glb',
          'models/nature/*.glb',
        ],
        runtimeCaching: [
          {
            urlPattern: /\/models\/.*\.(?:glb|gltf|png)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'family-3d-room-models',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
      },
    }),
  ],
});

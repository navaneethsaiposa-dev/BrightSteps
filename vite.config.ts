import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: { open: true },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BrightSteps — Inclusive Learning Tool (25SCP06)',
        short_name: 'BrightSteps',
        description:
          'Interactive computer-based learning tool for students with intellectual disabilities: literacy, numeracy, shapes, colours, everyday objects, and daily-life skills.',
        theme_color: '#050A1C',
        background_color: '#050A1C',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Without this, the credits page would open the app instead
        navigateFallbackDenylist: [/^\/photos\//],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,woff2,webp}'],
      },
    }),
  ],
});

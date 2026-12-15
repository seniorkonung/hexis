import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // HTTPS для dev-сервера: телефон открывает его по адресу в локальной сети
    basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      pwaAssets: { image: 'public/icon.svg', injectThemeColor: false },
      // Шрифт нужен без сети: кириллица и латиница
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico}', '**/literata-{latin,cyrillic}-opsz-*.woff2'] },
      manifest: {
        name: 'Hexis',
        short_name: 'Hexis',
        lang: 'ru',
        theme_color: '#f3efe7',
        background_color: '#f3efe7',
      },
    }),
  ],
})

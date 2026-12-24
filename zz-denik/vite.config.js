import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { offlinePlugin } from './scripts/offlinePlugin.js'
import { runtimeCatalogPlugin } from './scripts/runtimeCatalog.js'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// Knižnice, ktoré sa menia zriedka, idú do vlastných chunkov (lepšie cache medzi verziami).
function manualChunks(id) {
  if (id.includes('virtual:zz-catalog')) return 'catalog'
  if (!id.includes('node_modules')) return undefined
  if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react-vendor'
  return undefined
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), runtimeCatalogPlugin(), offlinePlugin()],
  base: './',
  define: {
    // Verzia appky z package.json (zobrazuje sa v menu).
    __APP_VERSION__: JSON.stringify(version),
  },
  build: {
    rollupOptions: {
      output: { manualChunks },
    },
  },
  server: {
    host: true, // Toto umožní prístup z mobilu cez sieť
    // Server družiny (`npm run dev:server`), alebo katalóg (`npm run backend:dev` s `npm run dev:api`).
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', ws: true }
    }
  }
})

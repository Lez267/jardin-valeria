import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import exportBridge from './scripts/export-bridge.js'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` -> one self-contained HTML file (font inlined)
export default defineConfig(({ mode }) => ({
  plugins: [react(), exportBridge(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: {
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    ...(mode === 'single' ? {} : { rollupOptions: { input: mode === 'site' ? { main: 'index.html' } : { main: 'index.html', export: 'export.html' } } }),
  },
}))

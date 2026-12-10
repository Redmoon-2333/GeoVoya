import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

const proxy = { '/api': { target: process.env.GEOVR_API_URL || 'http://127.0.0.1:8000', changeOrigin: true } }
export default defineConfig({
  plugins: [vue()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        'cedar-study': fileURLToPath(new URL('./cedar-study.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: { proxy },
})

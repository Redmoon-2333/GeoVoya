import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const proxy = { '/api': { target: process.env.GEOVR_API_URL || 'http://127.0.0.1:8000', changeOrigin: false } }
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: { proxy },
})

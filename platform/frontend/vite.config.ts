import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { courseLogin } from './courseLogin'

const apiOrigin = process.env.GEOVR_API_URL || 'http://127.0.0.1:8000'
const proxy = { '/api': { target: apiOrigin, changeOrigin: false } }
export default defineConfig({
  plugins: [courseLogin(apiOrigin), vue()],
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: { proxy },
})

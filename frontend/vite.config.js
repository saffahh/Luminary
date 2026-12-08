import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Django backend. Override with: DJANGO_URL=http://192.168.1.10:8000 npm run dev
const backend = process.env.DJANGO_URL || 'http://127.0.0.1:8000'

const proxy = {
  '/api': { target: backend, changeOrigin: true, secure: false },
  '/media': { target: backend, changeOrigin: true, secure: false },
}

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
})

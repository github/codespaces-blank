import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/login': 'http://127.0.0.1:8000',
      '/register': 'http://127.0.0.1:8000',
      '/refresh': 'http://127.0.0.1:8000',
      '/logout': 'http://127.0.0.1:8000',
      '/me': 'http://127.0.0.1:8000',
      '/records': 'http://127.0.0.1:8000',
      '/pessoas': 'http://127.0.0.1:8000',
      '/dashboard': 'http://127.0.0.1:8000',
      '/acoplador': 'http://127.0.0.1:8000',
      '/validate-password': 'http://127.0.0.1:8000',
    },
  },
})

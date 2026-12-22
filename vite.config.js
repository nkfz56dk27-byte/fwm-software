import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '^/api/jolpica-proxy\\?endpoint=': {
        target: 'https://api.jolpi.ca',
        changeOrigin: true,
        headers: { 'user-agent': 'FWM-Software/1.0' },
        rewrite: (path) => '/ergast/f1' + new URL(path, 'http://localhost').searchParams.get('endpoint')
      },
      '/rss-proxy': {
        target: 'https://www.autosport.com',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/rss-proxy/, '')
      },
      '/dhl-proxy': {
        target: 'https://inmotion.dhl',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/dhl-proxy/, '')
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: `[name].[hash].js`,
        chunkFileNames: `[name].[hash].js`,
        assetFileNames: `[name].[hash].[ext]`,
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('firebase')) {
              return 'firebase-vendor'
            }
            if (id.includes('supabase')) {
              return 'supabase-vendor'
            }
            if (id.includes('react-router')) {
              return 'react-router-vendor'
            }
            return 'vendors'
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000
  }
})


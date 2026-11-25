/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { isAllowedProxyTarget } from './src/services/search/proxyAllowlist'

const searchProxyOption = {
  target: 'http://127.0.0.1:5173',
  changeOrigin: true,
  bypass: async (req: import('http').IncomingMessage, res: import('http').ServerResponse | undefined) => {
    if ((!req.url?.startsWith('/api/search-proxy') && !req.url?.startsWith('/api/proxy')) || !res) return
    try {
      const parsedUrl = new URL(req.url, 'http://localhost')
      const target = parsedUrl.searchParams.get('target')
      if (!target) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Missing target parameter' }))
        return false
      }
      if (!isAllowedProxyTarget(target)) {
        res.writeHead(403, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Target URL is not allowlisted' }))
        return false
      }
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 6000)
      const upstream = await fetch(target, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: (req.headers['accept'] as string) || 'text/html,application/json,*/*',
        },
        signal: controller.signal,
      })
      clearTimeout(timeout)
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'application/json',
        'Access-Control-Allow-Origin': '*',
      })
      const body = await upstream.text()
      res.end(body)
      return false
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      res.writeHead(502, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: message || 'Proxy error' }))
      return false
    }
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Windows terminals can start in `c:\` (lower-case drive). vite build needs preserveSymlinks
    // then (else html-inline-proxy misses harness.html: c:/ vs C:/), but under vitest it makes Node
    // load vitest/chai twice and jest-dom extends the wrong `expect` ("Invalid Chai property").
    preserveSymlinks: !process.env.VITEST,
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-dev-runtime',
      'zustand',
      'zustand/middleware',
      'framer-motion',
      'lucide-react',
      'antd/es/config-provider',
      'antd/es/theme',
      'antd/es/modal',
      'antd/es/dropdown',
      'antd/es/message',
      'antd/es/slider',
    ],
  },
  server: {
    fs: {
      strict: false,
    },
    warmup: {
      clientFiles: [
        './index.html',
        './src/main.tsx',
        './src/App.tsx',
        './src/components/views/MainContentView.tsx',
        './src/components/views/HomeView.tsx',
        './src/components/sidebar/Sidebar.tsx',
        './src/components/player/PlayerBar.tsx',
      ],
    },
    host: true,
    port: 5173,
    watch: {
      ignored: ['**/scratch/**', '**/tmp/**'],
    },
    proxy: {
      '/api/search-proxy': searchProxyOption,
      '/api/proxy': searchProxyOption,
    },
  },
  preview: {
    host: true,
    port: 4173,
    proxy: {
      '/api/search-proxy': searchProxyOption,
      '/api/proxy': searchProxyOption,
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        harness: 'harness.html',
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/antd') || id.includes('@ant-design') || id.includes('node_modules/rc-')) {
            return 'antd-vendor'
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'motion-vendor'
          }
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    testTimeout: 15000,
  },
})


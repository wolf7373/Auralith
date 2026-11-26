/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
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

// Same-origin files in public/ that make up the installable shell (cached by the service worker with the assets).
const PUBLIC_SHELL = [
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
]

/**
 * Production build only: emits dist/sw.js from the hand-written src/pwa/sw.template.js, stamped with this build's
 * file list (app shell + hashed assets, harness excluded) and a version hash of everything it caches, so every
 * deploy that changes a cached file gets a new cache name. AURALITH_BUILD_ID (optional) is mixed into the hash.
 */
function auralithServiceWorker(): Plugin {
  return {
    name: 'auralith-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => !/(^|\/)harness[.-]/.test(f) && !f.endsWith('.map'))
        .sort()
      const template = readFileSync(fileURLToPath(new URL('./src/pwa/sw.template.js', import.meta.url)), 'utf8')
      const precache = ['/index.html', ...files.filter((f) => f !== 'index.html').map((f) => `/${f}`), ...PUBLIC_SHELL]
      const hash = createHash('sha256').update(template).update(process.env.AURALITH_BUILD_ID ?? '')
      for (const f of files) {
        const out = bundle[f]
        hash.update(f).update(out.type === 'chunk' ? out.code : out.source)
      }
      for (const f of PUBLIC_SHELL) hash.update(readFileSync(fileURLToPath(new URL(`./public${f}`, import.meta.url))))
      const version = hash.digest('hex').slice(0, 12)
      const source = template
        .replace("const SW_VERSION = 'dev'", `const SW_VERSION = '${version}'`)
        .replace('/*__PRECACHE_URLS__*/ []', JSON.stringify(precache))
      if (!source.includes(version) || source.includes('__PRECACHE_URLS__')) this.error('sw.template.js placeholders not found')
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), auralithServiceWorker()],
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


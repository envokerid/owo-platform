// SPDX-License-Identifier: EPL-2.0

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import { platformPlugin, repoRoot } from './vite/platform-plugin.ts'

const appRoot = resolve(repoRoot, 'apps/web')

export default defineConfig({
  root: appRoot,
  publicDir: resolve(repoRoot, 'dev/prod/public'),
  plugins: [platformPlugin(), react(), tailwindcss()],
  resolve: {
    alias: { '@': resolve(appRoot, 'src') },
    dedupe: ['react', 'react-dom']
  },
  define: { 'process.env.CLIENT_TYPE': JSON.stringify(process.env.CLIENT_TYPE ?? '') },
  // The text editor and the meeting client are large and load on demand. A warning would fail `rush bundle`.
  build: { chunkSizeWarningLimit: 8000 },
  server: { host: '127.0.0.1', port: 5180, strictPort: true, fs: { allow: [repoRoot] } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    server: { deps: { inline: [/@hcengineering\//] } }
  }
})

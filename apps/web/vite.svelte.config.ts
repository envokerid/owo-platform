// SPDX-License-Identifier: EPL-2.0

import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { platformPlugin, repoRoot } from './vite/platform-plugin.ts'
import { sveltePlugin } from './vite/svelte-plugin.ts'

const appRoot = resolve(repoRoot, 'apps/web')

/** Serves the Svelte originals for the gallery. Started by scripts/gallery.mjs, never built. */
export default defineConfig({
  root: appRoot,
  base: '/__svelte/',
  cacheDir: resolve(appRoot, 'node_modules/.vite-svelte'),
  publicDir: false,
  plugins: [platformPlugin({ svelte: 'original' }), sveltePlugin()],
  resolve: { alias: { '@': resolve(appRoot, 'src') }, dedupe: ['svelte'] },
  define: { 'process.env.CLIENT_TYPE': '""' },
  esbuild: { jsx: 'automatic' },
  css: { preprocessorOptions: { scss: { silenceDeprecations: ['import'], quietDeps: true } } }
})

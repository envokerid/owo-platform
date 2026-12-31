// SPDX-License-Identifier: EPL-2.0

// Starts the gallery: node scripts/gallery.mjs [port]
// One address for both apps. The Svelte originals come from a second Vite server behind /__svelte/.

import { spawnSync } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(appRoot, '../..')
const port = Number(process.argv[2] ?? 5180)
const model = resolve(repoRoot, 'models/all/bundle/model.json')

if (!existsSync(model)) {
  console.log('Building the model for the demo data')
  const rushx = resolve(repoRoot, 'common/scripts/install-run-rushx.js')
  const result = spawnSync(process.execPath, [rushx, 'bundle'], { cwd: resolve(repoRoot, 'models/all'), stdio: 'inherit' })
  if (result.status !== 0) {
    console.error('First run: node common/scripts/install-run-rush.js validate --to @hcengineering/model-all')
    process.exit(1)
  }
}

const svelte = await createServer({
  configFile: resolve(appRoot, 'vite.svelte.config.ts'),
  server: { host: '127.0.0.1', port: port + 1, strictPort: true, fs: { allow: [repoRoot] }, hmr: { clientPort: port + 1 } }
})
await svelte.listen()

const react = await createServer({
  configFile: resolve(appRoot, 'vite.config.ts'),
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    proxy: { '/__svelte/': { target: `http://127.0.0.1:${port + 1}` } }
  },
  plugins: [
    {
      name: 'gallery-model',
      configureServer (server) {
        server.middlewares.use('/__model.json', (_request, response) => {
          response.setHeader('Content-Type', 'application/json')
          createReadStream(model).pipe(response)
        })
      }
    }
  ]
})
await react.listen()
console.log(`Gallery: http://127.0.0.1:${port}/gallery.html`)

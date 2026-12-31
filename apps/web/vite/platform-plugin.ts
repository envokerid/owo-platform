// SPDX-License-Identifier: EPL-2.0

import { existsSync, realpathSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { reactModuleFor } from '../../../.agents/skills/svelte-to-react/scripts/placement.mjs'

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const appRoot = resolve(repoRoot, 'apps/web')
const STUB_PREFIX = '\0svelte-component:'

const toPosix = (path: string): string => path.split(sep).join('/')
const withoutQuery = (id: string): string => id.split('?')[0]

function sourceOf (file: string): string | undefined {
  const match = /^(.*)\/lib\/(.*)\.js$/.exec(file)
  if (match === null || file.includes('/node_modules/')) return
  for (const ext of ['.ts', '/index.ts']) {
    const source = `${match[1]}/src/${match[2]}${ext}`
    if (existsSync(source)) return source
  }
}

export interface PlatformPluginOptions {
  /** 'original' keeps the Svelte components, for the Svelte side of the gallery. Default: use the React versions. */
  svelte?: 'original' | 'react'
}

/**
 * Lets the React app use the framework-free TypeScript of the Svelte app from where it is.
 *
 * - Workspace packages resolve to `src`, not to the CommonJS build in `lib`.
 * - An import of a `.svelte` file resolves to its React version, or to a visible placeholder until one exists.
 * - Webpack-only syntax in asset packages is rewritten to standard imports.
 *
 * @public
 */
export function platformPlugin (options: PlatformPluginOptions = {}): Plugin {
  const original = options.svelte === 'original'
  return {
    name: 'platform',
    enforce: 'pre',

    async resolveId (source, importer, resolveOptions) {
      if (source.startsWith(STUB_PREFIX)) return source
      if (importer === undefined) return
      const isSvelte = source === 'svelte' || source === '@hcengineering/platform-rig/profiles/ui/svelte'
      if (isSvelte && !withoutQuery(importer).includes('/node_modules/')) {
        return original
          ? await this.resolve('svelte', importer, { ...resolveOptions, skipSelf: true })
          : resolve(appRoot, 'src/platform/svelte-runtime.ts')
      }
      if (source.endsWith('.svelte') && !original) {
        const resolved = await this.resolve(source, importer, { ...resolveOptions, skipSelf: true })
        const file = resolved?.id ?? resolve(dirname(withoutQuery(importer)), source)
        return STUB_PREFIX + toPosix(relative(repoRoot, withoutQuery(file))) + '.js'
      }
      if (source.startsWith('@hcengineering/')) {
        const resolved = await this.resolve(source, importer, { ...resolveOptions, skipSelf: true })
        if (resolved === null) return
        return sourceOf(withoutQuery(resolved.id)) ?? resolved
      }
    },

    load (id) {
      if (!id.startsWith(STUB_PREFIX)) return
      const svelteFile = id.slice(STUB_PREFIX.length, -'.js'.length)
      const target = reactModuleFor(svelteFile)
      const file = target.file === undefined ? undefined : resolve(appRoot, target.file)
      if (file !== undefined && existsSync(file)) {
        const path = JSON.stringify(file)
        if (target.kind === 'icon') return `export { ${target.exportName} as default } from ${path}\n`
        // Loaded on first use: the component imports the package whose index brought us here.
        return [
          "import { lazy } from 'react'",
          `export default lazy(async () => ({ default: (await import(${path})).${target.exportName} }))`
        ].join('\n')
      }
      const module = JSON.stringify(resolve(appRoot, 'src/platform/not-converted.tsx'))
      return `import { notConverted } from ${module}\nexport default notConverted(${JSON.stringify(svelteFile)})\n`
    },

    transform (code, id) {
      const file = withoutQuery(id)
      if (!file.endsWith('.ts') || file.includes('/node_modules/')) return
      // A type exported without `type`: Webpack only warns, browsers and Rolldown stop.
      let result = code.replace(/export \{ default as Emoji \} from ['"]emojibase['"]/, 'export {}')
      const imports: string[] = []
      if (/-assets\/src\//.test(file)) {
        result = result.replace(/require\('(\.[^']+)'\)/g, (_, asset: string) => {
          imports.push(`import __asset${imports.length} from '${asset}?url'`)
          return `__asset${imports.length - 1}`
        })
      }
      // Vite resolves import(`package/${name}.json`) only when the path is relative.
      result = result.replace(/import\(`((?:@[^/`]+\/)?[^@./`][^/`]*)\/(?=[^`]*\$\{)/g, (_, name: string) => {
        return `import(\`${toPosix(relative(dirname(file), packageDir(file, name)))}/`
      })
      if (result === code) return
      return { code: [...imports, result].join('\n'), map: null }
    }
  }
}

function packageDir (importer: string, name: string): string {
  for (let dir = dirname(importer); dir !== dirname(dir); dir = dirname(dir)) {
    const link = resolve(dir, 'node_modules', name)
    if (existsSync(link)) return realpathSync(link)
  }
  throw new Error(`${name} is not a dependency of ${importer}`)
}

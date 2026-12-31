// SPDX-License-Identifier: EPL-2.0
//
// The single source of truth for "where does the React version of this file live".
// Used by where.mjs, check-structure.mjs, convert-icons.mjs and by the Vite plugin of apps/web.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
export const repoRoot = resolve(here, '../../../..')
export const appRoot = join(repoRoot, 'apps/web')
export const appSrc = join(appRoot, 'src')

const referencesDir = resolve(here, '../references')

/** Kinds that have a React file of their own. The others are replaced by something that exists already. */
export const OWN_FILE_KINDS = new Set(['shared', 'icon', 'presentation', 'feature', 'page', 'app'])

export const toPosix = (path) => path.split(sep).join('/')

export function toKebab (name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase()
}

export function toPascal (name) {
  return name
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

let mapping

/**
 * Reads the tables of references/mapping-*.md. A line "Base: `folder`" sets the folder of the rows below it.
 * Columns: Svelte | Kind | React | shadcn | Users | Package | How to replace it
 */
export function loadMapping () {
  if (mapping !== undefined) return mapping
  mapping = new Map()
  for (const file of readdirSync(referencesDir).filter((name) => /^mapping-.*\.md$/.test(name))) {
    let base = ''
    for (const line of readFileSync(join(referencesDir, file), 'utf8').split('\n')) {
      const baseMatch = /^Base: `([^`]+)`/.exec(line)
      if (baseMatch !== null) base = baseMatch[1]
      if (!line.startsWith('| `')) continue
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
      const [svelte, kind, react, shadcn, users, workPackage, notes] = cells
      const [target, exportName] = react.replaceAll('`', '').split('#')
      const svelteFile = `${base}/${svelte.replaceAll('`', '')}`
      if (mapping.has(svelteFile)) throw new Error(`${file}: ${svelteFile} is listed twice`)
      mapping.set(svelteFile, {
        kind,
        file: target.endsWith('.tsx') || target.endsWith('.ts') ? target : undefined,
        exportName,
        shadcn: shadcn === '-' ? undefined : shadcn,
        users: Number(users),
        workPackage: workPackage === '-' ? undefined : Number(workPackage),
        notes,
        table: file
      })
    }
  }
  return mapping
}

let pages

/** Component files that the route table or a model application opens as a full screen. */
function loadPages () {
  if (pages !== undefined) return pages
  pages = new Set()
  const ids = new Set()
  const platform = readFileSync(join(repoRoot, 'dev/prod/src/platform.ts'), 'utf8')
  const routes = /uiPlugin\.metadata\.Routes,\s*new Map\(\[([\s\S]*?)\]\)/.exec(platform)?.[1] ?? ''
  for (const [, plugin, name] of routes.matchAll(/(\w+)\.component\.(\w+)/g)) ids.add(`${plugin}.${name}`)
  for (const model of readdirSync(join(repoRoot, 'models'))) {
    const file = join(repoRoot, 'models', model, 'src/index.ts')
    if (!existsSync(file)) continue
    const source = readFileSync(file, 'utf8')
    for (const start of source.matchAll(/workbench\.class\.Application,/g)) {
      const block = balanced(source, source.indexOf('{', start.index))
      for (const [, plugin, name] of block.matchAll(/\bcomponent: (\w+)\.component\.(\w+)/g)) ids.add(`${plugin}.${name}`)
    }
  }
  for (const id of ids) {
    const [plugin, name] = id.split('.')
    const folder = pluginFolder(plugin)
    if (folder === undefined) continue
    const index = readFileSync(join(repoRoot, folder, 'src/index.ts'), 'utf8')
    const local = new RegExp(`\\b${name}: (\\w+)`).exec(index)?.[1] ?? name
    const path = new RegExp(`import ${local} from '(\\./[^']+\\.svelte)'`).exec(index)?.[1]
    if (path !== undefined) pages.add(toPosix(join(folder, 'src', path)))
  }
  return pages
}

function balanced (source, start) {
  let depth = 0
  for (let i = start; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1)
  }
  return source.slice(start)
}

function pluginFolder (name) {
  const kebab = toKebab(name.replace(/Plugin$/, ''))
  const candidates = [`plugins/${kebab}-resources`, `plugins/${name}-resources`, `services/github/${kebab}-resources`]
  return candidates.find((folder) => existsSync(join(repoRoot, folder, 'src/index.ts')))
}

/**
 * Where the React version of a Svelte file belongs.
 * @param {string} svelteFile path from the repository root
 * @returns {{ kind: string, file?: string, exportName?: string, shadcn?: string, notes?: string, users?: number }}
 *   `file` is relative to apps/web
 */
export function placementFor (svelteFile) {
  const mapped = loadMapping().get(svelteFile)
  if (mapped !== undefined) return { ...mapped, file: mapped.file === undefined ? undefined : `src/${mapped.file}` }

  const name = basename(svelteFile, '.svelte')
  const folders = (path) => {
    const folder = dirname(path)
    return folder === '.' ? '' : folder.split('/').map(toKebab).join('/') + '/'
  }
  const feature = /^(?:plugins|services\/github)\/(.+?)-resources\/src\/(?:components\/)?(.*)$/.exec(svelteFile)
  if (feature !== null) {
    const [, plugin, path] = feature
    if (path.includes('icons/')) {
      const file = `src/features/${plugin}/components/icons/icon-${toKebab(name).replace(/^icon-/, '')}.tsx`
      return { kind: 'icon', file, exportName: `Icon${name.replace(/^Icon/, '')}` }
    }
    if (loadPages().has(svelteFile)) {
      return { kind: 'page', file: `src/features/${plugin}/pages/${toKebab(name)}.tsx`, exportName: name }
    }
    const file = `src/features/${plugin}/components/${folders(path)}${toKebab(name)}.tsx`
    return { kind: 'feature', file, exportName: name }
  }
  return { kind: 'unmapped' }
}

/** The module that an import of this Svelte file resolves to inside the React app. */
export function reactModuleFor (svelteFile) {
  const placement = placementFor(svelteFile)
  if (placement.file?.endsWith('.tsx') !== true || !OWN_FILE_KINDS.has(placement.kind)) {
    return { file: undefined, exportName: undefined, kind: placement.kind }
  }
  return { file: placement.file, exportName: placement.exportName, kind: placement.kind }
}

export function walk (dir, accept, result = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'lib', 'types', 'dist', 'bundle', '__tests__', '__test__'].includes(entry.name)) {
      if (entry.name !== 'lib' || !dir.startsWith(appSrc)) continue
    }
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path, accept, result)
    else if (accept(entry.name)) result.push(path)
  }
  return result
}

/** Every Svelte component of the app, as paths from the repository root. */
export function allSvelteFiles () {
  const roots = ['packages', 'plugins', 'services/github']
  return roots
    .flatMap((root) => walk(join(repoRoot, root), (name) => name.endsWith('.svelte')))
    .map((file) => toPosix(relative(repoRoot, file)))
    .sort()
}

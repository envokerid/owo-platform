// SPDX-License-Identifier: EPL-2.0
//
// Checks where files are and what they import in apps/web/src. Prints one line per problem and exits with 1.
//
//   node check-structure.mjs               the whole app; runs in `rushx _phase:validate` and in pull requests
//   node check-structure.mjs <file> ...    only these files

import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { allSvelteFiles, appRoot, appSrc, placementFor, repoRoot, toPascal, toPosix, walk } from './placement.mjs'

const ts = createRequire(join(appRoot, 'package.json'))('typescript')

/** For each layer: which other layers and which platform packages it may import. */
const layers = {
  ui: { may: ['ui', 'lib/cn'], platform: 'none' },
  icons: { may: ['icons', 'shared/icon'], platform: 'none' },
  shared: { may: ['ui', 'icons', 'shared', 'hooks', 'lib', 'platform'], platform: 'base' },
  presentation: { may: ['ui', 'icons', 'shared', 'presentation', 'hooks', 'lib', 'platform'], platform: 'all' },
  features: { may: ['ui', 'icons', 'shared', 'presentation', 'features', 'hooks', 'lib', 'platform'], platform: 'all' },
  hooks: { may: ['hooks', 'lib', 'platform'], platform: 'all' },
  lib: { may: ['lib'], platform: 'all' },
  platform: { may: ['platform'], platform: 'all' },
  app: { may: ['ui', 'icons', 'shared', 'presentation', 'features', 'hooks', 'lib', 'platform', 'app', 'styles'], platform: 'all' }
}
const basePackages = new Set(['core', 'platform', 'theme', 'ui', 'analytics'])
const uiLibraries = /^(@base-ui\/react|lucide-react|cmdk|react-day-picker|input-otp|react-resizable-panels|class-variance-authority)(\/|$)/
const topFolders = ['app', 'components', 'features', 'gallery', 'hooks', 'lib', 'platform', 'styles', 'test']
const featureFolders = ['components', 'pages', 'hooks', 'lib']
const nativeControls = { button: 'Button', input: 'Input or TextField', select: 'SelectField', textarea: 'TextField with multiline', dialog: 'showPopup', table: 'Table', label: 'Label or Field' }
const textAttributes = new Set(['aria-label', 'placeholder', 'title', 'alt', 'aria-description'])

const problems = []
function problem (file, line, rule, message) {
  problems.push(`${toPosix(relative(repoRoot, file))}:${line} [${rule}] ${message}`)
}

function layerOf (path) {
  const [top, second] = path.split('/')
  if (top === 'components') return second
  if (path === 'main.tsx') return 'app'
  return top
}

let svelteExports
/** Names that the index files of the platform export from .svelte files, with the original. */
function svelteExport (specifier, name) {
  if (svelteExports === undefined) {
    svelteExports = new Map()
    for (const folder of ['packages/ui', 'packages/presentation', 'packages/theme']) {
      const text = readFileSync(join(repoRoot, folder, 'src/index.ts'), 'utf8')
      for (const [, exported, path] of text.matchAll(/export \{ default as (\w+) \} from '\.\/([^']+\.svelte)'/g)) {
        svelteExports.set(`@hcengineering/${basename(folder)}#${exported}`, `${folder}/src/${path}`)
      }
    }
  }
  return svelteExports.get(`${specifier}#${name}`)
}

let targets
function targetFiles () {
  targets ??= new Set(
    allSvelteFiles()
      .map(placementFor)
      .filter((p) => p.file !== undefined && p.kind !== 'primitive')
      .map((p) => p.file.replace(/^src\//, ''))
  )
  return targets
}

function checkPlace (file, path, source) {
  const name = basename(path)
  const [top, second, third] = path.split('/')
  if (path === 'main.tsx') return
  if (!topFolders.includes(top) || path.split('/').length === 1) {
    problem(file, 1, 'place', `src/ has only main.tsx and the folders ${topFolders.join(', ')}. See references/structure.md`)
    return
  }
  if (top === 'styles') return
  if (!/^[a-z0-9]+(-[a-z0-9]+)*(\.(test|story))?\.(ts|tsx|svelte|d\.ts)$/.test(name) && !/\.story\.svelte$/.test(name)) {
    problem(file, 1, 'name', 'file names are kebab-case: create-issue.tsx, create-issue.test.tsx, create-issue.story.tsx')
  }
  if (/^index\.tsx?$/.test(name)) problem(file, 1, 'barrel', 'no index files: import from the file that has the code')
  if (top === 'components' && !['ui', 'icons', 'shared', 'presentation'].includes(second)) {
    problem(file, 1, 'place', 'components/ has only ui, icons, shared and presentation')
  }
  if (top === 'features' && !featureFolders.includes(third)) {
    problem(file, 1, 'place', `features/${second}/ has only the folders ${featureFolders.join(', ')}`)
  }
  if ((top === 'hooks' || third === 'hooks') && !/^use-/.test(name)) problem(file, 1, 'name', 'a file in hooks/ starts with use-')
  if ((top === 'lib' || third === 'lib') && name.endsWith('.tsx')) problem(file, 1, 'place', 'lib/ has no components: .ts only')

  const isComponent = name.endsWith('.tsx') && !/\.(test|story)\.tsx$/.test(name) &&
    (['shared', 'presentation', 'icons'].includes(second) || third === 'components' || third === 'pages')
  if (!isComponent) return
  const exportName = toPascal(name.replace(/\.tsx$/, ''))
  if (!new RegExp(`export (?:async )?(?:function|const|class) ${exportName}\\b`, 'i').test(source)) {
    problem(file, 1, 'name', `${name} has to export ${exportName}`)
  }
  if (second === 'icons' || path.includes('/icons/')) return
  const base = path.replace(/\.tsx$/, '')
  const parent = [...targetFiles()].some((target) => base === target.replace(/\.tsx$/, '') || base.startsWith(`${target.replace(/\.tsx$/, '')}-`))
  if (!parent) {
    problem(file, 1, 'place', 'no Svelte component has this target. A part of a component is named after it: api-tokens-row.tsx beside api-tokens.tsx')
  }
  const isPart = !targetFiles().has(path)
  if (isPart || foundation.has(path)) return
  for (const kind of ['story', 'test']) {
    if (!existsSync(join(appSrc, `${base}.${kind}.tsx`))) problem(file, 1, kind, `${basename(base)}.${kind}.tsx is missing`)
  }
}

/** Used by every story and tested through the foundation tests. */
const foundation = new Set(['components/shared/component.tsx', 'components/shared/error-boundary.tsx', 'components/shared/icon.tsx', 'components/shared/intl-label.tsx'])

function checkImports (file, path, ast) {
  const layer = layerOf(path)
  const rule = layers[layer]
  const isStoryOrTest = /\.(story|test)\.tsx?$/.test(path)
  const feature = path.startsWith('features/') ? path.split('/')[1] : undefined

  for (const node of ast.statements) {
    if (!(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) || node.moduleSpecifier === undefined) continue
    const specifier = node.moduleSpecifier.text
    const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1
    const bindings = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : undefined
    const names = bindings !== undefined && ts.isNamedImports(bindings) ? bindings.elements.map((e) => (e.propertyName ?? e.name).text) : []

    if (ts.isExportDeclaration(node) && layer !== 'platform' && layer !== 'ui') {
      problem(file, line, 'barrel', 'no re-exports: import from the file that has the code')
    }
    if (specifier.endsWith('.svelte')) problem(file, line, 'svelte', 'no .svelte imports. The build connects converted components by itself')
    if (specifier === 'svelte' || /^svelte\/(?!store$)/.test(specifier)) problem(file, line, 'svelte', 'React has its own lifecycle, context and transitions. See references/patterns.md')
    if (specifier === 'svelte/store' && ['ui', 'icons', 'shared', 'presentation'].includes(layer) && !isStoryOrTest) {
      problem(file, line, 'store', 'components read stores with useStore. A shared store is created in lib/')
    }
    if (layer === 'lib' && /^react/.test(specifier)) problem(file, line, 'layer', 'lib/ is plain TypeScript. Code with React goes to hooks/')
    if (specifier.startsWith('react-dom') && layer !== 'app') problem(file, line, 'layer', 'react-dom is for main.tsx. Popups: showPopup; portals come with components/ui')
    if (uiLibraries.test(specifier) && layer !== 'ui' && path !== 'app/popup-host.tsx') {
      const own = specifier === 'lucide-react' ? 'the icons in components/icons' : 'the component in components/ui'
      if (specifier !== 'class-variance-authority') problem(file, line, 'primitive', `only components/ui imports ${specifier}. Use ${own}`)
    }
    if (/^(cn|clsx|tailwind-merge)(\/|$)/.test(specifier) && path !== 'lib/cn.ts') problem(file, line, 'import', "cn comes from '@/lib/cn'")
    if (specifier.startsWith('..')) problem(file, line, 'import', "write '@/…' for other folders and './…' for the same folder")

    const platform = /^@hcengineering\/([^/]+)(\/.*)?$/.exec(specifier)
    if (platform !== null && rule !== undefined && !isStoryOrTest) {
      const [, name, sub] = platform
      if (rule.platform === 'none') problem(file, line, 'layer', `${layer} knows nothing about the platform`)
      if (rule.platform === 'base' && !basePackages.has(name)) {
        problem(file, line, 'layer', `components/shared may import ${[...basePackages].join(', ')}. A component that needs ${name} goes to components/presentation or its feature`)
      }
      if (name.endsWith('-resources') && sub === undefined) problem(file, line, 'import', `import the file with the logic: '${specifier}/src/utils'. The index loads the whole plugin`)
    }
    for (const name of names) {
      const original = svelteExport(specifier.replace(/\/src(\/index)?$/, ''), name)
      if (original !== undefined && !(layer === 'platform' && isStoryOrTest)) {
        const { file: target, kind, notes } = placementFor(original)
        problem(file, line, 'svelte', `${name} is a Svelte component. Use ${target === undefined ? `${kind}: ${notes}` : `@/${target.replace(/^src\//, '').replace(/\.tsx?$/, '')}`}`)
      }
      if (specifier === '@hcengineering/ui' && ['showPopup', 'closePopup'].includes(name) && path !== 'platform/popups.ts') problem(file, line, 'popup', `${name} comes from '@/platform/popups'`)
      if (specifier.startsWith('@hcengineering/presentation') && ['createQuery', 'LiveQuery'].includes(name) && path !== 'hooks/use-query.ts') problem(file, line, 'query', 'live queries: useQuery from @/hooks/use-query')
      if (specifier === '@hcengineering/ui' && ['tooltip', 'resizeObserver', 'createFocusManager', 'registerFocus', 'showTooltip'].includes(name)) problem(file, line, 'svelte', `${name} is for Svelte. See references/patterns.md`)
    }

    const target = specifier.startsWith('@/') ? specifier.slice(2) : specifier.startsWith('./') ? toPosix(join(dirname(path), specifier)) : undefined
    if (target === undefined || rule === undefined || isStoryOrTest) continue
    const targetLayer = layerOf(target)
    const allowed = rule.may.includes(targetLayer) || rule.may.some((entry) => entry.includes('/') && [`components/${entry}`, entry].includes(target))
    if (!allowed) problem(file, line, 'layer', `${layer} may import ${rule.may.join(', ')}, not ${targetLayer}`)
    if (layer === 'shared' && target === 'hooks/use-query') problem(file, line, 'layer', 'components/shared shows data, it does not load it. Move the component to components/presentation')
    if (feature !== undefined && target.startsWith('features/')) {
      const [, other, folder] = target.split('/')
      if (other !== feature && !['components', 'hooks'].includes(folder)) problem(file, line, 'layer', `of another feature only components/ and hooks/ may be used, not ${folder}/`)
    }
  }
}

function checkCode (file, path, ast, source) {
  const layer = layerOf(path)
  const at = (node) => ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1
  const isTest = /\.test\.tsx?$/.test(path)
  const isStory = /\.story\.tsx$/.test(path)
  const strict = layer !== 'ui' && !isTest && !isStory

  if (layer !== 'ui' && !/SPDX-License-Identifier|PolyForm|Eclipse Public License/.test(source.slice(0, 1500))) {
    problem(file, 1, 'licence', 'the first lines name the licence. A translated file keeps the notice of its original')
  }
  source.split('\n').forEach((line, i) => {
    if (/@ts-(ignore|nocheck|expect-error)/.test(line)) problem(file, i + 1, 'types', 'no @ts- comments: fix the type')
    if (strict && /console\.(log|debug|info)\(/.test(line)) problem(file, i + 1, 'log', 'no console output')
  })
  if (!strict) return

  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword && layer !== 'platform') {
      const line = source.split('\n')[at(node) - 1]
      const allowed = path === 'components/shared/component.tsx' || /\/\/ any: \S+/.test(line)
      if (!allowed) problem(file, at(node), 'types', 'no any. When the platform gives any, write unknown and narrow it, or end the line with "// any: reason"')
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const text = node.text
      if (/#[0-9a-f]{3,8}\b/i.test(text) && !/^#|url\(#|\w#/.test(text.trim()) || /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(text) || /\b(rgba?|hsla?|oklch)\(/.test(text)) {
        problem(file, at(node), 'colour', 'no fixed colours. Use a token: text-muted-foreground, bg-popover. See references/structure.md, theme')
      }
      if (/\b(bg|text|border|ring|fill|stroke|from|to|via)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/.test(text)) {
        problem(file, at(node), 'colour', 'no Tailwind palette: it ignores the theme of the app. Use a token')
      }
      if (/var\(--(theme|global|button|highlight|primary-button|secondary-button)/.test(text)) {
        problem(file, at(node), 'colour', 'use the token class, not the variable of packages/theme. A missing token is added to styles/globals.css')
      }
    }
    if (ts.isJsxText(node) && /\p{L}{2,}/u.test(node.text) && layer !== 'gallery') {
      problem(file, at(node), 'text', `"${node.text.trim().slice(0, 40)}" is not translated. <IntlLabel label={…} />`)
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(ast)
      if (textAttributes.has(name) && node.initializer !== undefined && ts.isStringLiteral(node.initializer) && /\p{L}{2,}/u.test(node.initializer.text)) {
        problem(file, at(node), 'text', `${name} is not translated. useTranslate(…)`)
      }
      if (name === 'dangerouslySetInnerHTML' && path !== 'components/shared/html.tsx') problem(file, at(node), 'html', 'use <Html> from components/shared/html')
      if (name === 'style' && node.initializer !== undefined && /\b(color|background\w*|borderColor|fill)\s*:/.test(node.initializer.getText(ast))) {
        problem(file, at(node), 'colour', "a colour from data is a CSS variable: style={{ '--tag-color': color }} with bg-(--tag-color)")
      }
    }
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) {
      const replacement = nativeControls[node.tagName.text]
      if (replacement !== undefined) problem(file, at(node), 'primitive', `<${node.tagName.text}>: use ${replacement} from the components`)
    }
    if (ts.isExportAssignment(node)) problem(file, at(node), 'name', 'named exports only; a story is the one exception')
    ts.forEachChild(node, visit)
  }
  visit(ast)
}

function checkFile (file) {
  const path = toPosix(relative(appSrc, file))
  const source = readFileSync(file, 'utf8')
  checkPlace(file, path, source)
  if (!/\.tsx?$/.test(path) || path.endsWith('.d.ts')) return
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const layer = layerOf(path)
  if (layer === 'gallery' || layer === 'test') return
  checkImports(file, path, ast)
  checkCode(file, path, ast, source)
}

const args = process.argv.slice(2)
const files = args.length > 0 ? args.map((arg) => resolve(arg)) : walk(appSrc, () => true)
for (const file of files) checkFile(file)

if (problems.length > 0) {
  console.error(problems.sort().join('\n'))
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} in the structure of apps/web. The rules: .agents/skills/svelte-to-react/references/structure.md`)
  process.exit(1)
}
console.log(`Structure of apps/web: ${files.length} files, no problems`)

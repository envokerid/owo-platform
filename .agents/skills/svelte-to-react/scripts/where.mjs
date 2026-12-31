// SPDX-License-Identifier: EPL-2.0
//
// Says where each part of a Svelte component goes in the React app, and counts the progress.
//
//   node where.mjs <file.svelte>          every part of one component and its target
//   node where.mjs <folder>               one line per component of a package
//   node where.mjs --package <1-10>       the components of a work package of step 2
//   node where.mjs --inventory [--json f] status of all components, by package
//   node where.mjs --open                 uses of notConverted(), and which of them can be replaced now
//
// Add --json to a file, folder or package for machine-readable output.

import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, normalize, relative, resolve } from 'node:path'
import { allSvelteFiles, appRoot, appSrc, loadMapping, OWN_FILE_KINDS, placementFor, repoRoot, toKebab, toPosix, walk } from './placement.mjs'

const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const option = (name) => (flag(name) ? args[args.indexOf(`--${name}`) + 1] : undefined)

// ---- status -----------------------------------------------------------------------------------------------------

let stories
/** Story files by the Svelte originals they compare with. */
function storiesByOriginal () {
  if (stories !== undefined) return stories
  stories = new Map()
  if (!existsSync(appSrc)) return stories
  for (const file of walk(appSrc, (name) => name.endsWith('.story.tsx'))) {
    const id = toPosix(relative(appSrc, file)).replace(/\.story\.tsx$/, '')
    for (const [, original] of readFileSync(file, 'utf8').matchAll(/'((?:packages|plugins|services)\/[^']+\.svelte)'/g)) {
      stories.set(original, id)
    }
  }
  return stories
}

function reviewOf (storyId) {
  const file = join(appRoot, 'review', `${storyId}.json`)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).verdict : undefined
}

/** todo, converted (code and story exist), returned or proven (by a review), nothing (no React file needed) */
export function statusOf (svelteFile, placement = placementFor(svelteFile)) {
  if (placement.kind === 'drop' || placement.kind === 'native') return 'nothing'
  const exists = placement.file !== undefined && existsSync(join(appRoot, placement.file))
  if (!exists) return 'todo'
  // Icons are generated and the app frame has no single original to compare with.
  if (placement.kind === 'icon' || placement.kind === 'app' || placement.kind === 'hook') return 'converted'
  const story = storiesByOriginal().get(svelteFile)
  if (story === undefined) return 'todo'
  return reviewOf(story) ?? 'converted'
}

// ---- one component ----------------------------------------------------------------------------------------------

function ts () {
  try {
    return createRequire(join(appRoot, 'package.json'))('typescript')
  } catch {
    console.error('TypeScript is missing. Install first: node common/scripts/install-run-rush.js install')
    process.exit(2)
  }
}

const lifecycle = {
  onMount: 'useEffect(() => { … }, [])',
  onDestroy: 'the cleanup of the useEffect that started it',
  beforeUpdate: 'useLayoutEffect',
  afterUpdate: 'useEffect, or CSS when it only measures',
  tick: 'not needed after a state change; flushSync only to focus something new'
}

const styleTokens = [
  [/--theme-caption-color/, 'text-caption'], [/--theme-content-color/, 'text-foreground'], [/--theme-dark-color/, 'text-muted-foreground'],
  [/--theme-darker-color|--theme-halfcontent-color|--theme-trans-color/, 'text-faint'], [/--theme-popup-color/, 'bg-popover'],
  [/--theme-popup-hover/, 'bg-accent'], [/--theme-button-hovered/, 'bg-hover'], [/--theme-button-pressed/, 'bg-pressed'],
  [/--theme-button-default/, 'bg-muted'], [/--theme-button-border/, 'border-input'], [/--theme-(divider|popup-divider|navpanel-divider)/, 'border-border'],
  [/--theme-bg-color/, 'bg-background'], [/--theme-panel-color/, 'bg-card'], [/--theme-comp-header-color/, 'bg-header'],
  [/--theme-navpanel-(color|hovered|selected)/, 'bg-sidebar, bg-sidebar-accent'], [/--highlight-select/, 'bg-selected'],
  [/--primary-button-default|--button-primary-/, 'bg-primary'], [/--theme-(error-color|state-negative-color)|--highlight-red/, 'text-destructive'],
  [/^--caption-color/, 'text-caption'], [/^--content-color|^--accent-color/, 'text-foreground'], [/^--dark-color/, 'text-faint'],
  [/^--divider-color|^--trans-content-|^--popup-divider|^--button-border/, 'border-border'], [/^--(popup|accent)-bg-color/, 'bg-popover'],
  [/^--button-bg-color|^--noborder-bg-color/, 'bg-muted'], [/^--button-bg-hover|^--noborder-bg-hover/, 'bg-hover'],
  [/^--menu-bg-select|^--popup-bg-hover/, 'bg-accent'], [/^--dangerous-bg-color/, 'bg-destructive'], [/^--primary-bg-color/, 'bg-primary'],
  [/--global-primary-TextColor/, 'text-caption'], [/--global-secondary-TextColor/, 'text-foreground'], [/--global-(tertiary|disabled)-TextColor/, 'text-muted-foreground'],
  [/--global-surface-01-BackgroundColor/, 'bg-header'], [/--global-surface-02-BackgroundColor/, 'bg-background'], [/--global-popover-BackgroundColor/, 'bg-popover'],
  [/--global-(ui|subtle-ui|surface-0\d|popover)-BorderColor/, 'border-border'], [/--global-ui-hover-/, 'bg-hover'], [/--global-ui-(active|highlight)-/, 'bg-selected'],
  [/--input-BackgroundColor/, 'bg-field'], [/--input-PlaceholderColor/, 'placeholder:text-faint'],
  [/-shadow$/, 'shadow-lg'], [/--theme-warning-color/, 'text-warning'], [/--theme-(state-positive-color|won-color)/, 'text-success'], [/--theme-link-color/, 'text-link']
]

function splitComponent (source) {
  const scripts = [...source.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
  const style = /<style[^>]*>([\s\S]*?)<\/style>/.exec(source)?.[1] ?? ''
  const markup = source
    .replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  const isModule = ([, attributes]) => attributes.includes('module')
  return {
    script: scripts.filter((s) => !isModule(s)).map((s) => s[2]).join('\n'),
    moduleScript: scripts.filter(isModule).map((s) => s[2]).join('\n'),
    markup,
    style
  }
}

/** Resolves an import of a Svelte component to its path from the repository root. */
function originalOf (specifier, name, file) {
  if (specifier.endsWith('.svelte')) {
    if (specifier.startsWith('.')) return toPosix(normalize(join(dirname(file), specifier)))
    const match = /^@hcengineering\/([^/]+)\/(.*)$/.exec(specifier)
    return match === null ? undefined : [`packages/${match[1]}/${match[2]}`, `plugins/${match[1]}/${match[2]}`].find((p) => existsSync(join(repoRoot, p)))
  }
  const folder = packageFolder(specifier, file)
  if (folder === undefined) return
  const index = join(repoRoot, folder, 'src/index.ts')
  if (!existsSync(index)) return
  const text = readFileSync(index, 'utf8')
  const path =
    new RegExp(`export \\{ default as ${name} \\} from '(\\./[^']+\\.svelte)'`).exec(text)?.[1] ??
    new RegExp(`import ${name} from '(\\./[^']+\\.svelte)'`).exec(text)?.[1]
  return path === undefined ? undefined : toPosix(join(folder, 'src', path))
}

function packageFolder (specifier, file) {
  const match = /^@hcengineering\/([^/]+)(?:\/src)?$/.exec(specifier)
  if (match !== null) {
    return [`packages/${match[1]}`, `plugins/${match[1]}`, `services/github/${match[1]}`].find((p) => existsSync(join(repoRoot, p)))
  }
  const resolved = specifier.startsWith('.') ? toPosix(normalize(join(dirname(file), specifier))).replace(/\/$/, '') : undefined
  return resolved === undefined ? undefined : /^((?:packages|plugins)\/[^/]+)\/src(?:\/index)?$/.exec(resolved)?.[1]
}

function analyse (svelteFile) {
  const t = ts()
  const source = readFileSync(join(repoRoot, svelteFile), 'utf8')
  const { script, moduleScript, markup, style } = splitComponent(source)
  const ast = t.createSourceFile('component.ts', script, t.ScriptTarget.Latest, true)
  const text = (node) => node.getText(ast)
  const oneLine = (value, max = 90) => {
    const line = value.replace(/\s+/g, ' ').trim()
    return line.length > max ? `${line.slice(0, max - 1)}…` : line
  }

  const parts = []
  const add = (part, name, target, how) => parts.push({ part, name, target, how })
  const placement = placementFor(svelteFile)
  const own = OWN_FILE_KINDS.has(placement.kind)
  const target = placement.file ?? '-'
  const base = own ? target.replace(/\.tsx?$/, '') : undefined
  const featureRoot = /^(src\/features\/[^/]+)\//.exec(target)?.[1]
  const name = toKebab(basename(svelteFile, '.svelte'))
  const lib = featureRoot === undefined ? `src/lib/${name}.ts` : `${featureRoot}/lib/${name}.ts`
  const hook = featureRoot === undefined ? `src/hooks/use-${name}.ts` : `${featureRoot}/hooks/use-${name}.ts`

  // Names that belong to one instance of the component.
  const instance = new Set()
  const imports = new Map()
  const queries = new Set()
  const functions = []
  for (const node of ast.statements) {
    if (t.isImportDeclaration(node)) {
      const specifier = node.moduleSpecifier.text
      const clause = node.importClause
      if (clause?.name !== undefined) imports.set(clause.name.text, specifier)
      if (clause?.namedBindings !== undefined && t.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) imports.set(element.name.text, specifier)
      }
    } else if (t.isVariableStatement(node)) {
      const exported = node.modifiers?.some((m) => m.kind === t.SyntaxKind.ExportKeyword) === true
      const constant = (node.declarationList.flags & t.NodeFlags.Const) !== 0
      for (const declaration of node.declarationList.declarations) {
        const variable = text(declaration.name)
        const value = declaration.initializer === undefined ? '' : text(declaration.initializer)
        if (/^createQuery\(/.test(value)) {
          queries.add(variable)
          continue
        }
        const isFunction = declaration.initializer !== undefined && (t.isArrowFunction(declaration.initializer) || t.isFunctionExpression(declaration.initializer))
        if (isFunction && !exported) {
          functions.push({ name: variable, node: declaration.initializer })
        } else if (exported && !constant) {
          instance.add(variable)
          const type = declaration.type === undefined ? '' : `: ${oneLine(text(declaration.type), 50)}`
          const optional = declaration.initializer !== undefined
          add('prop', `${variable}${optional ? '?' : ''}${type}`, target, optional && value !== 'undefined' ? `default ${oneLine(value, 30)} in the parameter list` : 'props interface')
        } else if (constant && /^(createEventDispatcher|getClient|getClientWithTxErrors)\(/.test(value)) {
          if (value.startsWith('getClient')) add('client', variable, target, 'call it inside the handler or hook; it is not state')
        } else if (constant && /^getContext\(/.test(value)) {
          add('context', oneLine(value), 'src/platform or the providing feature', 'a React context with a use…() hook')
        } else if (constant && /^(writable|derived|readable)[<(]/.test(value)) {
          add('store', variable, target, 'useState, if only this component uses it')
        } else if (constant && /^[A-Z0-9_]+$/.test(variable)) {
          add('constant', variable, target, 'top level of the file, next to its use')
        } else {
          instance.add(variable)
          if (!constant) add('state', `${variable}${value === '' ? '' : ` = ${oneLine(value, 40)}`}`, target, 'useState; useRef for an element or a value that is not shown; a const when it is only derived')
        }
      }
    } else if (t.isFunctionDeclaration(node) && node.name !== undefined) {
      const exported = node.modifiers?.some((m) => m.kind === t.SyntaxKind.ExportKeyword) === true
      if (exported) add('method', `${node.name.text}()`, target, methodHint(node.name.text))
      else functions.push({ name: node.name.text, node })
    } else if (t.isInterfaceDeclaration(node) || t.isTypeAliasDeclaration(node)) {
      add('type', node.name.text, target, 'same file; if another file needs it, export it from there')
    }
  }

  // Reactive statements.
  for (const node of ast.statements) {
    if (!t.isLabeledStatement(node) || node.label.text !== '$') continue
    const body = text(node.statement)
    const query = [...queries].find((q) => new RegExp(`\\b${q}\\.query\\s*[<(]`).test(body))
    if (query !== undefined) {
      const _class = /\.query(?:<[^(]*>)?\(\s*([\w.]+)/.exec(body)?.[1] ?? '?'
      const inHook = queries.size > 1 || body.length > 600
      add('live query', `${query}: ${_class}`, inHook ? hook : target, inHook ? 'useQuery in one hook that returns what the component shows' : 'useQuery')
      continue
    }
    const expression = t.isExpressionStatement(node.statement) ? node.statement.expression : undefined
    const inner = expression !== undefined && t.isParenthesizedExpression(expression) ? expression.expression : expression
    if (inner !== undefined && t.isBinaryExpression(inner) && inner.operatorToken.kind === t.SyntaxKind.EqualsToken) {
      const left = text(inner.left)
      if (left.startsWith('$')) add('reactive', oneLine(body), target, 'set the store in the handler that causes the change')
      else if (/\.\w+$/.test(left)) add('reactive', oneLine(body), target, 'an effect that writes to an object: compute it in render instead')
      else {
        instance.add(left)
        add('derived', oneLine(body), target, /await |\.then\(/.test(body) ? 'useEffect with a check that the answer is still wanted' : 'const during render; useMemo only when it is measurably slow')
      }
    } else {
      add('reactive', oneLine(body), target, 'move it into the event handler that changes the input; useEffect only for something outside of React')
    }
  }
  for (const query of queries) {
    if (!parts.some((p) => p.part === 'live query' && p.name.startsWith(`${query}:`))) {
      add('live query', query, hook, 'useQuery; pass undefined as query until its condition is met')
    }
  }

  // A function that uses no value of the instance is logic.
  const functionNames = new Set(functions.map((f) => f.name))
  for (const f of functions) {
    const used = new Set()
    const visit = (node) => {
      if (t.isIdentifier(node)) used.add(node.text)
      t.forEachChild(node, visit)
    }
    visit(f.node)
    const touches = [...used].some((n) => instance.has(n) || queries.has(n) || n === 'dispatch' || (n.startsWith('$') && n.length > 1))
    const calls = [...used].some((n) => n !== f.name && functionNames.has(n))
    const lines = text(f.node).split('\n').length
    if (!touches && !calls && lines > 1) add('logic', `${f.name}()`, lib, 'plain function with a unit test')
    else if (!touches && !calls) add('logic', `${f.name}()`, target, 'one line: a function above the component')
    else if (lines > 25) add('handler', `${f.name}() ${lines} lines`, target, `move the part without state to ${lib}`)
    else add('handler', `${f.name}()`, target, 'function in the component')
  }

  // Stores, events, slots and the rest of the markup.
  const stores = new Set([...`${script}\n${markup}`.matchAll(/(?<![\w$])\$([a-zA-Z_]\w*)/g)].map((m) => m[1]))
  for (const store of stores) {
    // Operators of queries and updates, such as $in and $push, look the same.
    if (!imports.has(store) && !new RegExp(`(const|let) ${store}\\b|\\{[^}]*\\b${store}\\b[^}]*\\} =`).test(script)) continue
    add('store', `$${store}`, target, `const ${store.replace(/Store$/, '')} = useStore(${store})${imports.has(store) ? ` from ${imports.get(store)}` : ''}`)
  }
  const events = new Set([...`${script}\n${markup}`.matchAll(/dispatch\(\s*'([\w-]+)'/g)].map((m) => m[1]))
  for (const event of events) add('event', event, target, event === 'changeContent' ? 'drop: the popup host follows its size' : /^(value|selected)$/.test(event) ? 'callback prop onValueChange?: (value) => void' : `callback prop on${event.charAt(0).toUpperCase()}${event.slice(1)}?: (value) => void`)
  const domEvent = (event) => `on${{ keydown: 'KeyDown', keyup: 'KeyUp', keypress: 'KeyDown', mousedown: 'MouseDown', mousemove: 'MouseMove', mouseenter: 'MouseEnter', mouseleave: 'MouseLeave', contextmenu: 'ContextMenu', dragstart: 'DragStart', dragend: 'DragEnd', dragover: 'DragOver' }[event] ?? event.charAt(0).toUpperCase() + event.slice(1)}`
  const forwarded = new Set([...markup.matchAll(/\son:([a-zA-Z]+)(?=[\s/>])/g)].map((m) => m[1]))
  for (const event of forwarded) {
    if (!events.has(event)) add('event', `${event} (forwarded)`, target, `callback prop ${domEvent(event)}`)
  }
  for (const [, attributes] of markup.matchAll(/<slot([^>]*)>/g)) {
    const slot = /name="([^"]+)"/.exec(attributes)?.[1]
    const values = attributes.replace(/name="[^"]*"/, '').replace(/\/$/, '').trim()
    const prop = slot === undefined ? 'children' : slot.replace(/-(\w)/g, (_, c) => c.toUpperCase())
    if (parts.some((p) => p.part === 'slot' && p.name === prop)) continue
    add('slot', prop, target, values === '' ? `${prop}?: ReactNode` : `render${prop.charAt(0).toUpperCase()}${prop.slice(1)}: (…) => ReactNode, because it gets ${oneLine(values, 40)}`)
  }
  for (const [, action] of new Map([...markup.matchAll(/\suse:(\w+)/g)].map((m) => [m[1], m]))) {
    const how = { tooltip: '<Hint label={…}> around the element', resizeObserver: 'CSS or a container query; useElementSize when a number is needed', lazyObserver: '<Lazy>' }
    add('action', `use:${action[1]}`, target, action[1] === 'tooltip' && /use:tooltip=\{\{[^}]*component/.test(markup) ? '<Hint> for a label; HoverCard for a component' : how[action[1]] ?? 'a ref callback that returns its cleanup')
  }
  for (const m of new Map([...markup.matchAll(/\sbind:(\w+)/g)].map((x) => [x[1], x])).values()) {
    add('binding', `bind:${m[1]}`, target, m[1] === 'this' ? 'useRef' : 'value and onValueChange')
  }
  for (const m of markup.matchAll(/\s(?:transition|in|out|animate):(\w+)/g)) add('transition', m[1], target, 'tw-animate-css classes: animate-in fade-in-0')
  for (const call of ['onMount', 'onDestroy', 'beforeUpdate', 'afterUpdate', 'tick']) {
    if (new RegExp(`\\b${call}\\(`).test(script)) add('lifecycle', call, target, lifecycle[call])
  }
  if (/\bsetContext\(/.test(script)) add('context', 'setContext', 'src/platform or this feature', 'a React context with a provider')
  if (/\bshowPopup\(/.test(script + markup)) add('popup', 'showPopup', target, 'showPopup from @/platform/popups; shadcn DropdownMenu or Popover when trigger and content are in this file')
  if (/\b(navigate|getCurrentLocation|getLocation)\(/.test(script)) add('routing', 'navigate / location', featureRoot === undefined ? target : `${featureRoot}/lib/routes.ts`, 'build the Location in a function there; navigate() in the handler')
  if (/\b(translate|translateCB)\(/.test(script)) add('text', 'translate()', target, 'useTranslate, or <IntlLabel> in markup')
  if (/\{#await translate\(/.test(markup)) add('text', '{#await translate()}', target, 'useTranslate, or <IntlLabel>')
  else if (/\{#await/.test(markup)) add('async', '{#await}', hook, 'useEffect with loading and error state in a hook')
  if (/\{@html/.test(markup)) add('html', '{@html}', target, '<Html>, never dangerouslySetInnerHTML here')
  if (/<svelte:(window|body|document)/.test(markup)) add('event', '<svelte:window>', target, 'useEffect with addEventListener and an AbortSignal')
  if (moduleScript.trim() !== '') add('module', 'context="module"', lib, 'a plain module')

  const colours = new Set()
  for (const [variable] of style.matchAll(/--[\w-]+/g)) {
    if (/^--(spacing|.*BorderRadius|global-.*-Size|body-font-size|font-family)/.test(variable)) continue
    const token = styleTokens.find(([pattern]) => pattern.test(variable))?.[1]
    if (token !== undefined) colours.add(`${variable} → ${token}`)
    else if (/[cC]olor|--theme|content|bg|divider/.test(variable) && style.includes(`var(${variable})`)) colours.add(`${variable} → no token: use the nearest one and name it in the report`)
  }

  const children = []
  const tags = new Set([...markup.matchAll(/<([A-Z]\w*)/g)].map((m) => m[1]))
  // Components that are passed on: to showPopup, to a tooltip, as an icon.
  for (const [name, specifier] of imports) {
    if (/^[A-Z]/.test(name) && !tags.has(name) && originalOf(specifier, name, svelteFile) !== undefined) tags.add(name)
  }
  for (const tag of tags) {
    const specifier = imports.get(tag)
    const original = specifier === undefined ? undefined : originalOf(specifier, tag, svelteFile)
    if (original === undefined) {
      children.push({ tag, original: specifier ?? '?', kind: '?', file: undefined, status: 'look it up' })
      continue
    }
    const child = placementFor(original)
    const ready = child.file !== undefined && existsSync(join(appRoot, child.file))
    children.push({ tag, original, kind: child.kind, file: child.file, exportName: child.exportName, notes: child.notes, status: child.kind === 'native' || child.kind === 'drop' ? child.kind : ready ? 'ready' : 'missing' })
  }

  const header = source.slice(0, 1200)
  const files = !own ? [] : [
    { file: target, content: 'the component' },
    ...(placement.kind === 'icon' ? [] : [
      { file: `${base}.story.tsx`, content: 'cases for the gallery and the review' },
      { file: `${base}.test.tsx`, content: 'behaviour, keyboard, names' }
    ]),
    ...(parts.some((p) => p.target === lib) ? [{ file: lib, content: 'logic' }, { file: lib.replace(/\.ts$/, '.test.ts'), content: 'tests of the logic' }] : []),
    ...(parts.some((p) => p.target === hook) ? [{ file: hook, content: 'data and state' }] : [])
  ]
  return {
    svelte: svelteFile,
    lines: source.split('\n').length,
    placement,
    status: statusOf(svelteFile, placement),
    licence: /PolyForm/.test(header) ? 'PolyForm Shield: keep its notice' : 'keep the copyright lines, SPDX-License-Identifier: EPL-2.0',
    files,
    parts,
    children,
    colours: [...colours]
  }
}

function methodHint (name) {
  if (name === 'canClose') return 'usePopupGuard(() => …)'
  if (/^focus|^select/.test(name)) return 'accept ref and pass it to the input'
  if (name === 'onKeydown') return 'drop: Command and Base UI handle the keys'
  return 'a prop or lifted state; useImperativeHandle only when neither works'
}

function printComponent (result) {
  const { placement } = result
  console.log(`${result.svelte}  (${result.lines} lines, ${result.status})`)
  console.log(`  Kind      ${placement.kind}${placement.users === undefined ? '' : `, ${placement.users} users`}${placement.workPackage === undefined ? '' : `, work package ${placement.workPackage}`}`)
  console.log(`  Target    ${placement.file === undefined ? 'none' : `apps/web/${placement.file}`}${placement.exportName === undefined ? '' : `  export ${placement.exportName}`}`)
  if (placement.shadcn !== undefined) console.log(`  shadcn    ${placement.shadcn}`)
  if (placement.notes !== undefined && placement.notes !== '') console.log(`  How       ${placement.notes}`)
  console.log(`  Licence   ${result.licence}`)
  if (result.files.length > 0) {
    console.log('\nFiles to write, in apps/web')
    for (const { file, content } of result.files) console.log(`  ${file.padEnd(64)} ${content}`)
  }
  console.log('\nParts')
  for (const { part, name, target, how } of result.parts) {
    console.log(`  ${part.padEnd(11)} ${name}\n              ${target === placement.file ? 'component' : target}: ${how}`)
  }
  if (result.children.length > 0) {
    console.log('\nComponents it uses')
    for (const child of result.children) {
      const file = child.file === undefined ? child.kind : `${child.exportName} from @/${child.file.replace(/^src\//, '').replace(/\.tsx?$/, '')}`
      console.log(`  ${child.tag.padEnd(24)} ${child.status.padEnd(10)} ${file}`)
    }
  }
  if (result.colours.length > 0) {
    console.log('\nColours')
    for (const colour of result.colours) console.log(`  ${colour}`)
  }
}

// ---- lists ------------------------------------------------------------------------------------------------------

function listOf (files) {
  return files.map((file) => {
    const placement = placementFor(file)
    return { svelte: file, status: statusOf(file, placement), ...placement }
  })
}

function printList (list) {
  for (const { svelte, status, kind, file } of list) {
    console.log(`${status.padEnd(10)} ${kind.padEnd(13)} ${svelte}\n${' '.repeat(25)}→ ${file === undefined ? '-' : `apps/web/${file}`}`)
  }
  printCounts(list)
}

function countBy (list, key) {
  const counts = {}
  for (const item of list) counts[item[key]] = (counts[item[key]] ?? 0) + 1
  return counts
}

function printCounts (list) {
  const counts = countBy(list, 'status')
  console.log(`\n${list.length} components: ${Object.entries(counts).map(([status, n]) => `${n} ${status}`).join(', ')}`)
}

function printInventory (list) {
  const groups = new Map()
  for (const item of list) {
    const group = item.svelte.split('/').slice(0, item.svelte.startsWith('services') ? 3 : 2).join('/')
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(item)
  }
  const columns = ['todo', 'converted', 'returned', 'proven', 'nothing']
  console.log(`${'Package'.padEnd(44)}${['all', ...columns].map((c) => c.padStart(11)).join('')}`)
  const row = (name, items) => {
    const counts = countBy(items, 'status')
    console.log(`${name.padEnd(44)}${[items.length, ...columns.map((c) => counts[c] ?? 0)].map((n) => String(n).padStart(11)).join('')}`)
  }
  for (const [group, items] of [...groups].sort((a, b) => b[1].length - a[1].length)) row(group, items)
  row('Total', list)
}

function printOpen () {
  let count = 0
  for (const file of walk(appSrc, (name) => name.endsWith('.tsx'))) {
    for (const [, original] of readFileSync(file, 'utf8').matchAll(/notConverted\('([^']+)'\)/g)) {
      const placement = placementFor(original)
      const ready = placement.file !== undefined && existsSync(join(appRoot, placement.file))
      const target = placement.file === undefined ? `${placement.kind}: ${placement.notes}` : `apps/web/${placement.file}`
      console.log(`${ready ? 'replace now' : 'waiting    '} ${toPosix(relative(repoRoot, file))}\n            ${original} → ${target}`)
      count++
    }
  }
  console.log(`\n${count} uses of notConverted()`)
}

const jsonFile = option('json')
const output = (data, print) => {
  if (!flag('json')) print(data)
  else if (jsonFile !== undefined && !jsonFile.startsWith('--')) writeFileSync(jsonFile, JSON.stringify(data, null, 2))
  else console.log(JSON.stringify(data, null, 2))
}

if (import.meta.filename === resolve(process.argv[1])) {
  const [path] = args
  if (flag('inventory')) {
    output(listOf(allSvelteFiles()), printInventory)
  } else if (flag('open')) {
    printOpen()
  } else if (flag('package')) {
    const number = Number(option('package'))
    output(listOf([...loadMapping()].filter(([, m]) => m.workPackage === number).map(([file]) => file)), printList)
  } else if (path === undefined || path.startsWith('--')) {
    console.error('Usage: node where.mjs <file.svelte | folder | --package n | --inventory | --open> [--json [file]]')
    process.exit(2)
  } else {
    const file = [resolve(path), join(repoRoot, path)].find((candidate) => existsSync(candidate))
    if (file === undefined) {
      console.error(`${path} does not exist`)
      process.exit(2)
    }
    const fromRoot = toPosix(relative(repoRoot, file))
    if (statSync(file).isDirectory()) output(listOf(allSvelteFiles().filter((f) => f.startsWith(`${fromRoot}/`))), printList)
    else output(analyse(fromRoot), printComponent)
  }
}

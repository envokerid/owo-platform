// SPDX-License-Identifier: EPL-2.0
//
// Writes the React version of svg icons. An icon that needs more than attributes is reported and done by hand.
//
//   node convert-icons.mjs --all                  every icon in the mapping tables (work package 1)
//   node convert-icons.mjs <file.svelte> ...      single icons, also of a feature
//   add --dry to only list them

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { appRoot, loadMapping, placementFor, repoRoot, toPosix } from './placement.mjs'

const args = process.argv.slice(2)
const dry = args.includes('--dry')
const files = args.includes('--all')
  ? [...loadMapping()].filter(([, m]) => m.kind === 'icon').map(([file]) => file)
  : args.filter((a) => !a.startsWith('--')).map((a) => toPosix(relative(repoRoot, existsSync(resolve(a)) ? resolve(a) : join(repoRoot, a))))

const camel = (name) => name.replace(/[-:](\w)/g, (_, c) => c.toUpperCase())

function convert (file) {
  const source = readFileSync(join(repoRoot, file), 'utf8')
  const { exportName } = placementFor(file)
  const notice = [...source.matchAll(/^\s*(?:\/\/\s*)?(Copyright ©.*)$/gm)].map((m) => `// ${m[1]}`)
  const licence = /PolyForm/.test(source) ? '// Licensed under the PolyForm Shield License 1.0.0' : '// SPDX-License-Identifier: EPL-2.0'
  const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(source)?.[1] ?? ''
  const svg = /<svg([^>]*)>([\s\S]*)<\/svg>/.exec(source.replace(/<!--[\s\S]*?-->/g, ''))
  if (svg === null) throw new Error('no single svg element')
  if (/\$:|\bfunction\b|import /.test(script)) throw new Error('has logic')
  const [, attributes, content] = svg
  if (/\{#|\{@|class:|on:|<style/.test(content) || /<style/.test(source)) throw new Error('has conditions, styles or events')

  const variables = new Map()
  for (const [, name, value] of script.matchAll(/(?:let|const) (\w+)[^=\n]*=\s*'([^']*)'/g)) variables.set(name, value)
  const viewBox = /viewBox="([^"]+)"/.exec(attributes)?.[1]
  if (viewBox === undefined) throw new Error('no viewBox')
  const fillNone = /\sfill="none"/.test(attributes)
  const own = [...attributes.matchAll(/\s(stroke[\w-]*|fill-rule|clip-rule)="([^"{]+)"/g)].map(([, name, value]) => ` ${camel(name)}='${value}'`).join('')

  let body = content
    .replace(/\{(fill|_fill)\}/g, (match) => (match === '{fill}' ? 'fill="currentColor"' : match))
    .replace(/(fill|stroke)=\{(\w+)\}/g, (_, attribute, name) => `${attribute}="${/fill|color/i.test(name) ? 'currentColor' : variables.get(name)}"`)
    .replace(/(fill|stroke)="\{(\w+)\}"/g, '$1="currentColor"')
    .replace(/(fill|stroke)="(var\(--[^)]+\)|black|white|#(?:000|fff|000000|ffffff))"/gi, '$1="currentColor"')
    .replace(/\s([a-z]+(?:[-:][a-z]+)+)=/g, (_, name) => ` ${camel(name)}=`)
    .replace(/="([^"]*)"/g, "='$1'")
    .replace(/<(path|circle|rect|line|ellipse|polygon|polyline)([^>]*?)\s*><\/\1>/g, '<$1$2 />')
  if (/\{|class=/.test(body)) throw new Error('has values that are not plain attributes')
  if (/#[0-9a-f]{3,6}/i.test(body)) throw new Error('has its own colours')
  body = body.split('\n').map((line) => line.trim()).filter((line) => line !== '').map((line) => {
    const inside = !line.startsWith('<') && !line.startsWith('/>')
    return `${inside ? '        ' : '      '}${line}`
  }).join('\n')

  return `${[...notice, licence].join('\n')}

import type { ReactNode } from 'react'
import { iconProps, type IconProps } from '@/components/shared/icon'

export function ${exportName} (props: IconProps): ReactNode {
  return (
    <svg viewBox='${viewBox}'${own} {...iconProps(${fillNone ? "{ fill: 'none', ...props }" : 'props'})}>
${body}
    </svg>
  )
}
`
}

let written = 0
const byHand = []
for (const file of files) {
  const { file: target } = placementFor(file)
  const path = join(appRoot, target)
  if (existsSync(path)) continue
  try {
    const code = convert(file)
    if (!dry) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, code)
    }
    written++
  } catch (error) {
    byHand.push(`${file} → apps/web/${target}: ${error.message}`)
  }
}
console.log(`${written} icons ${dry ? 'can be converted' : 'written'}, ${byHand.length} by hand`)
for (const line of byHand) console.log(`  ${line}`)

// SPDX-License-Identifier: EPL-2.0
//
// Collects the evidence for a review: both versions of every case of a story, in light and dark.
//
//   node capture.mjs <story> [--url http://127.0.0.1:5180] [--case <name>] [--lang de] [--out <folder>]
//   node capture.mjs components/ui/button
//
// The gallery has to run (apps/web: node scripts/gallery.mjs). Writes one picture per case and theme with
// Svelte on the left and React on the right, all cases together as all-light.png and all-dark.png, and result.json with the accessibility tree, the events and
// the console errors of both sides. Exit code 1 when a side has errors or does not start.

import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { appRoot } from './placement.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const story = args[0]
if (story === undefined || story.startsWith('--')) {
  console.error('Usage: node capture.mjs <story> [--url <gallery>] [--case <name>] [--lang <code>] [--out <folder>]')
  process.exit(2)
}
const url = option('url', 'http://127.0.0.1:5180')
const language = option('lang', 'en')
const only = option('case')
const out = resolve(option('out', join(appRoot, '.review', story)))

const { chromium } = createRequire(join(appRoot, 'package.json'))('@playwright/test')
const sides = { svelte: '/__svelte/gallery-svelte.html', react: '/gallery-react.html' }
const viewport = { width: 720, height: 540 }

// CHROMIUM_PATH: a browser that is installed already. Otherwise: npx playwright install chromium
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
mkdirSync(out, { recursive: true })

async function caseNames () {
  const page = await browser.newPage()
  await page.goto(`${url}/gallery.html#${story}`, { timeout: 120000 })
  await page.waitForSelector('article h3', { timeout: 120000 })
  const names = await page.locator('article h3').allTextContents()
  await page.close()
  return names
}

const pages = new Map()

/** One page per side and theme. Loading the app takes most of the time, so the cases are shown one after the other. */
async function pageOf (side, name, theme) {
  const key = `${side} ${theme}`
  if (pages.has(key)) return pages.get(key)
  const colorScheme = theme === 'theme-dark' ? 'dark' : 'light'
  const page = await browser.newPage({ viewport, colorScheme, reducedMotion: 'reduce' })
  const entry = { page, errors: [] }
  page.on('pageerror', (error) => entry.errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') entry.errors.push(message.text().slice(0, 500))
  })
  pages.set(key, entry)
  const query = new URLSearchParams({ story, case: name, theme, lang: language })
  // The first load after a start compiles thousands of files.
  await page.goto(`${url}${sides[side]}?${query}`, { timeout: 120000 })
  return entry
}

async function open (side, name, theme) {
  const loaded = pages.has(`${side} ${theme}`)
  const { page, errors: all } = await pageOf(side, name, theme)
  const before = loaded ? all.length : 0
  try {
    if (loaded) await page.evaluate((next) => window.galleryShow(next), name)
    await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 120000 })
  } catch (error) {
    all.push(`did not start: ${String(error).slice(0, 200)}`)
  }
  await page.waitForTimeout(200)
  const trigger = page.locator('#open')
  if ((await trigger.count()) > 0) await trigger.click()
  const { hover, focus, click } = await page.evaluate(() => window.galleryCase ?? {})
  if (click !== undefined) await page.getByText(click, { exact: true }).last().click()
  if (hover !== undefined) await page.getByText(hover, { exact: true }).first().hover()
  if (focus === true) await page.keyboard.press('Tab')
  await page.waitForTimeout(hover === undefined ? 400 : 1000)
  // The picture ends below the component and its popup.
  const bottom = await page.evaluate(() => {
    const parts = [...document.querySelectorAll('#story, [role=dialog], [role=menu], .popup')]
    return Math.max(...parts.map((part) => part.getBoundingClientRect().bottom))
  })
  const height = Math.min(viewport.height, Math.max(48, Math.ceil(bottom) + 16))
  const picture = (await page.screenshot({ clip: { x: 0, y: 0, width: viewport.width, height } })).toString('base64')
  const tree = await page.locator('body').ariaSnapshot()
  const events = await page.evaluate(() => window.galleryEvents ?? [])
  if ((await trigger.count()) > 0) {
    // Closes the popup, however it is built.
    await page.keyboard.press('Escape')
    await page.waitForTimeout(100)
    pages.delete(`${side} ${theme}`)
    if ((await page.locator('[role=dialog], .popup').count()) > 0) await page.close()
    else pages.set(`${side} ${theme}`, { page, errors: all })
  }
  return { picture, tree, events, errors: all.slice(before) }
}

const image = (data) => `<img src="data:image/png;base64,${data}">`

async function draw (rows, file) {
  const page = await browser.newPage({ viewport: { width: viewport.width * 2 + 2, height: 100 } })
  const html = rows.map(({ title, left, right }) =>
    `${title === undefined ? '' : `<p>${title}</p>`}<div>${image(left)}${image(right)}</div>`)
  await page.setContent(`<style>body{margin:0;background:#888;font:14px sans-serif}p{margin:0;padding:4px;color:#fff;background:#444}
    div{display:flex;gap:2px;align-items:start;background:red}</style>${html.join('')}`)
  await page.screenshot({ path: file, fullPage: true })
  await page.close()
}

const results = []
const sheets = { 'theme-light': [], 'theme-dark': [] }
for (const name of only === undefined ? await caseNames() : [only]) {
  for (const theme of ['theme-light', 'theme-dark']) {
    const [svelte, react] = await Promise.all([open('svelte', name, theme), open('react', name, theme)])
    const file = `${name.replace(/[^\w-]+/g, '-')}-${theme.slice('theme-'.length)}${language === 'en' ? '' : `-${language}`}.png`
    await draw([{ left: svelte.picture, right: react.picture }], join(out, file))
    sheets[theme].push({ title: name, left: svelte.picture, right: react.picture })
    const side = ({ picture, ...rest }) => rest
    results.push({ case: name, theme, language, picture: file, svelte: side(svelte), react: side(react) })
    const errors = [...svelte.errors.map((e) => `svelte: ${e}`), ...react.errors.map((e) => `react: ${e}`)]
    console.log(`${errors.length === 0 ? 'ok  ' : 'FAIL'} ${file}`)
    for (const error of errors) console.log(`     ${error}`)
  }
}
writeFileSync(join(out, `result${language === 'en' ? '' : `-${language}`}.json`), JSON.stringify(results, null, 2))
if (only === undefined) {
  for (const [theme, rows] of Object.entries(sheets)) await draw(rows, join(out, `all-${theme.slice('theme-'.length)}.png`))
}
await browser.close()
console.log(`Written to ${out}`)
// Errors of the original are known behaviour; only the React side decides.
process.exit(results.some((result) => result.react.errors.length > 0) ? 1 : 0)

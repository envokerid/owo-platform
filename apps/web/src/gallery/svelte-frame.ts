// SPDX-License-Identifier: EPL-2.0

import {
  Popup,
  showPopup,
  TooltipInstance,
  type AnySvelteComponent,
  type PopupAlignment
} from '@hcengineering/ui'
import { startTheme } from '@/lib/theme'
import { startWindowState } from '@/app/window-state'
import { prepare } from './prepare'
import { loadCase, readParams, report, showCases, type Story, type StoryCase } from './story'
import '../../../../packages/theme/styles/global.scss'

const originals = import.meta.glob<{ default: AnySvelteComponent }>([
  '../../../../packages/*/src/**/*.svelte',
  '../../../../plugins/*/src/**/*.svelte',
  '../../../../services/github/*/src/**/*.svelte'
])

async function loadOriginal (story: Story, current: StoryCase): Promise<any> {
  const source = current.svelte ?? story.svelte
  if (typeof source === 'function') return (await source()).default
  const load = originals[`../../../../${source}`]
  if (load === undefined) throw new Error(`${source} does not exist`)
  return (await load()).default
}

/** Svelte 4 has no public way to pass slot content from code; this is what its compiler generates. */
function htmlSlots (slots: Record<string, string>): Record<string, unknown> {
  const create = (html: string) => () => {
    const template = document.createElement('template')
    template.innerHTML = html
    const nodes = [...template.content.childNodes]
    return {
      c () {},
      m (target: Node, anchor?: Node) {
        for (const node of nodes) target.insertBefore(node, anchor ?? null)
      },
      p () {},
      i () {},
      o () {},
      d (detaching: boolean) {
        if (detaching) for (const node of nodes) node.parentNode?.removeChild(node)
      }
    }
  }
  return Object.fromEntries(Object.entries(slots).map(([name, html]) => [name, [create(html)]]))
}

const events = ['click', 'change', 'input', 'value', 'close', 'select', 'selected', 'blur', 'update', 'submit', 'delete']

function mount (Original: any, current: StoryCase, target: HTMLElement): { $destroy: () => void } {
  const slots = current.svelteSlots === undefined ? {} : { $$slots: htmlSlots(current.svelteSlots), $$scope: {} }
  const component = new Original({ target, props: { ...current.props, ...current.svelteProps, ...slots } })
  for (const event of events) {
    component.$on(event, (e: CustomEvent) => {
      report(event, e instanceof CustomEvent ? e.detail : undefined)
    })
  }
  return component
}

const params = readParams(window.location.search)
const { story } = await loadCase(params)
await prepare(params, story)
startTheme()
startWindowState()

document.body.style.margin = '0'
const target = document.getElementById('root') as HTMLElement
let mounted: { $destroy: () => void } | undefined

function openButton (Original: AnySvelteComponent, current: StoryCase): HTMLElement {
  const button = document.createElement('button')
  button.id = 'open'
  button.className = 'antiButton regular medium sh-no-shape bs-solid jf-center'
  button.style.padding = '0 .75rem'
  button.textContent = 'open'
  button.addEventListener('click', () => {
    const position = current.popup === 'anchor' ? button : current.popup
    showPopup(Original, { ...current.props, ...current.svelteProps }, position as PopupAlignment, (result) => {
      report('close', result)
    })
  })
  return button
}

showCases(story, async (current) => {
  const Original = await loadOriginal(story, current)
  mounted?.$destroy()
  mounted = undefined
  document.getElementById('story')?.remove()
  const area = document.createElement('div')
  area.id = 'story'
  area.style.padding = '1rem'
  if (current.width !== undefined) area.style.width = `${current.width}px`
  if (current.height !== undefined) area.style.height = `${current.height}px`
  area.style.boxSizing = 'border-box'
  target.prepend(area)
  if (current.popup === undefined) mounted = mount(Original, current, area)
  else area.append(openButton(Original, current))
}, params.name)
// eslint-disable-next-line no-new
new Popup({ target })
// eslint-disable-next-line no-new
new TooltipInstance({ target })

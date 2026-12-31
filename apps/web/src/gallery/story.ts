// SPDX-License-Identifier: EPL-2.0

import type { AnySvelteComponent, PopupPosAlignment } from '@hcengineering/ui'
import type { ComponentType, ReactNode } from 'react'

/** One state of a component, shown by both apps with the same data. */
export interface StoryCase {
  /** Another original than the story's: one React component often replaces several Svelte components. */
  svelte?: string
  /** Props with the same name and value in both versions. */
  props?: Record<string, unknown>
  /** Props that are named differently or do not exist in Svelte. */
  reactProps?: Record<string, unknown>
  svelteProps?: Record<string, unknown>
  /** Content of Svelte slots as HTML. For anything more, write a `name.story.svelte` and set `svelte` to it. */
  svelteSlots?: Record<string, string>
  /** Renders the React side when one element with props is not enough. Hooks are allowed. */
  render?: () => ReactNode
  /** Opens both versions with showPopup: a position name, or 'anchor' for a popover at a button. */
  popup?: PopupPosAlignment | 'anchor'
  /** Width of the area, for long text and narrow panes. */
  width?: number
  /** Height of the area, for a component that fills its parent. */
  height?: number
  /** Leaves out the demo documents, for the empty state of a component that loads its data. Needs `data` on the story. */
  noData?: boolean
  /** The picture is taken with the pointer over the element with this text. */
  hover?: string
  /** The picture is taken after a click on the element with this text, for loading and error states. */
  click?: string
  /** The picture is taken after pressing Tab once. */
  focus?: boolean
}

export interface Story {
  /** Path of the original from the repository root, or a loader of a `name.story.svelte`. */
  svelte: string | (() => Promise<{ default: AnySvelteComponent }>)
  component?: ComponentType<any>
  /** Needs documents: both versions get a client with the data of gallery/demo-data.ts. */
  data?: boolean
  cases: Record<string, StoryCase>
}

/** Default export of every `*.story.tsx`. */
export function defineStory (story: Story): Story {
  return story
}

export const stories = import.meta.glob<Story>('../**/*.story.tsx', { import: 'default' })

/** `components/shared/edit-box` for `../components/shared/edit-box.story.tsx` */
export function storyId (file: string): string {
  return file.replace(/^\.\.\//, '').replace(/\.story\.tsx$/, '')
}

export interface FrameParams {
  story: string
  name: string
  theme: string
  language: string
}

export function readParams (search: string): FrameParams {
  const params = new URLSearchParams(search)
  return {
    story: params.get('story') ?? '',
    name: params.get('case') ?? '',
    theme: params.get('theme') ?? 'theme-light',
    language: params.get('lang') ?? 'en'
  }
}

export async function loadCase (params: FrameParams): Promise<{ story: Story, current: StoryCase }> {
  const file = Object.keys(stories).find((name) => storyId(name) === params.story)
  if (file === undefined) throw new Error(`No story ${params.story}`)
  const story = await stories[file]()
  const current = story.cases[params.name]
  if (current === undefined) throw new Error(`${params.story} has no case ${params.name}`)
  return { story, current }
}

interface GalleryWindow {
  galleryEvents?: string[]
  /** For scripts/capture.mjs: shows another case without loading the page again. */
  galleryShow?: (name: string) => Promise<void>
  galleryCase?: Pick<StoryCase, 'hover' | 'focus' | 'click'>
}

const galleryWindow = window as unknown as GalleryWindow

/** Shows the first case and lets a script ask for the others. */
export function showCases (story: Story, show: (current: StoryCase, name: string) => void | Promise<void>, first: string): void {
  let empty = false
  galleryWindow.galleryShow = async (name) => {
    delete document.documentElement.dataset.ready
    galleryWindow.galleryEvents = []
    const current = story.cases[name]
    galleryWindow.galleryCase = { hover: current.hover, focus: current.focus, click: current.click }
    if (story.data === true && (current.noData === true) !== empty) {
      empty = !empty
      const { connectDemoClient } = await import('./demo-client')
      await connectDemoClient(!empty)
    }
    await show(current, name)
    document.documentElement.dataset.ready = 'true'
  }
  void galleryWindow.galleryShow(first)
}

/** Tells the gallery what a component reported, so that events can be compared. */
export function report (event: string, value: unknown): void {
  let text: string
  try {
    text = JSON.stringify(value) ?? 'undefined'
  } catch {
    text = String(value)
  }
  window.parent.postMessage({ gallery: true, event, value: text }, '*')
  ;(galleryWindow.galleryEvents ??= []).push(`${event} ${text}`)
}

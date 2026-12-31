// Copyright © 2020 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import {
  checkMobile,
  deviceOptionsStore,
  deviceSizes,
  deviceWidths,
  getLocalWeekStart,
  isAppFocusedStore,
  type WidthType
} from '@hcengineering/ui'
import { loadFirstDayOfWeek, resolveFirstDayOfWeek } from '@hcengineering/ui/src/firstDayOfWeek'
import { themeStore } from '@hcengineering/theme'
import { get } from 'svelte/store'

/** The size name of a window width, and for each name whether the window is at least that wide. */
export function windowSizes (width: number): { size: WidthType, sizes: Record<WidthType, boolean> } {
  const last = deviceWidths[deviceWidths.length - 2]
  const size = deviceSizes[deviceWidths.findIndex((limit) => (limit === -1 ? last < width : limit > width))]
  const entries = deviceWidths.map((limit, i) => {
    const name = deviceSizes[i]
    return [name, limit === -1 ? last < width : width > limit || size === name]
  })
  return { size, sizes: Object.fromEntries(entries) }
}

/** Keeps deviceOptionsStore and isAppFocusedStore up to date. Returns the cleanup. */
export function startWindowState (): () => void {
  const abort = new AbortController()
  const { signal } = abort

  const updateSize = (): void => {
    const { innerWidth: docWidth, innerHeight: docHeight } = window
    deviceOptionsStore.update((device) => ({
      ...device,
      docWidth,
      docHeight,
      isPortrait: docWidth <= docHeight,
      isMobile: checkMobile(),
      minWidth: docWidth <= 480,
      twoRows: docWidth <= 680,
      ...windowSizes(docWidth)
    }))
  }
  updateSize()
  deviceOptionsStore.update((device) => ({
    ...device,
    firstDayOfWeek: resolveFirstDayOfWeek(loadFirstDayOfWeek(), getLocalWeekStart())
  }))
  window.addEventListener('resize', updateSize, { signal })

  const stopTheme = themeStore.subscribe((theme) => {
    if (theme === undefined) return
    deviceOptionsStore.update((device) => ({ ...device, language: theme.language, fontSize: theme.fontSize }))
  })

  const updateFocus = (focused: boolean): void => {
    const next = focused && !document.hidden && document.hasFocus()
    if (get(isAppFocusedStore) !== next) isAppFocusedStore.set(next)
  }
  document.addEventListener('visibilitychange', () => { updateFocus(!document.hidden) }, { signal })
  window.addEventListener('focus', () => { updateFocus(true) }, { signal })
  window.addEventListener('wheel', () => { updateFocus(true) }, { signal, passive: true })
  window.addEventListener('blur', () => { updateFocus(false) }, { signal })
  // Many inputs save on blur, so closing the tab has to blur the active one.
  window.addEventListener('beforeunload', () => { (document.activeElement as HTMLElement | null)?.blur() }, { signal })

  return () => {
    abort.abort()
    stopTheme()
  }
}

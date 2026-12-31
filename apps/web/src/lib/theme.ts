// Copyright © 2020 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import {
  getCurrentEmoji,
  getCurrentFontSize,
  getCurrentLanguage,
  getCurrentTheme,
  isThemeDark,
  selectLanguagePreference,
  ThemeOptions,
  themeStore,
  ThemeVariant
} from '@hcengineering/theme'
import { writable } from 'svelte/store'

export const currentThemeStore = writable<string>(getCurrentTheme())
export const currentFontSizeStore = writable<string>(getCurrentFontSize())
export const currentEmojiStore = writable<string>(getCurrentEmoji())

function apply (): void {
  const dark = isThemeDark(getCurrentTheme())
  const fontSize = getCurrentFontSize()
  const emoji = getCurrentEmoji()
  document.documentElement.className = `${dark ? ThemeVariant.Dark : ThemeVariant.Light} ${fontSize} ${emoji}`
  themeStore.set(new ThemeOptions(fontSize === 'normal-font' ? 16 : 14, dark, getCurrentLanguage(), emoji))
}

export function setTheme (theme: string): void {
  localStorage.setItem('theme', theme)
  currentThemeStore.set(theme)
  apply()
}

export function setFontSize (fontSize: string): void {
  localStorage.setItem('fontsize', fontSize)
  currentFontSizeStore.set(fontSize)
  apply()
}

export function setEmoji (emoji: string): void {
  localStorage.setItem('emoji', emoji)
  currentEmojiStore.set(emoji)
  apply()
}

/** @param language null follows the browser */
export async function setLanguage (language: string | null): Promise<void> {
  await selectLanguagePreference(language)
  apply()
}

/** Applies the saved choices and follows the system theme. Returns the cleanup. */
export function startTheme (): () => void {
  apply()
  const media = matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', apply)
  return () => {
    media.removeEventListener('change', apply)
  }
}

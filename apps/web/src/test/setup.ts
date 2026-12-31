// SPDX-License-Identifier: EPL-2.0

import '@testing-library/jest-dom/vitest'
import { addStringsLoader, platformId } from '@hcengineering/platform'
import { loadLang as loadPlatform } from '@hcengineering/platform/lang'
import { initThemeStore, setLanguagePreference } from '@hcengineering/theme'
import { presentationId } from '@hcengineering/presentation/src/plugin'
import { uiId } from '@hcengineering/ui/src/plugin'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no layout and no media queries.
window.matchMedia ??= (query: string) =>
  ({ matches: false, media: query, addEventListener () {}, removeEventListener () {} }) as unknown as MediaQueryList
window.ResizeObserver ??= class {
  observe (): void {}
  unobserve (): void {}
  disconnect (): void {}
}
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.getAnimations ??= () => []

setLanguagePreference('en')
addStringsLoader(platformId, loadPlatform)
addStringsLoader(uiId, async (lang) => await import(`../../../../packages/ui/lang/${lang}.json`))
addStringsLoader(presentationId, async (lang) => await import(`../../../../packages/presentation/lang/${lang}.json`))
initThemeStore()

afterEach(() => {
  cleanup()
})

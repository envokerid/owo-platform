// SPDX-License-Identifier: EPL-2.0

import { translateCB, type IntlString } from '@hcengineering/platform'
import { languageStore } from '@hcengineering/theme'
import { deepEqual } from 'fast-equals'
import { useEffect, useRef, useState } from 'react'
import { useStore } from './use-store'

type Params = Record<string, unknown>

/** The translated text when its language file is loaded, otherwise undefined. */
function translateNow (label: IntlString, params: Params, language: string): string | undefined {
  let pending = true
  let text: string | undefined
  translateCB(label, params, language, (result) => {
    if (pending) text = result
  })
  pending = false
  return text
}

/**
 * Translates a text for places that need a string: placeholder, aria-label, title.
 * In markup use <IntlLabel>.
 *
 * @public
 */
export function useTranslate (label: IntlString | undefined, params: Params = {}): string {
  const language = useStore(languageStore)
  const stableParams = useRef(params)
  if (!deepEqual(stableParams.current, params)) stableParams.current = params
  const current = stableParams.current

  const [loaded, setLoaded] = useState<{ label: IntlString, params: Params, language: string, text: string }>()
  const text = label === undefined ? '' : translateNow(label, current, language)

  useEffect(() => {
    if (label === undefined || text !== undefined) return
    let active = true
    translateCB(label, current, language, (result) => {
      if (active) setLoaded({ label, params: current, language, text: result })
    })
    return () => {
      active = false
    }
  }, [label, current, language, text])

  if (text !== undefined) return text
  const matches = loaded?.label === label && loaded?.params === current && loaded?.language === language
  return matches ? loaded.text : ''
}

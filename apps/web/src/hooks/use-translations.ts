// SPDX-License-Identifier: EPL-2.0

import { translate, type IntlString } from '@hcengineering/platform'
import { languageStore } from '@hcengineering/theme'
import { deepEqual } from 'fast-equals'
import { useEffect, useRef, useState } from 'react'
import { useStore } from './use-store'

/** The texts of a list of labels by label, for searching and sorting. Empty until they are loaded. */
export function useTranslations (labels: IntlString[]): ReadonlyMap<IntlString, string> {
  const language = useStore(languageStore)
  const stable = useRef(labels)
  if (!deepEqual(stable.current, labels)) stable.current = labels
  const current = stable.current
  const [texts, setTexts] = useState<ReadonlyMap<IntlString, string>>(new Map())

  useEffect(() => {
    let active = true
    void Promise.all(
      current.map(async (label): Promise<[IntlString, string]> => [label, await translate(label, {}, language)])
    ).then((entries) => {
      if (active) setTexts(new Map(entries))
    })
    return () => {
      active = false
    }
  }, [current, language])

  return texts
}

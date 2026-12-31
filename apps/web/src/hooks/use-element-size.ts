// SPDX-License-Identifier: EPL-2.0

import { useState, type RefCallback } from 'react'

export interface ElementSize {
  width: number
  height: number
}

/**
 * The size of an element, for places where CSS and container queries cannot do it.
 * Give the returned function to `ref`.
 */
export function useElementSize (): [ref: RefCallback<HTMLElement>, size: ElementSize] {
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 })
  const [ref] = useState<RefCallback<HTMLElement>>(() => (element: HTMLElement | null) => {
    if (element === null) return
    const observer = new ResizeObserver(() => {
      const { offsetWidth: width, offsetHeight: height } = element
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }))
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  })
  return [ref, size]
}

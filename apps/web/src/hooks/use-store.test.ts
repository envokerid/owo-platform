// SPDX-License-Identifier: EPL-2.0

import { act, renderHook } from '@testing-library/react'
import { derived, writable } from 'svelte/store'
import { describe, expect, it } from 'vitest'
import { useStore } from './use-store'

describe('useStore', () => {
  it('returns the value and follows changes', () => {
    const store = writable(1)
    const { result } = renderHook(() => useStore(store))
    expect(result.current).toBe(1)
    act(() => { store.set(2) })
    expect(result.current).toBe(2)
  })

  it('follows a store that changes its value in place', () => {
    const store = writable<string[]>([])
    const { result } = renderHook(() => useStore(store).length)
    act(() => {
      store.update((items) => {
        items.push('a')
        return items
      })
    })
    expect(result.current).toBe(1)
  })

  it('reads a derived store and stops listening when it is unmounted', () => {
    let stops = 0
    const source = writable(2)
    const store = derived(source, (value, set) => {
      set(value * 2)
      return () => { stops++ }
    }, 0)
    const { result, unmount } = renderHook(() => useStore(store))
    expect(result.current).toBe(4)
    const before = stops
    unmount()
    expect(stops).toBe(before + 1)
  })
})

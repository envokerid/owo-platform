// SPDX-License-Identifier: EPL-2.0

import { useMemo, useSyncExternalStore } from 'react'
import { get, type Readable } from 'svelte/store'

/**
 * Reads a platform store (themeStore, location, permissionsStore, ...) and renders again when it is set.
 *
 * Some platform stores change their value in place and set the same object again. That counts as a change here,
 * but not for the dependencies of useMemo and useEffect: compare a field of the value there, not the value.
 *
 * @public
 */
export function useStore<T> (store: Readable<T>): T {
  const source = useMemo(() => {
    let box: { value: T } | undefined
    return {
      subscribe (onChange: () => void) {
        let initial = true
        const unsubscribe = store.subscribe((value) => {
          if (initial && box?.value === value) return
          box = { value }
          onChange()
        })
        initial = false
        return unsubscribe
      },
      getSnapshot () {
        box ??= { value: get(store) }
        return box
      }
    }
  }, [store])
  return useSyncExternalStore(source.subscribe, source.getSnapshot).value
}

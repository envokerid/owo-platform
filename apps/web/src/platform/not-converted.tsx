// SPDX-License-Identifier: EPL-2.0

import type { ComponentType } from 'react'

/**
 * Takes the place of a Svelte component that has no React version yet.
 * Give it the props of the future component: they are ignored now, and the line stays when it is replaced.
 */
export function notConverted (svelteFile: string): ComponentType<Record<string, unknown>> {
  // A classic function, because reused code may extend a component class.
  function NotConverted (): React.ReactNode {
    return (
      <div
        data-not-converted={svelteFile}
        className='rounded-md border border-dashed border-warning p-2 text-xs text-warning'
      >
        {svelteFile}
      </div>
    )
  }
  NotConverted.displayName = `NotConverted(${svelteFile})`
  return NotConverted
}

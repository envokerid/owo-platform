// SPDX-License-Identifier: EPL-2.0

/**
 * Stands in for `svelte` in the reused TypeScript of the platform. Stores come from `svelte/store` and keep working.
 * Component lifecycle does not exist outside of a Svelte component, so those functions explain what to use instead.
 */
function unavailable (name: string, instead: string): (...args: unknown[]) => never {
  return () => {
    throw new Error(`${name}() of Svelte was called in the React app. ${instead}`)
  }
}

export const onMount = unavailable('onMount', 'Use useEffect in the component.')
export const onDestroy = unavailable('onDestroy', 'Use the cleanup of useEffect, or useQuery for live queries.')
export const beforeUpdate = unavailable('beforeUpdate', 'Use useLayoutEffect in the component.')
export const afterUpdate = unavailable('afterUpdate', 'Use useEffect in the component.')
export const getContext = unavailable('getContext', 'Use a React context.')
export const setContext = unavailable('setContext', 'Use a React context.')
export const hasContext = unavailable('hasContext', 'Use a React context.')
export const createEventDispatcher = unavailable('createEventDispatcher', 'Use callback props.')

/** Resolves after React had the chance to render. */
export async function tick (): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve))
}

export class SvelteComponent {
  constructor () {
    throw new Error('A Svelte component was created in the React app.')
  }
}
export { SvelteComponent as SvelteComponentTyped }

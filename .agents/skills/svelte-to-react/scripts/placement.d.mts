// SPDX-License-Identifier: EPL-2.0

export interface Placement {
  kind: string
  file?: string
  exportName?: string
  shadcn?: string
  notes?: string
  users?: number
}

export function placementFor (svelteFile: string): Placement
export function reactModuleFor (svelteFile: string): Pick<Placement, 'kind' | 'file' | 'exportName'>

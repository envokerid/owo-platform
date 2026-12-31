// Copyright © 2020 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import { getResource } from '@hcengineering/platform'
import type { AnyComponent } from '@hcengineering/ui'
import { use, Suspense, type ComponentType, type ReactNode } from 'react'
import { ErrorBoundary } from './error-boundary'

export interface ComponentProps {
  /** The id of a component of any plugin, such as `tracker.component.CreateIssue`. */
  is: AnyComponent
  props?: Record<string, unknown>
  /** Shown while the plugin is loading. */
  fallback?: ReactNode
}

const loaded = new Map<AnyComponent, Promise<ComponentType<any>>>()

function load (id: AnyComponent): Promise<ComponentType<any>> {
  let component = loaded.get(id)
  if (component === undefined) {
    component = getResource(id) as unknown as Promise<ComponentType<any>>
    loaded.set(id, component)
    component.catch(() => loaded.delete(id))
  }
  return component
}

function Resolved ({ is, props }: Pick<ComponentProps, 'is' | 'props'>): ReactNode {
  const Resource = use(load(is))
  return <Resource {...props} />
}

/** Renders a component of another plugin by its id. The plugin is loaded when it is needed. */
export function Component ({ is, props, fallback = null }: ComponentProps): ReactNode {
  return (
    <ErrorBoundary key={is}>
      <Suspense fallback={fallback}>
        <Resolved is={is} props={props} />
      </Suspense>
    </ErrorBoundary>
  )
}

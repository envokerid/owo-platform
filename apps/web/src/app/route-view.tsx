// Copyright © 2020 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import { getMetadata } from '@hcengineering/platform'
import ui, { location, locationStorageKeyId, navigate, type AnyComponent, type Location } from '@hcengineering/ui'
import { useEffect, type ReactNode } from 'react'
import { Component } from '@/components/shared/component'
import { useStore } from '@/hooks/use-store'

/**
 * The component for the first part of the path. The table is `ui.metadata.Routes` in dev/prod/src/platform.ts.
 * The rest of the path belongs to that component.
 */
export function findRoute (path: string[]): AnyComponent | undefined {
  const routes = getMetadata(ui.metadata.Routes) ?? new Map<string, AnyComponent>()
  const [name] = path
  if (name === undefined) return
  return routes.get(name) ?? [...routes.values()].find((id) => id === name)
}

function defaultLocation (path: string[]): Location | undefined {
  const saved =
    (path[1] !== undefined ? localStorage.getItem(`${locationStorageKeyId}_${path[1]}`) : null) ??
    localStorage.getItem(locationStorageKeyId)
  if (saved !== null) {
    const last: Location = JSON.parse(saved)
    if (findRoute(last.path ?? []) !== undefined) return last
  }
  const application = getMetadata(ui.metadata.DefaultApplication)
  return application === undefined ? undefined : { path: [application] }
}

/** Shows the page of the current address and sends unknown addresses to the last or the default page. */
export function RouteView (): ReactNode {
  const { path } = useStore(location)
  const route = findRoute(path)

  useEffect(() => {
    if (route !== undefined) return
    const target = defaultLocation(path)
    if (target !== undefined) navigate(target, true)
  }, [route, path])

  return route === undefined ? null : <Component is={route} />
}

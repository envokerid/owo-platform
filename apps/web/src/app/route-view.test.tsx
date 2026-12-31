// SPDX-License-Identifier: EPL-2.0

import { addLocation, setMetadata, type Plugin } from '@hcengineering/platform'
import ui, { navigate, type AnyComponent } from '@hcengineering/ui'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeAll, expect, it } from 'vitest'
import { RouteView } from './route-view'

beforeAll(() => {
  const Page = (name: string) => (): ReactNode => <h1>{name}</h1>
  addLocation('demo' as Plugin, async () => ({
    default: async () => ({ component: { Workbench: Page('workbench'), Login: Page('login') } })
  }))
  setMetadata(ui.metadata.Routes, new Map([
    ['workbench', 'demo:component:Workbench' as AnyComponent],
    ['login', 'demo:component:Login' as AnyComponent]
  ]))
  setMetadata(ui.metadata.DefaultApplication, 'demo:component:Login' as AnyComponent)
})

it('shows the page of the first path part and follows the address', async () => {
  await act(async () => { render(<RouteView />) })
  expect(await screen.findByRole('heading', { name: 'login' })).toBeInTheDocument()
  await act(async () => { navigate({ path: ['workbench', 'my-space'] }) })
  expect(await screen.findByRole('heading', { name: 'workbench' })).toBeInTheDocument()
})

it('sends an unknown address to the last page', async () => {
  render(<RouteView />)
  act(() => { navigate({ path: ['nothing'] }) })
  await waitFor(() => { expect(window.location.pathname).not.toBe('/nothing') })
})

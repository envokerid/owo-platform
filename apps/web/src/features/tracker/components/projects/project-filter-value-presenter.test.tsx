// SPDX-License-Identifier: EPL-2.0

import { TxFactory, type Ref } from '@hcengineering/core'
import tracker, { type Project } from '@hcengineering/tracker'
import { getPlatformColorDef, getPlatformColorForTextDef, themeStore } from '@hcengineering/ui'
import { act, render, screen, waitFor } from '@testing-library/react'
import { get } from 'svelte/store'
import { beforeEach, expect, it } from 'vitest'
import { ProjectFilterValuePresenter, type ProjectFilterValuePresenterProps } from './project-filter-value-presenter'
import { demoPersonId, type DemoClient } from '@/gallery/demo-client'
import { demoMoreProjects, demoProject } from '@/gallery/demo-data'
import { connectDemo } from '@/test/demo'

const values = (...ids: Array<Ref<Project>>): ProjectFilterValuePresenterProps['value'] => ids.map((id) => [id, [id]])
const [mobile, billing, , party] = demoMoreProjects
let client: DemoClient

beforeEach(async () => {
  client = await connectDemo()
}, 30000)

it('names the projects of the filter', async () => {
  render(<button><ProjectFilterValuePresenter value={values(mobile)} /></button>)
  expect(await screen.findByRole('button', { name: 'Mobile' })).toBeInTheDocument()
})

it('uses the colour of the project, or one made from its name', async () => {
  const { container } = render(<ProjectFilterValuePresenter value={values(mobile, billing)} />)
  await screen.findByText('Billing')
  const { dark } = get(themeStore)
  expect([...container.querySelectorAll('svg')].map((icon) => icon.getAttribute('fill'))).toEqual([
    getPlatformColorDef(3, dark).icon,
    getPlatformColorForTextDef('Billing', dark).icon
  ])
})

it('shows five projects and the number of the others', async () => {
  render(<ProjectFilterValuePresenter value={values(demoProject, ...demoMoreProjects)} />)
  expect(await screen.findByText('+2')).toBeInTheDocument()
  expect(screen.getByText('Party')).toBeInTheDocument()
  expect(screen.queryByText('Support')).toBeNull()
})

it('shows no number for five projects', async () => {
  render(<ProjectFilterValuePresenter value={values(demoProject, ...demoMoreProjects.slice(0, 4))} />)
  await screen.findByText('Party')
  expect(screen.queryByText(/^\+/)).toBeNull()
})

it('uses the first document of each value', async () => {
  render(<ProjectFilterValuePresenter value={[[mobile, [billing, party]]]} />)
  expect(await screen.findByText('Billing')).toBeInTheDocument()
  expect(screen.queryByText('Party')).toBeNull()
})

it('follows a change of the project', async () => {
  render(<ProjectFilterValuePresenter value={values(mobile)} />)
  await screen.findByText('Mobile')
  const [project] = await client.findAll(tracker.class.Project, { _id: mobile })
  const tx = new TxFactory(demoPersonId).createTxUpdateDoc(project._class, project.space, project._id, { name: 'Phones' })
  await act(async () => { await client.tx(tx) })
  await waitFor(() => { expect(screen.getByText('Phones')).toBeInTheDocument() })
})

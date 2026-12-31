// SPDX-License-Identifier: EPL-2.0

import core, { ClassifierKind, TxFactory, type Class, type Doc, type Ref, type TxCreateDoc } from '@hcengineering/core'
import { getEmbeddedLabel } from '@hcengineering/platform'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { ModelView } from './model-view'
import { demoPersonId, type DemoClient } from '@/gallery/demo-client'
import { connectDemo } from '@/test/demo'

const factory = new TxFactory(demoPersonId)
let client: DemoClient

beforeEach(async () => {
  client = await connectDemo()
}, 30000)

async function removeChanges (): Promise<void> {
  const changes = await client.findAll<TxCreateDoc<Doc>>(core.class.TxCreateDoc, {})
  for (const { _id, _class, space } of changes) await client.tx(factory.createTxRemoveDoc(_class, space, _id))
}

it('lists the changes of the model with their number, class, object and class of the object', async () => {
  render(<ModelView />)
  const cell = await screen.findByRole('cell', { name: 'demo:class:Invoice' })
  const cells = within(cell.closest('tr') as HTMLElement).getAllByRole('cell')
  expect(cells.map((it) => it.textContent)).toEqual([
    '0', core.class.TxCreateDoc, 'demo:class:Invoice', core.class.Class, 'Content'
  ])
  expect(screen.getAllByRole('columnheader').map((it) => it.textContent)).toEqual(['ID', 'Class', 'ObjectID', 'Body', 'Content'])
})

it('shows the whole change when the pointer is on its content, and hides it with Escape', async () => {
  render(<ModelView />)
  await userEvent.hover((await screen.findAllByRole('button', { name: 'Content' }))[2])
  expect(await screen.findByText(/"label": "Change 3"/)).toHaveTextContent('"index": 2')
  await userEvent.keyboard('{Escape}')
  await waitFor(() => { expect(screen.queryByText(/"label": "Change 3"/)).toBeNull() })
})

it('shows the change also when Tab reaches its content', async () => {
  render(<ModelView />)
  const [first] = await screen.findAllByRole('button', { name: 'Content' })
  while (document.activeElement !== first) await userEvent.tab()
  expect(await screen.findByText(/"label": "Change 1"/)).toBeInTheDocument()
})

it('follows a new change', async () => {
  render(<ModelView />)
  await screen.findByRole('cell', { name: 'demo:class:Invoice' })
  const added = factory.createTxCreateDoc(
    core.class.Class,
    core.space.Model,
    { label: getEmbeddedLabel('Added'), kind: ClassifierKind.CLASS, extends: core.class.Doc },
    'demo:class:Added' as Ref<Class<Doc>>
  )
  await act(async () => { await client.tx(added) })
  expect(await screen.findByRole('cell', { name: 'demo:class:Added' })).toBeInTheDocument()
})

it('says when there are no changes', async () => {
  await removeChanges()
  render(<ModelView />)
  expect(await screen.findByText('No Results')).toBeInTheDocument()
})

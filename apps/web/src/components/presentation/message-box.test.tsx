// SPDX-License-Identifier: EPL-2.0

import { addStringsLoader, getEmbeddedLabel } from '@hcengineering/platform'
import ui from '@hcengineering/ui'
import view, { viewId } from '@hcengineering/view'
import { loadLang } from '@hcengineering/view-assets/lang'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { MessageBox } from './message-box'
import { PopupHost } from '@/app/popup-host'
import { showPopup } from '@/platform/popups'

addStringsLoader(viewId, loadLang)

const texts = { label: getEmbeddedLabel('Delete project'), message: getEmbeddedLabel('It has 5 issues.') }

it('shows the texts with their params', async () => {
  render(
    <MessageBox
      label={ui.string.DaysAfter}
      labelProps={{ days: 3 }}
      message={view.string.DeleteObjectConfirm}
      params={{ count: 5 }}
      okLabel={ui.string.Search}
    />
  )
  expect(await screen.findByRole('heading', { name: 'in 3 days' })).toBeInTheDocument()
  expect(await screen.findByText('Do you want to delete these 5 objects?')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Search' })).toBeInTheDocument()
})

it('prefers the untranslated title', async () => {
  render(<MessageBox {...texts} labelStr='anna@example.com' />)
  expect(screen.getByRole('heading', { name: 'anna@example.com' })).toBeInTheDocument()
})

it('returns true after the action succeeded, and blocks Ok until then', async () => {
  const onClose = vi.fn()
  let finish = (): void => {}
  const action = vi.fn(async () => { await new Promise<void>((resolve) => { finish = resolve }) })
  render(<MessageBox {...texts} action={action} onClose={onClose} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Ok' }))
  expect(screen.getByRole('button', { name: 'Ok' })).toBeDisabled()
  expect(onClose).not.toHaveBeenCalled()
  await act(async () => { finish() })
  expect(action).toHaveBeenCalledTimes(1)
  expect(onClose).toHaveBeenCalledWith(true)
})

it('stays open with an error when the action fails, and can be tried again', async () => {
  const onClose = vi.fn()
  const action = vi.fn(async () => {}).mockRejectedValueOnce(new Error('No connection'))
  render(<MessageBox {...texts} action={action} onClose={onClose} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Ok' }))
  expect(await screen.findByText(/No connection/)).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('No connection')
  expect(onClose).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Ok' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(onClose).toHaveBeenCalledWith(true)
})

it('returns false for Cancel', async () => {
  const onClose = vi.fn()
  render(<MessageBox {...texts} onClose={onClose} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledWith(false)
})

it('has no Cancel when there is nothing to choose', async () => {
  render(<MessageBox {...texts} canSubmit={false} />)
  expect(await screen.findByRole('button', { name: 'Ok' })).toBeInTheDocument()
  expect(screen.getAllByRole('button')).toHaveLength(1)
})

async function open (props: { dangerous?: boolean }): Promise<ReturnType<typeof vi.fn>> {
  const onClose = vi.fn()
  render(<PopupHost />)
  act(() => { showPopup(MessageBox, { ...texts, ...props }, 'center', onClose) })
  await screen.findByRole('dialog', { name: 'Delete project' })
  return onClose
}

it('starts at Ok: Enter confirms', async () => {
  const onClose = await open({})
  await vi.waitFor(() => { expect(screen.getByRole('button', { name: 'Ok' })).toHaveFocus() })
  await userEvent.keyboard('{Enter}')
  expect(onClose).toHaveBeenCalledWith(true)
})

it('starts at Cancel when it is dangerous: Enter does no harm', async () => {
  const onClose = await open({ dangerous: true })
  await vi.waitFor(() => { expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus() })
  await userEvent.keyboard('{Enter}')
  expect(onClose).toHaveBeenCalledWith(false)
})

it('is cancelled with Escape', async () => {
  const onClose = await open({})
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(onClose).not.toHaveBeenCalledWith(true)
})

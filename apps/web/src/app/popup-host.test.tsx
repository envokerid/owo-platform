// SPDX-License-Identifier: EPL-2.0

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { useCallback } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PopupHost } from './popup-host'
import { usePopupGuard } from '@/platform/popup-context'
import { closePopup, showPopup, type PopupProps } from '@/platform/popups'

interface ChoiceProps extends PopupProps<string> {
  name: string
  dirty?: boolean
}

function Choice ({ name, dirty = false, onClose }: ChoiceProps): ReactNode {
  usePopupGuard(useCallback(() => !dirty, [dirty]))
  return <button onClick={() => onClose?.('chosen')}>{name}</button>
}

beforeEach(() => {
  act(() => {
    closePopup()
    closePopup()
  })
})

describe('PopupHost', () => {
  it('shows a component in a dialog and returns its result', async () => {
    const onClose = vi.fn()
    render(<PopupHost />)
    act(() => { showPopup(Choice, { name: 'one' }, 'top', onClose) })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'one' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => { expect(onClose).toHaveBeenCalledWith('chosen') })
  })

  it('closes only the last popup on Escape, with undefined', async () => {
    const first = vi.fn()
    const second = vi.fn()
    render(<PopupHost />)
    act(() => { showPopup(Choice, { name: 'one' }, 'top', first) })
    act(() => { showPopup(Choice, { name: 'two' }, 'center', second) })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => { expect(second).toHaveBeenCalledWith(undefined) })
    expect(first).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'one', hidden: true })).toBeInTheDocument()
  })

  it('stays open while its guard says no', async () => {
    render(<PopupHost />)
    act(() => { showPopup(Choice, { name: 'one', dirty: true }, 'top') })
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'one' })).toBeInTheDocument()
  })

  it('gives the focus back to the element that opened it', async () => {
    render(
      <>
        <button onClick={(event) => { showPopup(Choice, { name: 'one' }, event.currentTarget) }}>open</button>
        <PopupHost />
      </>
    )
    await userEvent.click(screen.getByRole('button', { name: 'open' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => { expect(screen.getByRole('button', { name: 'open' })).toHaveFocus() })
  })

  it('updates the props of an open popup', () => {
    render(<PopupHost />)
    let popup: ReturnType<typeof showPopup> | undefined
    act(() => { popup = showPopup(Choice, { name: 'one' }, 'top') })
    act(() => { popup?.update({ name: 'changed' }) })
    expect(screen.getByRole('button', { name: 'changed' })).toBeInTheDocument()
  })
})

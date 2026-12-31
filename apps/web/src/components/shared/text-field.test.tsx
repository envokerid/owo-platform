// SPDX-License-Identifier: EPL-2.0

import ui from '@hcengineering/ui'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { TextField } from './text-field'

it('reports every change and the value on blur', async () => {
  const onValueChange = vi.fn()
  const onBlur = vi.fn()
  render(<TextField value='a' onValueChange={onValueChange} onBlur={onBlur} />)
  await userEvent.type(screen.getByRole('textbox'), 'b')
  expect(onValueChange).toHaveBeenLastCalledWith('ab')
  await userEvent.tab()
  expect(onBlur).toHaveBeenCalledWith('a')
})

it('is named by its placeholder, or by its label when it has one', async () => {
  const { rerender } = render(<TextField value='' placeholder={ui.string.Search} />)
  expect(await screen.findByRole('textbox', { name: 'Search' })).toBeInTheDocument()
  rerender(<TextField value='' label={ui.string.Cancel} />)
  expect(await screen.findByRole('textbox', { name: 'Cancel' })).toBeInTheDocument()
})

it('connects the error with the field', async () => {
  render(<TextField value='' label={ui.string.Cancel} error='Too short' />)
  const field = screen.getByRole('textbox')
  expect(field).toBeInvalid()
  expect(field).toHaveAccessibleDescription('Too short')
})

it('selects the text on focus when asked', async () => {
  render(<TextField value='abc' selectOnFocus />)
  await userEvent.tab()
  const field = screen.getByRole<HTMLInputElement>('textbox')
  expect([field.selectionStart, field.selectionEnd]).toEqual([0, 3])
})

// SPDX-License-Identifier: EPL-2.0

import { getEmbeddedLabel } from '@hcengineering/platform'
import ui from '@hcengineering/ui'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { SelectField, type SelectFieldItem } from './select-field'

const items: SelectFieldItem[] = [
  { id: 'a', text: 'Backlog' },
  { id: 'b', label: ui.string.Search },
  { id: 'c', label: ui.string.DaysAfter, params: { days: 3 } }
]

function Multiple ({ onChange }: { onChange: (value: string[]) => void }): ReactNode {
  const [value, setValue] = useState(['b'])
  return <SelectField multiple items={items} value={value} onValueChange={(next) => { setValue(next); onChange(next) }} />
}

it('shows the selected item and says what it is for', async () => {
  const { rerender } = render(<SelectField items={items} label={getEmbeddedLabel('Status')} value='a' />)
  expect(await screen.findByRole('button', { name: /^Status:\s*Backlog$/ })).toBeInTheDocument()
  rerender(<SelectField items={items} label={getEmbeddedLabel('Status')} value={undefined} />)
  expect(screen.getByRole('button', { name: 'Status' })).toBeInTheDocument()
  rerender(<SelectField items={items} value={undefined} />)
  expect(await screen.findByRole('button', { name: 'Not selected' })).toBeInTheDocument()
})

it('returns the chosen item, closes, and gives the focus back', async () => {
  const onValueChange = vi.fn()
  render(<SelectField items={items} value='a' onValueChange={onValueChange} />)
  await userEvent.click(screen.getByRole('button', { name: 'Backlog' }))
  expect(await screen.findByRole('option', { name: 'Backlog' })).toBeChecked()
  await userEvent.click(screen.getByRole('option', { name: 'Search' }))
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('b')
  await waitFor(() => { expect(screen.queryByRole('listbox')).toBeNull() })
  await waitFor(() => { expect(screen.getByRole('button')).toHaveFocus() })
})

it('is used with the keyboard', async () => {
  const onValueChange = vi.fn()
  render(<SelectField items={items} value={undefined} onValueChange={onValueChange} />)
  await userEvent.tab()
  await userEvent.keyboard('{Enter}')
  await screen.findByRole('listbox')
  await waitFor(() => { expect(screen.getByRole('button', { hidden: true, expanded: true })).not.toHaveFocus() })
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('c')
})

it('closes with Escape without a choice', async () => {
  const onValueChange = vi.fn()
  render(<SelectField items={items} value='a' onValueChange={onValueChange} />)
  await userEvent.click(screen.getByRole('button'))
  await screen.findByRole('listbox')
  await userEvent.keyboard('{Escape}')
  await waitFor(() => { expect(screen.queryByRole('listbox')).toBeNull() })
  expect(onValueChange).not.toHaveBeenCalled()
})

it('searches', async () => {
  render(<SelectField items={items} value='a' searchable />)
  await userEvent.click(screen.getByRole('button'))
  await screen.findByRole('option', { name: 'Search' })
  await userEvent.type(screen.getByRole('combobox'), 'back')
  expect(screen.getAllByRole('option')).toHaveLength(1)
})

it('clears the field when the selected item is chosen again and that is allowed', async () => {
  const onValueChange = vi.fn()
  const { rerender } = render(<SelectField items={items} value='a' onValueChange={onValueChange} />)
  await userEvent.click(screen.getByRole('button'))
  await userEvent.click(await screen.findByRole('option', { name: 'Backlog' }))
  expect(onValueChange).toHaveBeenLastCalledWith('a')
  rerender(<SelectField items={items} value='a' allowDeselect onValueChange={onValueChange} />)
  await waitFor(() => { expect(screen.queryByRole('listbox')).toBeNull() })
  await userEvent.click(screen.getByRole('button'))
  await userEvent.click(await screen.findByRole('option', { name: 'Backlog' }))
  expect(onValueChange).toHaveBeenLastCalledWith(undefined)
})

it('chooses several and stays open', async () => {
  const onChange = vi.fn()
  render(<Multiple onChange={onChange} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Search' }))
  await userEvent.click(await screen.findByRole('option', { name: 'Backlog' }))
  expect(onChange).toHaveBeenLastCalledWith(['b', 'a'])
  await userEvent.click(screen.getByRole('option', { name: 'Search' }))
  expect(onChange).toHaveBeenLastCalledWith(['a'])
  expect(screen.getByRole('option', { name: 'Backlog' })).toBeChecked()
  expect(screen.getByRole('option', { name: 'Search' })).not.toBeChecked()
})

it.each([{ disabled: true }, { loading: true }])('does not open: %o', async (props) => {
  render(<SelectField items={items} value='a' {...props} />)
  expect(screen.getByRole('button')).toBeDisabled()
  await userEvent.click(screen.getByRole('button'))
  expect(screen.queryByRole('listbox')).toBeNull()
})

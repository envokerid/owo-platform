// SPDX-License-Identifier: EPL-2.0

import ui from '@hcengineering/ui'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { SelectPopup, type SelectPopupItem } from './select-popup'

const items: SelectPopupItem[] = [
  { id: 'a', text: 'Backlog' },
  { id: 'b', label: ui.string.Search, isSelected: true },
  { id: null, text: 'Nothing' }
]
const grouped: SelectPopupItem[] = [
  { id: 1, text: 'Anna', category: { label: ui.string.Cancel } },
  { id: 2, text: 'Daniel', category: { label: ui.string.Ok } }
]

beforeEach(() => {
  localStorage.removeItem('selectPopup.collapsedCategories.test')
})

it('returns the id of the item that was clicked, also null', async () => {
  const onClose = vi.fn()
  render(<SelectPopup value={items} onClose={onClose} />)
  await userEvent.click(screen.getByRole('option', { name: 'Nothing' }))
  expect(onClose).toHaveBeenCalledWith(null)
})

it('starts at the first item and is used with arrows and Enter', async () => {
  const onClose = vi.fn()
  render(<SelectPopup value={items} searchable onClose={onClose} />)
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(onClose).toHaveBeenCalledWith('b')
})

it('searches in translated labels', async () => {
  render(<SelectPopup value={items} searchable />)
  await screen.findByRole('option', { name: 'Search' })
  await userEvent.keyboard('sear')
  expect(screen.getAllByRole('option')).toHaveLength(1)
  await userEvent.keyboard('xyz')
  expect(screen.getByText('No Results')).toBeInTheDocument()
})

it('is cancelled with Tab', async () => {
  const onClose = vi.fn()
  render(<SelectPopup value={items} searchable onClose={onClose} />)
  await userEvent.tab()
  expect(onClose).toHaveBeenCalledWith()
})

it('stays open when the caller handles the choice', async () => {
  const onSelect = vi.fn()
  const onClose = vi.fn()
  render(<SelectPopup value={items} onSelect={onSelect} onClose={onClose} />)
  await userEvent.click(screen.getByRole('option', { name: 'Backlog' }))
  expect(onSelect).toHaveBeenCalledWith('a')
  expect(onClose).not.toHaveBeenCalled()
})

it('closes a category, remembers it, and opens it for a search', async () => {
  const props = { value: grouped, collapsibleCategories: true, collapsedCategoriesKey: 'test', searchable: true }
  const { unmount } = render(<SelectPopup {...props} />)
  await userEvent.click(await screen.findByRole('option', { name: /Cancel/ }))
  expect(screen.queryByRole('option', { name: 'Anna' })).toBeNull()
  unmount()
  render(<SelectPopup {...props} />)
  expect(screen.queryByRole('option', { name: 'Anna' })).toBeNull()
  await userEvent.type(screen.getByRole('combobox'), 'ann')
  expect(screen.getByRole('option', { name: 'Anna' })).toBeInTheDocument()
})

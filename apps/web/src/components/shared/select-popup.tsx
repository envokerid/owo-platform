// Copyright © 2020, 2021 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import type { IntlString } from '@hcengineering/platform'
import ui, { type SelectPopupValueType } from '@hcengineering/ui'
import {
  buildSelectPopupRows,
  loadCollapsedCategories,
  saveCollapsedCategories,
  type SelectPopupRow
} from '@hcengineering/ui/src/selectPopupCategories'
import { cn } from '@/lib/cn'
import { useState, type ComponentType, type ReactNode } from 'react'
import { Icon } from './icon'
import { IntlLabel } from './intl-label'
import { IconCollapseArrow } from '@/components/icons/icon-collapse-arrow'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Spinner } from '@/components/ui/spinner'
import { useTranslate } from '@/hooks/use-translate'
import { useTranslations } from '@/hooks/use-translations'
import { PopupTitle } from '@/platform/popup-context'
import type { PopupProps } from '@/platform/popups'

export interface SelectPopupItem extends SelectPopupValueType {
  /** Params of `label`. The search does not find such an item. */
  params?: Record<string, unknown>
}

export interface SelectPopupProps extends PopupProps<SelectPopupItem['id']> {
  value: SelectPopupItem[]
  searchable?: boolean
  placeholder?: IntlString
  placeholderParam?: Record<string, unknown>
  width?: 'medium' | 'large' | 'full'
  /** Called instead of closing the popup. */
  onSelect?: (id: SelectPopupItem['id']) => void
  /** Shows a spinner at the chosen item and blocks the list. */
  loading?: boolean
  /** Makes the headings of the categories open and close. */
  collapsibleCategories?: boolean
  /** Remembers the closed categories under this name. */
  collapsedCategoriesKey?: string
}

const groupSeparator = 'mt-2 border-t pt-2'
const widths = { medium: 'max-w-68', large: 'max-w-160', full: 'w-full max-w-full' }

/** Chooses one item of a list, with search and categories. Usually opened with showPopup. */
export function SelectPopup ({
  value,
  searchable = false,
  placeholder = ui.string.SearchDots,
  placeholderParam,
  width = 'medium',
  onSelect,
  loading = false,
  collapsibleCategories = false,
  collapsedCategoriesKey,
  onClose
}: SelectPopupProps): ReactNode {
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<SelectPopupItem['id']>()
  const [collapsed, setCollapsed] = useState(() => loadCollapsedCategories(collapsedCategoriesKey))
  const placeholderText = useTranslate(placeholder, placeholderParam)
  const texts = useTranslations(value.flatMap(({ label, params }) => (label === undefined || params !== undefined ? [] : [label])))

  const textOf = ({ label, text }: SelectPopupItem): string => (label !== undefined ? texts.get(label) : undefined) ?? text ?? ''
  const filtered = value.filter((item) => textOf(item).toLowerCase().includes(search.toLowerCase()))
  const rows = buildSelectPopupRows(filtered, collapsibleCategories ? collapsed : new Set(), search !== '')
  const hasSelected = value.some((item) => item.isSelected === true)

  const toggleCategory = (label: string): void => {
    const next = new Set(collapsed)
    if (!next.delete(label)) next.add(label)
    setCollapsed(next)
    saveCollapsedCategories(collapsedCategoriesKey, next)
  }

  const select = (id: SelectPopupItem['id']): void => {
    setChosen(id)
    if (onSelect !== undefined) onSelect(id)
    else onClose?.(id)
  }

  const [firstItem] = rows.flatMap((row, index) => (row.kind === 'item' ? [rowValue(row, index)] : []))

  return (
    <Command
      shouldFilter={false}
      defaultValue={firstItem}
      tabIndex={searchable ? -1 : 0}
      className={cn('min-h-0 min-w-50 rounded-none! p-0', widths[width])}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        event.preventDefault()
        onClose?.()
      }}
    >
      <PopupTitle className='sr-only'>{placeholderText}</PopupTitle>
      {searchable && (
        <CommandInput autoFocus value={search} onValueChange={setSearch} placeholder={placeholderText} />
      )}
      <CommandList label={placeholderText} className='max-h-88 p-2'>
        <CommandEmpty>
          <IntlLabel label={ui.string.NoResults} />
        </CommandEmpty>
        {rows.map((row, index) => {
          if (row.kind === 'category') {
            const { label } = row.category
            if (!collapsibleCategories) {
              return (
                <div key={`category ${label}`} role='presentation' className={cn('px-2 pb-1', index > 0 && groupSeparator)}>
                  <div className='truncate text-[0.625rem] font-medium text-caption uppercase'><IntlLabel label={label} /></div>
                </div>
              )
            }
            return (
              <CommandItem
                key={`category ${label}`}
                value={rowValue(row, index)}
                aria-expanded={!row.collapsed}
                className={cn('text-muted-foreground [&>svg:last-child]:hidden', index > 0 && 'mt-2')}
                onSelect={() => { toggleCategory(label) }}
              >
                <CategoryChevron open={!row.collapsed} />
                <span className='grow truncate'><IntlLabel label={label} /></span>
                <span>{row.count}</span>
              </CommandItem>
            )
          }
          const item: SelectPopupItem = row.item
          return (
            <CommandItem
              key={`item ${String(item.id)}`}
              value={rowValue(row, index)}
              data-checked={item.isSelected === true}
              aria-checked={item.isSelected}
              disabled={loading}
              className={cn(!hasSelected && '[&>svg:last-child]:hidden')}
              onSelect={() => { select(item.id) }}
            >
              <ItemContent item={item} />
              {loading && item.id === chosen && <Spinner />}
            </CommandItem>
          )
        })}
      </CommandList>
    </Command>
  )
}

/** Command keeps the highlighted row by this value. */
function rowValue (row: SelectPopupRow, index: number): string {
  return row.kind === 'category' ? `category ${row.category.label}` : `item ${index} ${String(row.item.id)}`
}

function CategoryChevron ({ open }: { open: boolean }): ReactNode {
  return <IconCollapseArrow size='small' className={cn('transition-transform', open && 'rotate-90')} />
}

function ItemContent ({ item }: { item: SelectPopupItem }): ReactNode {
  if (item.component !== undefined) {
    const Content = item.component as unknown as ComponentType<Record<string, unknown>>
    return <div className='min-w-0 grow'><Content {...item.props} /></div>
  }
  return (
    <>
      {item.icon !== undefined && <Icon icon={item.icon} fill={item.iconColor} className='text-muted-foreground' {...item.iconProps} />}
      <span className='grow truncate'>
        {item.label !== undefined ? <IntlLabel label={item.label} params={item.params} /> : item.text}
      </span>
    </>
  )
}

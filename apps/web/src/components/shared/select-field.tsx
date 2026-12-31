// Copyright © 2020, 2021 Anticrm Platform Contributors.
// Copyright © 2022 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0

import type { IntlString } from '@hcengineering/platform'
import ui from '@hcengineering/ui'
import { cn } from '@/lib/cn'
import { Fragment, useState, type ComponentProps, type ReactNode } from 'react'
import { Icon, type IconComponentProps, type IconSource } from './icon'
import { IntlLabel } from './intl-label'
import { SelectPopup, type SelectPopupItem } from './select-popup'
import { IconDropdown } from '@/components/icons/icon-dropdown'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/hooks/use-translate'
import { PopupContext } from '@/platform/popup-context'

/** An item has a `label` to translate, or a `text` that is shown as it is. */
export interface SelectFieldItem<Id extends string | number = string>
  extends Pick<SelectPopupItem, 'label' | 'params' | 'text' | 'icon' | 'iconProps'> {
  id: Id
}

interface SelectFieldBaseProps<Id extends string | number>
  extends Omit<ComponentProps<typeof Button>, 'value' | 'defaultValue' | 'children' | 'render'> {
  items: Array<SelectFieldItem<Id>>
  /** What is chosen here: shown while nothing is selected, as the tooltip, and in the name for screen readers. */
  label?: IntlString
  /** Params of `label`, and of the items without own params. */
  params?: Record<string, unknown>
  icon?: IconSource
  iconProps?: Omit<IconComponentProps, 'icon'> & Record<string, unknown>
  /** Shows the arrow at the end. */
  chevron?: boolean
  searchable?: boolean
  /** Placeholder of the search. */
  placeholder?: IntlString
  /** Shows a spinner and blocks the field. */
  loading?: boolean
}

interface SingleProps<Id> {
  multiple?: false
  allowDeselect?: false
  value: Id | undefined
  onValueChange?: (value: Id) => void
}

interface DeselectProps<Id> {
  multiple?: false
  /** Choosing the selected item again clears the field. */
  allowDeselect: boolean
  value: Id | undefined
  onValueChange?: (value: Id | undefined) => void
}

interface MultipleProps<Id> {
  /** Choose several items; the list stays open. */
  multiple: true
  allowDeselect?: undefined
  value: Id[]
  onValueChange?: (value: Id[]) => void
}

export type SelectFieldProps<Id extends string | number = string> = SelectFieldBaseProps<Id> &
(SingleProps<Id> | DeselectProps<Id> | MultipleProps<Id>)

/**
 * A button that shows the chosen item and opens the list. It never chooses by itself: for a default, the parent
 * passes `value={value ?? items[0]?.id}`.
 */
export function SelectField<Id extends string | number = string> ({
  items,
  label,
  params,
  icon,
  iconProps,
  chevron = true,
  searchable = false,
  placeholder = ui.string.SearchDots,
  loading = false,
  disabled = false,
  variant = 'outline',
  size = 'sm',
  className,
  multiple,
  allowDeselect,
  value,
  onValueChange,
  ...props
}: SelectFieldProps<Id>): ReactNode {
  const [open, setOpen] = useState(false)
  const shownLabel = label ?? ui.string.NotSelected
  const labelText = useTranslate(shownLabel, params)

  const isSelected = (id: Id): boolean => (multiple === true ? value.includes(id) : value === id)
  const selected = items.filter(({ id }) => isSelected(id))

  const select = (id: Id): void => {
    if (multiple === true) {
      onValueChange?.(value.includes(id) ? value.filter((it) => it !== id) : [...value, id])
      return
    }
    setOpen(false)
    if (allowDeselect === true && value === id) onValueChange?.(undefined)
    else onValueChange?.(id)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip disabled={label === undefined}>
        <TooltipTrigger
          render={
            <PopoverTrigger
              disabled={disabled || loading}
              render={<Button {...props} variant={variant} size={size} className={cn('max-w-full min-w-0 shrink px-3', className)} />}
            />
          }
        >
          {loading ? <Spinner /> : icon !== undefined && <Icon icon={icon} {...iconProps} />}
          <span className={cn('truncate', chevron && 'grow pr-0.5 text-left')}>
            {selected.length > 0 && label !== undefined && <span className='sr-only'>{`${labelText}: `}</span>}
            {selected.length === 0 && labelText}
            {selected.map((item, index) => (
              <Fragment key={item.id}>
                {index > 0 && (
                  <>
                    <span className='sr-only'>, </span>
                    <span aria-hidden='true' className='mx-1 inline-block size-1 rounded-full bg-faint align-middle' />
                  </>
                )}
                {item.label !== undefined ? <IntlLabel label={item.label} params={item.params ?? params} /> : item.text}
              </Fragment>
            ))}
          </span>
          {chevron && <IconDropdown className={cn(variant !== 'default' && 'text-muted-foreground')} />}
        </TooltipTrigger>
        <TooltipContent>{labelText}</TooltipContent>
      </Tooltip>
      <PopoverContent align='start' aria-label={labelText} className='max-h-(--available-height) w-auto gap-0 overflow-hidden p-0'>
        <PopupContext value={undefined}>
          <SelectPopup
            value={items.map((item) => ({ ...item, params: item.params ?? params, isSelected: isSelected(item.id) }))}
            searchable={searchable}
            placeholder={searchable ? placeholder : shownLabel}
            onSelect={(id) => { select(id as Id) }}
            onClose={() => { setOpen(false) }}
          />
        </PopupContext>
      </PopoverContent>
    </Popover>
  )
}

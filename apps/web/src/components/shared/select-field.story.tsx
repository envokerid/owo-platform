// SPDX-License-Identifier: EPL-2.0

import { getEmbeddedLabel } from '@hcengineering/platform'
import tracker from '@hcengineering/tracker'
import ui from '@hcengineering/ui'
import { useState, type ReactNode } from 'react'
import { SelectField, type SelectFieldItem, type SelectFieldProps } from './select-field'
import { defineStory, report, type StoryCase } from '@/gallery/story'

const longText = 'Import of customer records stops without a message when the uploaded file has more than ten thousand rows'

const items: SelectFieldItem[] = [
  { id: 'a', text: 'Backlog' },
  { id: 'b', text: 'In progress' },
  { id: 'c', text: longText }
]
const intlItems: SelectFieldItem[] = [
  { id: 'today', label: ui.string.Today, icon: tracker.icon.Issue },
  { id: 'days', label: ui.string.DaysAfter, params: { days: 3 }, icon: tracker.icon.Project },
  { id: 'other', label: ui.string.English }
]
const label = getEmbeddedLabel('Status')
const intl = 'packages/ui/src/components/DropdownLabelsIntl.svelte'

type ReactProps = Partial<Omit<SelectFieldProps, 'value' | 'multiple' | 'allowDeselect'>>

interface Options {
  value?: string | string[]
  svelte?: Record<string, unknown>
  react?: ReactProps & { allowDeselect?: boolean }
  width?: number
}

function useValue<T> (first: T): [T, (value: T) => void] {
  const [value, setValue] = useState(first)
  return [value, (next) => {
    setValue(next)
    report('selected', next)
  }]
}

function Single ({ first, ...props }: ReactProps & { first?: string, items: SelectFieldItem[], allowDeselect?: boolean }): ReactNode {
  const [value, onValueChange] = useValue(first)
  return <SelectField allowDeselect={false} {...props} value={value} onValueChange={onValueChange} />
}

function Multiple ({ first, allowDeselect, ...props }: ReactProps & { first: string[], items: SelectFieldItem[], allowDeselect?: boolean }): ReactNode {
  const [value, onValueChange] = useValue(first)
  return <SelectField multiple {...props} value={value} onValueChange={onValueChange} />
}

function field (all: SelectFieldItem[], { value, react, width }: Options): Pick<StoryCase, 'render' | 'width'> {
  return {
    width,
    render: () => Array.isArray(value)
      ? <Multiple first={value} items={all} {...react} />
      : <Single first={value} items={all} {...react} />
  }
}

/** DropdownLabels: texts, search, no arrow. */
function text (options: Options, all = items): StoryCase {
  return {
    ...field(all, { ...options, react: { chevron: false, searchable: true, ...options.react } }),
    svelteProps: {
      items: all.map(({ id, text }) => ({ id, label: text })),
      selected: options.value,
      multiselect: Array.isArray(options.value),
      kind: 'regular',
      autoSelect: false,
      ...options.svelte
    }
  }
}

/** DropdownLabelsIntl: translated labels, arrow, no search. */
function translated (options: Options, all = intlItems): StoryCase {
  return {
    ...field(all, options),
    svelte: intl,
    svelteProps: {
      items: all,
      selected: options.value,
      multiselect: Array.isArray(options.value),
      shouldUpdateUndefined: false,
      ...options.svelte
    }
  }
}

export default defineStory({
  svelte: 'packages/ui/src/components/DropdownLabels.svelte',
  cases: {
    text: text({ value: 'b', svelte: { label }, react: { label } }),
    'nothing selected': text({}),
    'nothing selected with label': text({ svelte: { label }, react: { label } }),
    'first item as default': { ...text({ svelte: { autoSelect: true } }), ...field(items, { value: items[0].id, react: { chevron: false, searchable: true } }) },
    'no items': text({ svelte: { label }, react: { label } }, []),
    'deselect and arrow': text({
      value: 'a',
      svelte: { label, allowDeselect: true, showDropdownIcon: true, enableSearch: false },
      react: { label, allowDeselect: true, chevron: true, searchable: false }
    }),
    'multiple texts': text({ value: ['a', 'b'], svelte: { label }, react: { label } }),
    'long text': text({ value: 'c', width: 240, svelte: { width: '100%' }, react: { className: 'w-full' } }),
    'long text, natural width': text({ value: 'c', width: 240 }),
    'no border': text({ value: 'b', svelte: { kind: 'no-border' }, react: { variant: 'outline' } }),
    ghost: text({ value: 'b', svelte: { kind: 'ghost' }, react: { variant: 'ghost' } }),
    link: text({ value: 'b', svelte: { kind: 'link', size: 'large' }, react: { variant: 'ghost', size: 'lg' } }),
    'full width': text({
      value: 'b',
      width: 320,
      svelte: { width: '100%', size: 'large', justify: 'left' },
      react: { className: 'w-full justify-start', size: 'lg' }
    }),
    'full width centered': text({ value: 'b', width: 320, svelte: { width: '100%' }, react: { className: 'w-full' } }),
    disabled: text({ value: 'b', svelte: { disabled: true }, react: { disabled: true } }),
    loading: text({
      value: 'b',
      svelte: { loading: true, icon: tracker.icon.Issue, size: 'large' },
      react: { loading: true, icon: tracker.icon.Issue, size: 'lg' }
    }),
    'translated labels': translated({ value: 'days', svelte: { label }, react: { label } }),
    'translated, nothing selected': translated({ react: { label: ui.string.DropdownDefaultLabel } }),
    'translated, multiple': translated({ value: ['today', 'days'], svelte: { label }, react: { label } }),
    'translated, multiple empty': translated({ value: [], svelte: { label }, react: { label } }),
    'translated, icon and search': translated({
      value: 'today',
      width: 320,
      svelte: { label, icon: tracker.icon.Issue, withSearch: true, width: '100%', size: 'medium' },
      react: { label, icon: tracker.icon.Issue, searchable: true, placeholder: ui.string.Search, className: 'w-full', size: 'default' }
    }),
    'translated, primary': translated({ value: 'today', svelte: { kind: 'primary' }, react: { variant: 'default' } }),
    'translated, disabled': translated({ value: 'today', svelte: { disabled: true }, react: { disabled: true } })
  }
})

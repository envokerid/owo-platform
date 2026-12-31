// Copyright © 2020, 2021 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import type { IntlString } from '@hcengineering/platform'
import ui from '@hcengineering/ui'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/cn'
import { useId, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { IntlLabel } from './intl-label'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useTranslate } from '@/hooks/use-translate'

export type TextFieldKind = 'plain' | 'outline' | 'ghost' | 'filled'
export type TextFieldSize = 'sm' | 'default' | 'lg' | 'xl'

export interface TextFieldProps {
  value: string
  onValueChange?: (value: string) => void
  /** Shown above the field. A field without a label is named by its placeholder. */
  label?: IntlString
  placeholder?: IntlString
  placeholderParams?: Record<string, unknown>
  kind?: TextFieldKind
  size?: TextFieldSize
  /** Several lines; the field grows with its text. */
  multiline?: boolean
  type?: 'text' | 'password' | 'email' | 'url'
  error?: ReactNode
  required?: boolean
  disabled?: boolean
  autoFocus?: boolean
  /** Selects the text when the field gets the focus. */
  selectOnFocus?: boolean
  id?: string
  name?: string
  autoComplete?: string
  maxLength?: number
  onBlur?: (value: string) => void
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  ref?: Ref<HTMLInputElement & HTMLTextAreaElement>
  className?: string
}

const variants = cva('text-caption placeholder:text-faint', {
  variants: {
    kind: {
      plain: 'h-auto min-h-0 rounded-xs border-0 bg-transparent p-0 focus-visible:ring-0',
      outline: 'border-border hover:bg-hover',
      ghost: 'border-transparent hover:bg-hover',
      filled: 'h-auto rounded-sm border-0 bg-field px-2 py-1 font-medium'
    },
    size: { sm: 'text-xs', default: '', lg: 'text-base', xl: 'text-xl' },
    multiline: { true: 'min-h-0 resize-none', false: '' }
  },
  compoundVariants: [
    { kind: ['outline', 'ghost'], size: 'default', className: 'text-control px-2' },
    { kind: ['outline', 'ghost'], size: 'lg', className: 'h-9 px-2 font-medium' },
    { kind: ['outline', 'ghost'], multiline: true, className: 'h-auto py-1.5' }
  ]
})

/** A text input with a translated placeholder, and a label and an error when they are given. */
export function TextField ({
  value,
  onValueChange,
  label,
  placeholder = ui.string.EditBoxPlaceholder,
  placeholderParams,
  kind = 'plain',
  size = 'default',
  multiline = false,
  type = 'text',
  error,
  required,
  selectOnFocus = false,
  id,
  onBlur,
  ref,
  className,
  ...props
}: TextFieldProps): ReactNode {
  const placeholderText = useTranslate(placeholder, placeholderParams)
  const ownId = useId()
  const fieldId = id ?? ownId
  const invalid = error !== undefined

  const shared = {
    ...props,
    ref,
    id: fieldId,
    value,
    required,
    placeholder: placeholderText,
    'aria-label': label === undefined ? placeholderText : undefined,
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? `${fieldId}-error` : undefined,
    className: cn(variants({ kind, size, multiline }), className),
    onBlur: () => onBlur?.(value)
  }
  const select = (element: HTMLInputElement | HTMLTextAreaElement): void => {
    if (selectOnFocus) element.select()
  }
  const control = multiline
    ? (
      <Textarea
        {...shared}
        rows={1}
        onChange={(event) => onValueChange?.(event.target.value)}
        onFocus={(event) => { select(event.target) }}
      />
      )
    : (
      <Input
        {...shared}
        type={type}
        onChange={(event) => onValueChange?.(event.target.value)}
        onFocus={(event) => { select(event.target) }}
      />
      )

  if (label === undefined && !invalid) return control
  return (
    <Field data-invalid={invalid || undefined} data-disabled={props.disabled} className='gap-1'>
      {label !== undefined && (
        <FieldLabel htmlFor={fieldId} className='gap-0.5 text-xs text-caption'>
          <IntlLabel label={label} />
          {required === true && <span aria-hidden='true' className='text-destructive'>*</span>}
        </FieldLabel>
      )}
      {control}
      {invalid && <FieldError id={`${fieldId}-error`}>{error}</FieldError>}
    </Field>
  )
}

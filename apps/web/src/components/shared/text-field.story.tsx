// SPDX-License-Identifier: EPL-2.0

import ui from '@hcengineering/ui'
import { useState, type ReactNode } from 'react'
import { TextField, type TextFieldProps } from './text-field'
import { defineStory, report, type StoryCase } from '@/gallery/story'

const longText = 'Import of customer records stops without a message when the uploaded file has more than ten thousand rows'

function field (value: string, svelteProps: Record<string, unknown>, props: Partial<TextFieldProps>): StoryCase {
  return {
    width: 320,
    svelteProps: { value, ...svelteProps },
    render: function Field (): ReactNode {
      const [text, setText] = useState(value)
      const onValueChange = (next: string): void => {
        setText(next)
        report('value', next)
      }
      return <TextField value={text} onValueChange={onValueChange} onBlur={(it) => { report('blur', it) }} {...props} />
    }
  }
}

export default defineStory({
  svelte: 'packages/ui/src/components/EditBox.svelte',
  cases: {
    empty: field('', {}, {}),
    text: field('Login page', {}, {}),
    'long text': field(longText, {}, {}),
    'large style': field('Login page', { kind: 'large-style' }, { size: 'xl' }),
    default: field('Login page', { kind: 'default', focusable: true }, { kind: 'outline' }),
    'default empty': field('', { kind: 'default', focusable: true, placeholder: ui.string.Search }, { kind: 'outline', placeholder: ui.string.Search }),
    ghost: field('Login page', { kind: 'ghost' }, { kind: 'ghost' }),
    'default large': field('Login page', { kind: 'default-large' }, { kind: 'outline', size: 'lg' }),
    underline: field('Login page', { kind: 'underline' }, { kind: 'filled' }),
    label: field('Login page', { label: ui.string.Search, required: true }, { label: ui.string.Search, required: true }),
    disabled: field('Login page', { kind: 'default', disabled: true }, { kind: 'outline', disabled: true }),
    multiline: field(longText, { format: 'text-multiline' }, { multiline: true }),
    password: field('secret', { format: 'password' }, { type: 'password' })
  }
})

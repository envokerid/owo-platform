// SPDX-License-Identifier: EPL-2.0

import ui from '@hcengineering/ui'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from './button'
import { IntlLabel } from '@/components/shared/intl-label'
import { defineStory, report, type StoryCase } from '@/gallery/story'

const label = ui.string.Cancel

function buttonCase (svelteProps: Record<string, unknown>, reactProps: ComponentProps<typeof Button>): StoryCase {
  return {
    svelteProps: { label, ...svelteProps },
    render: (): ReactNode => (
      <Button {...reactProps} onClick={() => { report('click', undefined) }}>
        <IntlLabel label={label} />
      </Button>
    )
  }
}

export default defineStory({
  svelte: 'packages/ui/src/components/Button.svelte',
  cases: {
    regular: buttonCase({ kind: 'regular' }, {}),
    primary: buttonCase({ kind: 'primary' }, { variant: 'default' }),
    secondary: buttonCase({ kind: 'secondary' }, { variant: 'secondary' }),
    ghost: buttonCase({ kind: 'ghost' }, { variant: 'ghost' }),
    negative: buttonCase({ kind: 'negative' }, { variant: 'destructive' }),
    positive: buttonCase({ kind: 'positive' }, { variant: 'success' }),
    disabled: buttonCase({ disabled: true }, { disabled: true }),
    'x-small': buttonCase({ size: 'x-small' }, { size: 'xs' }),
    small: buttonCase({ size: 'small' }, { size: 'sm' }),
    large: buttonCase({ size: 'large' }, { size: 'lg' })
  }
})

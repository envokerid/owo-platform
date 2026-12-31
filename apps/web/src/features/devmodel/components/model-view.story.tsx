// SPDX-License-Identifier: EPL-2.0

import type { ReactNode } from 'react'
import { ModelView } from './model-view'
import { defineStory } from '@/gallery/story'

function InArea (): ReactNode {
  return (
    <div className='h-96'>
      <ModelView />
    </div>
  )
}

// The story file shows 'plugins/devmodel-resources/src/components/ModelView.svelte' in an area with a height.
export default defineStory({
  svelte: async () => await import('./model-view.story.svelte'),
  component: InArea,
  data: true,
  cases: {
    changes: {},
    narrow: { width: 320 }
  }
})

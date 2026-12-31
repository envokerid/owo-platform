// SPDX-License-Identifier: EPL-2.0

import { ContentPopup } from './content-popup'
import { defineStory } from '@/gallery/story'

const longText =
  'Import of customer records stops without a message when the uploaded file has more than ten thousand rows'

export default defineStory({
  svelte: 'plugins/devmodel-resources/src/components/ContentPopup.svelte',
  component: ContentPopup,
  cases: {
    object: { props: { content: { _id: 'demo:tx:0', attributes: { label: 'Invoice', count: 3 } } } },
    empty: { props: { content: {} } },
    'long text': { width: 320, props: { content: { title: longText } } },
    'many lines': { props: { content: Array.from({ length: 60 }, (_, i) => `Line ${i + 1}`) } }
  }
})

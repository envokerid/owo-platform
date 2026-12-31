// SPDX-License-Identifier: EPL-2.0

import tracker from '@hcengineering/tracker'
import ui from '@hcengineering/ui'
import { SelectPopup, type SelectPopupItem } from './select-popup'
import { defineStory } from '@/gallery/story'

const longText = 'Import of customer records stops without a message when the uploaded file has more than ten thousand rows'

const items: SelectPopupItem[] = [
  { id: 'a', text: 'Backlog', icon: tracker.icon.CategoryBacklog },
  { id: 'b', text: 'In progress', icon: tracker.icon.CategoryStarted, isSelected: true },
  { id: 'c', text: longText, icon: tracker.icon.CategoryCompleted }
]
const grouped: SelectPopupItem[] = [
  { id: 1, text: 'Anna Fischer', category: { label: ui.string.Cancel } },
  { id: 2, text: 'Daniel Okafor', category: { label: ui.string.Cancel } },
  { id: 3, label: ui.string.Search, category: { label: ui.string.Ok } }
]

export default defineStory({
  svelte: 'packages/ui/src/components/SelectPopup.svelte',
  component: SelectPopup,
  cases: {
    plain: { popup: 'anchor', props: { value: grouped.map(({ category, ...item }) => item) } },
    'icons and selected': { popup: 'anchor', props: { value: items } },
    searchable: { popup: 'anchor', props: { value: items, searchable: true, placeholder: ui.string.Search } },
    categories: { popup: 'anchor', props: { value: grouped } },
    'collapsible categories': { popup: 'anchor', props: { value: grouped, collapsibleCategories: true } },
    large: { popup: 'anchor', props: { value: items, width: 'large' } },
    loading: { popup: 'anchor', props: { value: items, loading: true } },
    empty: { popup: 'anchor', props: { value: [], searchable: true } },
    many: { popup: 'anchor', props: { value: Array.from({ length: 40 }, (_, i) => ({ id: i, text: `Item ${i + 1}` })) } }
  }
})

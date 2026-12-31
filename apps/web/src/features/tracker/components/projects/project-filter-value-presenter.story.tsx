// SPDX-License-Identifier: EPL-2.0

import type { Ref } from '@hcengineering/core'
import type { Project } from '@hcengineering/tracker'
import { ProjectFilterValuePresenter } from './project-filter-value-presenter'
import { demoMoreProjects, demoProject } from '@/gallery/demo-data'
import { defineStory } from '@/gallery/story'

const [mobile, billing, research, party, support] = demoMoreProjects
const values = (...ids: Array<Ref<Project>>): Record<string, unknown> => ({ value: ids.map((id) => [id, [id]]) })

export default defineStory({
  svelte: 'plugins/tracker-resources/src/components/projects/ProjectFilterValuePresenter.svelte',
  component: ProjectFilterValuePresenter,
  data: true,
  cases: {
    one: { props: values(demoProject) },
    'colours and icons': { props: values(mobile, billing, research, support) },
    emoji: { props: values(party, mobile) },
    five: { props: values(demoProject, mobile, billing, research, support) },
    'more than five': { props: values(demoProject, ...demoMoreProjects) },
    'more than five, narrow': { width: 100, props: values(demoProject, ...demoMoreProjects) },
    empty: { props: values() },
    'deleted project': { props: values('demo:project:Deleted' as Ref<Project>) }
  }
})

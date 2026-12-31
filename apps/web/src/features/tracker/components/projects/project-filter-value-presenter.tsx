// Copyright © 2023 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0

import type { Ref } from '@hcengineering/core'
import tracker, { type Project } from '@hcengineering/tracker'
import { getPlatformColorDef, getPlatformColorForTextDef, themeStore } from '@hcengineering/ui'
import view from '@hcengineering/view'
import { Fragment, type ReactNode } from 'react'
import { Icon } from '@/components/shared/icon'
import { useQuery } from '@/hooks/use-query'
import { useStore } from '@/hooks/use-store'
import { notConverted } from '@/platform/not-converted'

export interface ProjectFilterValuePresenterProps {
  /** The values of the filter: each entry has the documents that belong to it, the first one is shown. */
  value: Array<[Ref<Project>, Array<Ref<Project>>]>
}

const MAX_VISIBLE_PROJECTS = 5
const IconWithEmoji = notConverted('packages/presentation/src/components/IconWithEmoji.svelte')

/** The icons of the projects that a filter is set to. */
export function ProjectFilterValuePresenter ({ value }: ProjectFilterValuePresenterProps): ReactNode {
  const { dark } = useStore(themeStore)
  const { data: projects } = useQuery(tracker.class.Project, { _id: { $in: value.map(([, values]) => values[0]) } })

  const colorOf = ({ color, name }: Project): string | undefined =>
    color !== undefined && typeof color !== 'string'
      ? getPlatformColorDef(color, dark).icon
      : getPlatformColorForTextDef(name ?? '', dark).icon

  return (
    <div className='flex min-w-0 items-center gap-1.5'>
      {projects.slice(0, MAX_VISIBLE_PROJECTS).map((project) => (
        <Fragment key={project._id}>
          {project.icon === view.ids.IconWithEmoji
            ? <IconWithEmoji icon={project.color} size='small' />
            : <Icon icon={project.icon ?? tracker.icon.Home} fill={colorOf(project)} />}
          <span className='sr-only'>{project.name}</span>
        </Fragment>
      ))}
      {projects.length > MAX_VISIBLE_PROJECTS && <div>{`+${projects.length - MAX_VISIBLE_PROJECTS}`}</div>}
    </div>
  )
}

// SPDX-License-Identifier: EPL-2.0

import contact, { AvatarType, type Employee, type Person } from '@hcengineering/contact'
import core, {
  TxFactory,
  type AttachedDoc,
  type Class,
  type Data,
  type Doc,
  type PersonId,
  type Ref,
  type Space,
  type Status,
  type Tx,
  type TxCreateDoc
} from '@hcengineering/core'
import tracker, { IssuePriority, TimeReportDayType, type Issue, type Project } from '@hcengineering/tracker'
import view from '@hcengineering/view'

/** Fixed, so that screenshots of two runs are equal. */
export const demoTime = Date.UTC(2026, 0, 15, 9, 30)

export const demoProject = 'demo:project:Website' as Ref<Project>

/** Projects without issues: a colour, no colour, an icon, an emoji. */
export const demoMoreProjects = ['Mobile', 'Billing', 'Research', 'Party', 'Support', 'Archive'].map(
  (name) => `demo:project:${name}` as Ref<Project>
)
const moreProjectLooks: Array<Pick<Project, 'icon' | 'color'>> = [
  { color: 3 },
  {},
  { icon: tracker.icon.Milestone, color: 7 },
  { icon: view.ids.IconWithEmoji, color: 0x1f389 },
  { icon: tracker.icon.Component, color: 11 },
  { color: 5 }
]

const longTitle =
  'Import of customer records stops without a message when the uploaded file has more than ten thousand rows and an empty first column'

const people = ['Fischer,Anna', 'Okafor,Daniel', 'Maximiliane-Alexandra von und zu Hohenstein-Wittgenstein,Prof. Dr.', 'Ito,Yuki']

const issues: Array<[title: string, status: Ref<Status>, priority: IssuePriority]> = [
  ['Login page shows the wrong logo', tracker.status.InProgress, IssuePriority.High],
  [longTitle, tracker.status.Todo, IssuePriority.Urgent],
  ['Add a dark theme to the invoice', tracker.status.Backlog, IssuePriority.Low],
  ['設定画面の文字が切れる', tracker.status.Todo, IssuePriority.Medium],
  ['Update the dependencies', tracker.status.Done, IssuePriority.NoPriority]
]

/** The documents that stories may use. Add a class here when a component needs it; keep the existing entries. */
export function demoTransactions (user: PersonId): Tx[] {
  const factory = new TxFactory(user, true)
  const create = <T extends Doc>(_class: Ref<Class<T>>, space: Ref<Space>, data: Record<string, unknown>, id: string): Tx =>
    factory.createTxCreateDoc(_class, space, data as Data<T>, id as Ref<T>, demoTime, user)

  const persons = people.flatMap((name, i): Tx[] => {
    const id = `demo:person:${i}`
    const person = { name, city: i === 1 ? 'Lagos' : '', avatarType: AvatarType.COLOR }
    return [
      create<Person>(contact.class.Person, contact.space.Contacts, person, id),
      factory.createTxMixin(
        id as Ref<Person>,
        contact.class.Person,
        contact.space.Contacts,
        contact.mixin.Employee,
        { active: i !== 3 } as Partial<Employee>,
        demoTime,
        user
      )
    ]
  })

  const project = create<Project>(
    tracker.class.Project,
    core.space.Space,
    {
      name: 'Website',
      description: 'Everything customers see',
      identifier: 'WEB',
      private: false,
      archived: false,
      members: [],
      owners: [],
      sequence: issues.length,
      defaultTimeReportDay: TimeReportDayType.CurrentWorkDay,
      type: tracker.ids.ClassingProjectType
    },
    demoProject
  )

  const moreProjects = demoMoreProjects.map((id, i) =>
    create<Project>(
      tracker.class.Project,
      core.space.Space,
      {
        name: id.slice(id.lastIndexOf(':') + 1),
        description: '',
        identifier: `P${i}`,
        private: false,
        archived: false,
        members: [],
        owners: [],
        sequence: 0,
        defaultTimeReportDay: TimeReportDayType.CurrentWorkDay,
        type: tracker.ids.ClassingProjectType,
        ...moreProjectLooks[i]
      },
      id
    )
  )

  // The client of the gallery finds only what is stored as a document, so changes of the model are listed here.
  const modelChanges = ['demo:class:Invoice', `demo:class:${'VeryLongNameOfAnAttribute'.repeat(4)}`, 'demo:class:Customer'].map(
    (objectId, i) =>
      create<TxCreateDoc<Doc>>(
        core.class.TxCreateDoc,
        core.space.Tx,
        {
          objectId,
          objectClass: core.class.Class,
          objectSpace: core.space.Model,
          attributes: { label: `Change ${i + 1}`, extends: core.class.Doc }
        },
        `demo:tx:${i}`
      )
  )

  const createdIssues = issues.map(([title, status, priority], i) =>
    create<Issue & AttachedDoc>(
      tracker.class.Issue,
      demoProject,
      {
        title,
        status,
        priority,
        number: i + 1,
        identifier: `WEB-${i + 1}`,
        rank: `0|i0000${i}:`,
        kind: tracker.taskTypes.Issue,
        assignee: i < 3 ? `demo:person:${i}` : null,
        attachedTo: tracker.ids.NoParent,
        attachedToClass: tracker.class.Issue,
        collection: 'subIssues',
        description: null,
        component: null,
        milestone: null,
        dueDate: i === 0 ? demoTime + 3 * 24 * 60 * 60 * 1000 : null,
        startDate: null,
        subIssues: 0,
        parents: [],
        childInfo: [],
        estimation: 8,
        remainingTime: 6,
        reportedTime: 2,
        reports: 0
      },
      `demo:issue:${i}`
    )
  )

  return [...persons, project, ...createdIssues, ...moreProjects, ...modelChanges]
}

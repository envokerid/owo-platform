// Copyright © 2025 Hardcore Engineering Inc.
//
// Licensed under the Eclipse Public License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License. You may
// obtain a copy of the License at https://www.eclipse.org/legal/epl-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
//
// See the License for the specific language governing permissions and
// limitations under the License.

import {
  type Data,
  fillDefaults,
  generateId,
  getCurrentAccount,
  type MarkupBlobRef,
  type Ref,
  type Timestamp
} from '@hcengineering/core'
import { type Applet, type Poll, type PollAnswer } from '@hcengineering/communication'
import { getClient, getCommunicationClient } from '@hcengineering/presentation'
import { type Card } from '@hcengineering/card'
import { type AppletAttachment, type AppletParams, type MessageID } from '@hcengineering/communication-types'

import communication from './plugin'

// Poll configuration
export interface PollConfig {
  id: Ref<Poll>
  question: string
  options: PollOption[]
  mode: PollMode

  anonymous?: boolean
  quiz?: boolean
  quizAnswer?: string

  startAt?: Timestamp
  endAt?: Timestamp
}

export type PollMode = 'single' | 'multiple'

export interface PollOption {
  id: string
  label: string
}

export function getEmptyPollConfig (): PollConfig {
  return {
    id: generateId<Poll>(),
    question: '',
    options: [
      {
        id: generateId(),
        label: ''
      }
    ],
    mode: 'single',
    anonymous: false,
    quiz: false
  }
}

export async function createPoll (parent: Card, message: MessageID, params: PollConfig): Promise<void> {
  const client = getClient()
  const communicationClient = getCommunicationClient()
  const hierarchy = client.getHierarchy()

  const data: Data<Poll> = {
    title: params.question,
    rank: '',
    content: '' as MarkupBlobRef,
    parentInfo: [],
    blobs: {},
    totalVotes: 0,
    messageId: message,
    userVotes: []
  }
  const filledData = fillDefaults(hierarchy, data, communication.type.Poll)

  await client.createDoc(communication.type.Poll, parent.space, filledData, params.id)
  await communicationClient.attachThread(parent._id, message, params.id, communication.type.Poll)
}

/**
 * Posts the poll as a message in its own card. The question and the options are kept only in a message,
 * so a Poll card that was not created from one has nothing to vote on.
 */
export async function addPollToCard (card: Ref<Poll>, applet: Applet, params: PollConfig): Promise<void> {
  const client = getClient()
  const communicationClient = getCommunicationClient()

  const poll = await client.findOne<Poll>(communication.type.Poll, { _id: card })
  if (poll === undefined || poll.messageId != null) return

  const { messageId } = await communicationClient.createMessage(poll._id, poll._class, '')
  let linked = false
  try {
    const op = client
      .apply(`add-poll-${poll._id}`)
      .notMatch<Poll>(communication.type.Poll, { _id: poll._id, messageId: { $exists: true } })
    await op.update(poll, { messageId })
    linked = (await op.commit()).result

    if (linked) {
      await communicationClient.attachmentPatch<AppletParams>(poll._id, messageId, {
        add: [{ mimeType: applet.type, params: { ...params, id: poll._id } }]
      })
    } else {
      await communicationClient.removeMessage(poll._id, messageId)
    }
  } catch (err) {
    await communicationClient.removeMessage(poll._id, messageId)
    if (linked) {
      await client.update(poll, { $unset: { messageId: true } })
    }
    throw err
  }
}

export function getPollTitle (attachment: AppletAttachment): string {
  const params = attachment.params as PollConfig
  return params.question
}

export function isVotedByMe (result: Poll | undefined, anonymous: boolean = false, answers: PollAnswer[] = []): boolean {
  if (result == null) return false
  if (anonymous) {
    return answers.some((it: PollAnswer) => it.options.length > 0) ?? false
  }
  const me = getCurrentAccount()

  return result.userVotes?.some((it) => it.account === me.uuid && it.options.length > 0) ?? false
}

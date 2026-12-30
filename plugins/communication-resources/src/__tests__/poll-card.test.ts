/** @jest-environment jsdom */
// SPDX-License-Identifier: EPL-2.0

import type { Applet, Poll, UserVote } from '@hcengineering/communication'
import type { Ref } from '@hcengineering/core'

import UserVotesPresenter from '../components/poll/UserVotesPresenter.svelte'
import { addPollToCard, type PollConfig } from '../poll'

const mockFindOne = jest.fn()
const mockUpdate = jest.fn()
const mockCreateMessage = jest.fn()
const mockAttachmentPatch = jest.fn()

jest.mock('@hcengineering/contact-resources', () => ({
  CombineAvatars: jest.requireActual('./AvatarsTestHost.svelte').default,
  employeeByAccountStore: jest.requireActual('svelte/store').readable(new Map([['anna', { _id: 'employee-anna' }]]))
}))
jest.mock('@hcengineering/contact', () => ({ __esModule: true, default: { class: { Person: 'person' } } }))
jest.mock('@hcengineering/presentation', () => ({
  getClient: () => ({ findOne: mockFindOne, update: mockUpdate }),
  getCommunicationClient: () => ({ createMessage: mockCreateMessage, attachmentPatch: mockAttachmentPatch })
}))
jest.mock('../plugin', () => ({ __esModule: true, default: { type: { Poll: 'poll-type' } } }))

function renderVotes (value: UserVote[] | undefined): string {
  const target = document.createElement('div')
  const component = new UserVotesPresenter({ target, props: { value } })
  const text = target.textContent ?? ''
  component.$destroy()
  return text.trim()
}

describe('votes of a poll card', () => {
  it('shows nobody when the card was created without votes', () => {
    expect(renderVotes(undefined)).toBe('')
  })

  it('shows who voted and skips unknown accounts', () => {
    const votes = [
      { account: 'anna', options: [] },
      { account: 'unknown', options: [] }
    ] as unknown as UserVote[]
    expect(renderVotes(votes)).toBe('employee-anna')
  })
})

describe('adding a poll to a card created in Cards', () => {
  const cardId = 'card' as Ref<Poll>
  const applet = { type: 'application/vnd.huly.applet.poll' } as unknown as Applet
  const params: PollConfig = {
    id: 'generated' as Ref<Poll>,
    question: 'Lunch?',
    options: [{ id: 'pizza', label: 'Pizza' }],
    mode: 'single'
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateMessage.mockResolvedValue({ messageId: 'message' })
  })

  it('posts the poll in the card and links its votes to the card', async () => {
    const poll = { _id: cardId, _class: 'poll-type' }
    mockFindOne.mockResolvedValue(poll)

    await addPollToCard(cardId, applet, params)

    expect(mockCreateMessage).toHaveBeenCalledWith(cardId, 'poll-type', '')
    expect(mockAttachmentPatch).toHaveBeenCalledWith(cardId, 'message', {
      add: [{ mimeType: applet.type, params: { ...params, id: cardId } }]
    })
    expect(mockUpdate).toHaveBeenCalledWith(poll, { messageId: 'message' })
  })

  it('does not add a second poll', async () => {
    mockFindOne.mockResolvedValue({ _id: cardId, _class: 'poll-type', messageId: 'message' })

    await addPollToCard(cardId, applet, params)

    expect(mockCreateMessage).not.toHaveBeenCalled()
    expect(mockUpdate).not.toHaveBeenCalled()
  })
})

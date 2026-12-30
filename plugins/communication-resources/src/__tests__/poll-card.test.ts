/** @jest-environment jsdom */
// SPDX-License-Identifier: EPL-2.0

import type { Applet, Poll, UserVote } from '@hcengineering/communication'
import type { Ref } from '@hcengineering/core'

import UserVotesPresenter from '../components/poll/UserVotesPresenter.svelte'
import { addPollToCard, type PollConfig } from '../poll'

const mockFindOne = jest.fn()
const mockCreateMessage = jest.fn()
const mockAttachmentPatch = jest.fn()
const mockRemoveMessage = jest.fn()
const mockApply = jest.fn()
const mockNotMatch = jest.fn()
const mockLink = jest.fn()
const mockCommit = jest.fn()

jest.mock('@hcengineering/contact-resources', () => ({
  CombineAvatars: jest.requireActual('./AvatarsTestHost.svelte').default,
  employeeByAccountStore: jest.requireActual('svelte/store').readable(new Map([['anna', { _id: 'employee-anna' }]]))
}))
jest.mock('@hcengineering/contact', () => ({ __esModule: true, default: { class: { Person: 'person' } } }))
jest.mock('@hcengineering/presentation', () => ({
  getClientWithTxErrors: () => ({ findOne: mockFindOne, apply: mockApply }),
  getCommunicationClient: () => ({
    createMessage: mockCreateMessage,
    attachmentPatch: mockAttachmentPatch,
    removeMessage: mockRemoveMessage
  })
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

  const poll = { _id: cardId, _class: 'poll-type' }

  beforeEach(() => {
    jest.resetAllMocks()
    mockFindOne.mockResolvedValue(poll)
    mockCreateMessage.mockResolvedValue({ messageId: 'message' })
    mockCommit.mockResolvedValue({ result: true })
    const op = { notMatch: mockNotMatch, update: mockLink, commit: mockCommit }
    mockApply.mockReturnValue(op)
    mockNotMatch.mockReturnValue(op)
  })

  it('posts the poll in the card and links its votes to the card', async () => {
    await addPollToCard(cardId, applet, params)

    expect(mockCreateMessage).toHaveBeenCalledWith(cardId, 'poll-type', '')
    expect(mockLink).toHaveBeenCalledWith(poll, { messageId: 'message' })
    expect(mockAttachmentPatch).toHaveBeenCalledWith(cardId, 'message', {
      add: [{ mimeType: applet.type, params: { ...params, id: cardId } }]
    })
    expect(mockRemoveMessage).not.toHaveBeenCalled()
  })

  it('does not add a second poll', async () => {
    mockFindOne.mockResolvedValue({ ...poll, messageId: 'message' })

    await addPollToCard(cardId, applet, params)

    expect(mockCreateMessage).not.toHaveBeenCalled()
  })

  it('removes its message when somebody else added a poll at the same time', async () => {
    mockCommit.mockResolvedValue({ result: false })

    await addPollToCard(cardId, applet, params)

    expect(mockNotMatch).toHaveBeenCalledWith('poll-type', { _id: cardId, messageId: { $exists: true } })
    expect(mockRemoveMessage).toHaveBeenCalledWith(cardId, 'message')
  })

  it('leaves the card without a poll when the options cannot be saved', async () => {
    mockAttachmentPatch.mockRejectedValue(new Error('offline'))

    await expect(addPollToCard(cardId, applet, params)).rejects.toThrow('offline')

    expect(mockRemoveMessage).toHaveBeenCalledWith(cardId, 'message')
    expect(mockLink).not.toHaveBeenCalled()
  })

  it('keeps the poll when it is unknown whether the card was linked', async () => {
    mockCommit.mockRejectedValue(new Error('offline'))

    await expect(addPollToCard(cardId, applet, params)).rejects.toThrow('offline')

    expect(mockRemoveMessage).not.toHaveBeenCalled()
  })
})

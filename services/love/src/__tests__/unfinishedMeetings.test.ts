import type { MeasureContext, Ref } from '@hcengineering/core'
import { MeetingStatus, type MeetingMinutes } from '@hcengineering/love'
import { WorkspaceClient } from '../workspaceClient'

jest.mock('../client', () => ({ getClient: jest.fn() }))

describe('checkUnfinishedMeetings', () => {
  const now = 1_000_000
  const changedBefore = now - 60_000

  async function check (
    meetings: Array<{ _id: string, status: MeetingStatus, modifiedOn: number }>
  ): Promise<{ checkAgain: boolean, finished: string[] }> {
    const client: WorkspaceClient = Object.create(WorkspaceClient.prototype)
    Object.assign(client, {
      ctx: { error: jest.fn() } as unknown as MeasureContext,
      client: {
        findAll: async (_class: string, query: { _id: { $nin: string[] }, status: { $in: MeetingStatus[] } }) =>
          meetings.filter((m) => !query._id.$nin.includes(m._id) && query.status.$in.includes(m.status))
      }
    })
    const finish = jest.spyOn(client, 'finishMeeting').mockResolvedValue()
    const checkAgain = await client.checkUnfinishedMeetings(['with-room' as Ref<MeetingMinutes>], changedBefore)
    return { checkAgain, finished: finish.mock.calls.map(([id]) => id) }
  }

  it('finishes started meetings without a room', async () => {
    expect(
      await check([
        { _id: 'with-room', status: MeetingStatus.Active, modifiedOn: 0 },
        { _id: 'active', status: MeetingStatus.Active, modifiedOn: 0 },
        { _id: 'pending', status: MeetingStatus.Pending, modifiedOn: 0 }
      ])
    ).toEqual({ checkAgain: false, finished: ['active', 'pending'] })
  })

  it('leaves scheduled meetings alone', async () => {
    expect(await check([{ _id: 'scheduled', status: MeetingStatus.Scheduled, modifiedOn: 0 }])).toEqual({
      checkAgain: false,
      finished: []
    })
  })

  it('leaves a meeting that is just starting for a later check', async () => {
    expect(await check([{ _id: 'starting', status: MeetingStatus.Pending, modifiedOn: now }])).toEqual({
      checkAgain: true,
      finished: []
    })
  })
})

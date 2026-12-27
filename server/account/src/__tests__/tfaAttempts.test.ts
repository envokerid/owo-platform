import { type AccountUuid, type MeasureContext } from '@hcengineering/core'
import platform, { type PlatformError, setMetadata } from '@hcengineering/platform'
import serverToken, { generateToken } from '@hcengineering/server-token'
import { authenticator } from 'otplib'

import { disable2fa, verify2fa } from '../operations'
import { type Account, type AccountDB } from '../types'

const account = '11111111-1111-4111-8111-111111111111' as AccountUuid
const ctx = { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as unknown as MeasureContext
const lockMs = 15 * 60 * 1000

function makeDb (secret: string): { db: AccountDB, row: Account } {
  const row: Account = { uuid: account, tfaSecret: secret, tfaAttempts: 0, tfaLockedUntil: 0 }
  const db = {
    account: {
      findOne: async () => ({ ...row }),
      update: async (query: Partial<Account>, { $inc, ...set }: any) => {
        if (Object.entries(query).some(([key, value]) => (row as any)[key] !== value)) return
        Object.assign(row, set)
        row.tfaAttempts = (row.tfaAttempts ?? 0) + ($inc?.tfaAttempts ?? 0)
      }
    },
    person: { findOne: async () => ({ uuid: account, firstName: 'Test', lastName: 'User' }) },
    socialId: { findOne: async () => ({ _id: '1' }) }
  } as unknown as AccountDB
  return { db, row }
}

describe('two-factor code attempts', () => {
  const secret = authenticator.generateSecret()
  let now: number
  let db: AccountDB
  let row: Account
  let token: string

  beforeEach(() => {
    now = Date.now()
    jest.spyOn(Date, 'now').mockImplementation(() => now)
    setMetadata(serverToken.metadata.Secret, 'test-secret')
    token = generateToken(account)
    ;({ db, row } = makeDb(secret))
  })

  afterEach(() => {
    jest.restoreAllMocks()
    setMetadata(serverToken.metadata.Secret, undefined)
  })

  const rightCode = (): string => authenticator.generate(secret)
  const wrongCode = (): string => ((Number(rightCode()) + 500000) % 1000000).toString().padStart(6, '0')
  const result = async (promise: Promise<unknown>): Promise<string> =>
    await promise.then(
      () => 'accepted',
      (err: PlatformError<any>) => err.status.code
    )
  const verify = async (code: string): Promise<string> => await result(verify2fa(ctx, db, null, token, { code }))
  const disable = async (code: string): Promise<string> => await result(disable2fa(ctx, db, null, token, { code }))

  it('refuses even the right code after five wrong ones, until the lock ends', async () => {
    for (let i = 0; i < 5; i++) expect(await verify(wrongCode())).toBe(platform.status.InvalidOtp)
    expect(await verify(rightCode())).toBe(platform.status.OtpLocked)
    expect(await disable(rightCode())).toBe(platform.status.OtpLocked)

    now += lockMs - 1000
    expect(await verify(rightCode())).toBe(platform.status.OtpLocked)
    now += 1000
    expect(await verify(rightCode())).toBe('accepted')
    expect(row).toMatchObject({ tfaAttempts: 0, tfaLockedUntil: 0 })
  })

  it('counts wrong codes for turning two-factor off as well', async () => {
    for (let i = 0; i < 5; i++) expect(await disable(wrongCode())).toBe(platform.status.InvalidOtp)
    expect(await verify(rightCode())).toBe(platform.status.OtpLocked)
    expect(row.tfaSecret).toBe(secret)
  })

  it('starts counting again after an accepted code', async () => {
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 4; i++) expect(await verify(wrongCode())).toBe(platform.status.InvalidOtp)
      expect(await verify(rightCode())).toBe('accepted')
    }
  })

  it('checks at most five of many codes sent at once', async () => {
    const results = await Promise.all(Array.from({ length: 50 }, async () => await verify(wrongCode())))
    expect(results.filter((it) => it === platform.status.InvalidOtp).length).toBeLessThanOrEqual(5)
    expect(results.filter((it) => it === platform.status.OtpLocked).length).toBeGreaterThanOrEqual(45)
  })
})

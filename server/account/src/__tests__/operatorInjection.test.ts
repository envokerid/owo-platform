//
// Copyright © 2026 Wiseless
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
//

// Request params used to reach the account collections unchecked, where `$`-prefixed keys are query
// operators and undefined conditions are dropped. The in-memory collections below behave the same way,
// so these tests check what a caller could actually achieve.

import {
  AccountRole,
  generateUuid,
  SocialIdType,
  type AccountUuid,
  type MeasureContext,
  type PersonId,
  type WorkspaceUuid
} from '@hcengineering/core'
import platform, { setMetadata } from '@hcengineering/platform'
import serverToken, { decodeToken, generateToken } from '@hcengineering/server-token'

import { getMethods, validateOtp } from '../operations'
import { accountPlugin } from '../plugin'
import { type AccountDB, type AccountMethodHandler } from '../types'
import { hasQueryOperatorKeys, joinWithProvider, setPassword } from '../utils'

function matches (row: any, query: any): boolean {
  return Object.entries(query).every(([field, cond]: [string, any]) => {
    if (cond === undefined) return true
    const value = row[field] ?? null
    const operator = cond !== null && typeof cond === 'object' ? Object.keys(cond)[0] : ''
    switch (operator) {
      case '$eq':
        return String(value) === String(cond.$eq)
      case '$ne':
        return value !== cond.$ne
      case '$gt':
        return value > cond.$gt
      case '$in':
        return cond.$in.includes(value)
      default:
        return cond === null ? value === null : String(value) === String(cond)
    }
  })
}

class MemoryCollection {
  rows: any[] = []

  constructor (readonly idKey?: string) {}

  async find (query: any): Promise<any[]> {
    return this.rows.filter((row) => matches(row, query)).map((row) => ({ ...row }))
  }

  async findOne (query: any): Promise<any> {
    return (await this.find(query))[0] ?? null
  }

  async insertOne (data: any): Promise<any> {
    const row = { ...data }
    if (this.idKey !== undefined) {
      row[this.idKey] = row[this.idKey] ?? generateUuid()
    }
    if (row.type !== undefined && row.value !== undefined) {
      row.key = `${row.type as string}:${row.value as string}`
    }
    this.rows.push(row)
    return this.idKey !== undefined ? row[this.idKey] : undefined
  }

  async update (query: any, { $inc, ...ops }: any): Promise<void> {
    for (const row of this.rows.filter((row) => matches(row, query))) {
      Object.assign(row, ops)
      for (const [field, inc] of Object.entries($inc ?? {})) {
        row[field] = (row[field] ?? 0) + (inc as number)
      }
    }
  }

  async deleteMany (query: any): Promise<void> {
    this.rows = this.rows.filter((row) => !matches(row, query))
  }
}

function createMemoryDb (): any {
  const roles = new Map<string, AccountRole>()
  const account = new MemoryCollection('uuid')
  const roleKey = (person: string, workspace: string): string => `${person}/${workspace}`
  const setRole = async (person: string, workspace: string, role: AccountRole): Promise<void> => {
    roles.set(roleKey(person, workspace), role)
  }

  return {
    account,
    person: new MemoryCollection('uuid'),
    socialId: new MemoryCollection('_id'),
    workspace: new MemoryCollection('uuid'),
    workspaceStatus: new MemoryCollection(),
    accountEvent: new MemoryCollection(),
    otp: new MemoryCollection(),
    invite: new MemoryCollection('id'),
    integration: new MemoryCollection(),
    integrationSecret: new MemoryCollection(),
    userProfile: new MemoryCollection('personUuid'),
    subscription: new MemoryCollection('id'),
    apiToken: new MemoryCollection('id'),
    getWorkspaceRole: async (person: string, workspace: string) => roles.get(roleKey(person, workspace)) ?? null,
    assignWorkspace: setRole,
    updateWorkspaceRole: setRole,
    setPassword: async (uuid: string, hash: Buffer, salt: Buffer) => {
      await account.update({ uuid }, { hash, salt })
    }
  }
}

describe('query operators in account request params', () => {
  const ctx = { error: jest.fn(), info: jest.fn(), warn: jest.fn() } as unknown as MeasureContext
  const methods = getMethods() as Record<string, AccountMethodHandler>
  const workspace = generateUuid() as WorkspaceUuid
  const password = 'Correct-horse-1'
  const victimEmail = 'victim@example.com'
  const attackerEmail = 'attacker@example.com'
  const anyValue = { $ne: 'x' }

  let db: any
  let victim: AccountUuid
  let attacker: AccountUuid
  let victimSocialId: PersonId
  let attackerToken: string

  async function call (method: string, params: any, token?: string): Promise<any> {
    return await methods[method](ctx, db as AccountDB, null, { id: 1, method, params }, token)
  }

  async function addAccount (email: string): Promise<[AccountUuid, PersonId]> {
    const uuid = generateUuid() as AccountUuid
    await db.person.insertOne({ uuid, firstName: 'Some', lastName: 'One' })
    await db.account.insertOne({ uuid })
    await setPassword(ctx, db, null, uuid, password)
    const social = { type: SocialIdType.EMAIL, value: email, personUuid: uuid, verifiedOn: 1 }
    const socialId: PersonId = await db.socialId.insertOne(social)
    return [uuid, socialId]
  }

  async function addOtp (): Promise<void> {
    await db.otp.insertOne({ socialId: victimSocialId, code: '424242', expiresOn: Date.now() + 60000 })
  }

  async function addInvite (data: any = {}): Promise<string> {
    const id: string = await db.invite.insertOne({
      workspaceUuid: workspace,
      expiresOn: Date.now() + 60000,
      remainingUses: 5,
      role: AccountRole.Owner,
      ...data
    })
    return id
  }

  const expectBadRequest = (response: any): void => {
    expect(response.result).toBeUndefined()
    expect(response.error?.code).toBe(platform.status.BadRequest)
  }

  beforeEach(async () => {
    setMetadata(serverToken.metadata.Secret, 'test-secret')
    setMetadata(accountPlugin.metadata.Transactors, 'ws://localhost:3333')
    db = createMemoryDb()
    ;[victim, victimSocialId] = await addAccount(victimEmail)
    ;[attacker] = await addAccount(attackerEmail)
    attackerToken = generateToken(attacker)
    await db.workspace.insertOne({ uuid: workspace, url: 'private', name: 'Private' })
    await db.assignWorkspace(victim, workspace, AccountRole.Owner)
  })

  describe('hasQueryOperatorKeys', () => {
    test('detects operators at any depth', () => {
      expect(hasQueryOperatorKeys({ code: { $ne: '' } })).toBe(true)
      expect(hasQueryOperatorKeys({ a: { b: { c: [{ d: { $gt: 1 } }] } } })).toBe(true)
    })

    test('accepts ordinary params', () => {
      expect(hasQueryOperatorKeys(undefined)).toBe(false)
      expect(hasQueryOperatorKeys(null)).toBe(false)
      expect(hasQueryOperatorKeys({ password: '$ne', nested: { list: ['$x', null, 1], price: '$5' } })).toBe(false)
    })

    test('treats absurdly deep nesting as suspicious', () => {
      let value: any = 'x'
      for (let i = 0; i < 50; i++) value = { v: value }
      expect(hasQueryOperatorKeys(value)).toBe(true)
    })
  })

  describe('login code', () => {
    const badCodes: any[] = [{ $ne: 'x' }, { $gt: '' }, { $in: ['424242'] }, ['424242'], 424242, true, null, '']

    test.each(badCodes)('code %j does not sign in', async (code) => {
      await addOtp()

      expectBadRequest(await call('validateOtp', { email: victimEmail, code }))
      expect(db.otp.rows).toHaveLength(1)
    })

    test.each(badCodes)('code %j is rejected without the request guard', async (code) => {
      await addOtp()

      await expect(validateOtp(ctx, db, null, '', { email: victimEmail, code })).rejects.toMatchObject({
        status: { code: platform.status.BadRequest }
      })
    })

    test('an operator does not move an unverified email to the caller', async () => {
      await db.socialId.update({ _id: victimSocialId }, { verifiedOn: null })
      await addOtp()

      expectBadRequest(
        await call('validateOtp', { email: victimEmail, code: anyValue, action: 'verify' }, attackerToken)
      )
      expect((await db.socialId.findOne({ _id: victimSocialId })).personUuid).toBe(victim)
    })

    test('the right code signs in and a wrong one does not', async () => {
      await addOtp()

      const wrong = await call('validateOtp', { email: victimEmail, code: '000000' })
      expect(wrong.error?.code).toBe(platform.status.InvalidOtp)

      const right = await call('validateOtp', { email: victimEmail, code: '424242' })
      expect(decodeToken(right.result.token).account).toBe(victim)
    })
  })

  describe('login, sign-up and password restore', () => {
    test.each([
      ['login', { email: anyValue, password }],
      ['login', { email: victimEmail, password: anyValue }],
      ['loginOtp', { email: anyValue }],
      ['signUp', { email: anyValue, password, firstName: 'A' }],
      ['signUp', { email: 'new@example.com', password, firstName: ['A'] }],
      ['signUpOtp', { email: anyValue, firstName: 'A' }],
      ['requestPasswordReset', { email: ['victim@example.com'] }],
      ['restorePassword', { password: 12345678 }]
    ])('%s rejects %j', async (method, params) => {
      const token = generateToken(victim, undefined, { restoreEmail: victimEmail })
      expectBadRequest(await call(method, params, token))
    })

    test('still work with plain text', async () => {
      const login = await call('login', { email: ' Victim@Example.com', password })
      expect(decodeToken(login.result.token).account).toBe(victim)

      const signUp = await call('signUp', { email: 'new@example.com', password: '$ecret', firstName: 'New' })
      expect(signUp.result.token).toBeDefined()
      expect((await call('login', { email: 'new@example.com', password: '$ecret' })).result.token).toBeDefined()

      const token = generateToken(victim, undefined, { restoreEmail: victimEmail })
      const restored = await call('restorePassword', { password: 'New-password-2' }, token)
      expect(decodeToken(restored.result.token).account).toBe(victim)
      expect((await call('login', { email: victimEmail, password })).error).toBeDefined()
    })
  })

  describe('invites', () => {
    test.each([
      ['join', { email: attackerEmail, password }],
      ['joinByToken', {}],
      ['checkJoin', {}],
      ['signUpJoin', { email: 'new@example.com', password, first: 'New' }]
    ])('%s does not accept an operator as the invite id', async (method, params) => {
      await addInvite()
      await db.assignWorkspace(attacker, workspace, AccountRole.Guest)

      expectBadRequest(await call(method, { ...params, inviteId: anyValue }, attackerToken))
      expect(await db.getWorkspaceRole(attacker, workspace)).toBe(AccountRole.Guest)
      expect(db.invite.rows[0].remainingUses).toBe(5)
    })

    test('checkAutoJoin does not accept an operator as the invite id', async () => {
      await addInvite({ role: AccountRole.Guest, autoJoin: true, email: 'guest@example.com' })

      expectBadRequest(await call('checkAutoJoin', { inviteId: anyValue, firstName: 'A' }))
    })

    test('getInviteInfo does not reveal a workspace name', async () => {
      await addInvite()

      expectBadRequest(await call('getInviteInfo', { inviteId: anyValue }))
    })

    test('a provider callback does not accept an operator as the invite id', async () => {
      await addInvite()
      const socialKey = { type: SocialIdType.EMAIL, value: attackerEmail }

      await expect(
        joinWithProvider(ctx, db, null, attackerEmail, 'A', 'B', anyValue as any, socialKey)
      ).rejects.toMatchObject({ status: { code: platform.status.Forbidden } })
      expect(await db.getWorkspaceRole(attacker, workspace)).toBeNull()
    })

    test('resendInvite does not revive somebody else’s invite', async () => {
      await addInvite({ email: 'someone@example.com', expiresOn: 1 })
      await db.assignWorkspace(attacker, workspace, AccountRole.User)

      const token = generateToken(attacker, workspace)
      expectBadRequest(await call('resendInvite', { email: anyValue, role: AccountRole.User }, token))
      expect(db.invite.rows[0].expiresOn).toBe(1)
    })

    test('a real invite id still works', async () => {
      const inviteId = await addInvite({ role: AccountRole.User })

      expect((await call('getInviteInfo', { inviteId })).result).toEqual({ workspaceName: 'Private' })
      expect((await call('joinByToken', { inviteId }, attackerToken)).result.role).toBe(AccountRole.User)
    })
  })

  describe('records of other users', () => {
    test.each([{ tokenId: anyValue }, {}])('revokeApiToken with %j revokes nothing', async (params) => {
      await db.apiToken.insertOne({ id: 'victim-token', accountUuid: victim, revoked: false })
      await db.apiToken.insertOne({ id: 'attacker-token', accountUuid: attacker, revoked: false })

      expectBadRequest(await call('revokeApiToken', params, attackerToken))
      expect(db.apiToken.rows.map((row: any) => row.revoked)).toEqual([false, false])
    })

    test.each([
      ['getIntegration', {}],
      ['updateIntegration', { data: { changed: true } }],
      ['deleteIntegration', {}],
      ['updateIntegrationSecret', { key: 'k', secret: 'changed' }],
      ['deleteIntegrationSecret', { key: 'k' }]
    ])('%s does not reach another user’s integration', async (method, params) => {
      const integration = { socialId: victimSocialId, kind: 'gmail', workspaceUuid: workspace }
      await db.integration.insertOne({ ...integration, data: { own: true } })
      await db.integrationSecret.insertOne({ ...integration, key: 'k', secret: 's' })

      expectBadRequest(await call(method, { ...integration, socialId: anyValue, ...params }, attackerToken))
      expect(db.integration.rows).toEqual([{ ...integration, data: { own: true } }])
      expect(db.integrationSecret.rows).toEqual([{ ...integration, key: 'k', secret: 's' }])
    })

    test.each([
      ['findPersonBySocialId', { socialId: anyValue }],
      ['findSocialIdBySocialKey', { socialKey: anyValue }],
      ['getUserProfile', { personUuid: anyValue }],
      ['getSubscriptionById', {}],
      ['selectWorkspace', { workspaceUrl: anyValue }],
      ['selectWorkspace', {}],
      ['releaseSocialId', { type: SocialIdType.EMAIL, value: anyValue }]
    ])('%s rejects %j', async (method, params) => {
      await db.assignWorkspace(attacker, workspace, AccountRole.User)

      expectBadRequest(await call(method, params, attackerToken))
    })
  })
})

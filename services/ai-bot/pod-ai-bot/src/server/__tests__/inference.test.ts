// SPDX-License-Identifier: EPL-2.0

import { AccountRole } from '@hcengineering/core'
import platform, { PlatformError, Severity, Status } from '@hcengineering/platform'
import { type Server } from 'http'
import { type AddressInfo } from 'net'

import { InferenceError } from '../../inference'
import { createServer } from '../server'

const getLoginInfoByToken = jest.fn()

jest.mock('../../config', () => ({ __esModule: true, default: {} }))
jest.mock('../../controller', () => ({ AIControl: jest.fn() }))
jest.mock('@hcengineering/server-client', () => ({
  readToken: (headers: any) => headers.authorization?.split(' ')[1],
  extractToken: (headers: any) => (headers.authorization !== undefined ? { workspace: 'workspace' } : undefined),
  getAccountClient: () => ({ getLoginInfoByToken })
}))

const apiKey = 'sk-secret-0123456789'
const settings = { provider: 'openai', model: 'gpt', hasKey: true, enabled: true, serverDefault: false }
const store = {
  getSettings: jest.fn(async () => settings),
  save: jest.fn(),
  setEnabled: jest.fn(),
  removeKey: jest.fn(),
  test: jest.fn()
}
const translate = jest.fn()
const connect = jest.fn(async () => {})

let server: Server
let log: jest.SpyInstance

async function send (
  method: string,
  path: string,
  body?: string,
  token: string | undefined = 'token'
): Promise<Response> {
  const { port } = server.address() as AddressInfo
  return await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token !== '' ? { Authorization: `Bearer ${token}` } : {})
    },
    body
  })
}

const routes: Array<[string, string, object | undefined]> = [
  ['GET', '/inference', undefined],
  ['PUT', '/inference', { provider: 'openai', model: 'gpt', apiKey }],
  ['PUT', '/inference/enabled', { enabled: false }],
  ['DELETE', '/inference/key', undefined],
  ['POST', '/inference/test', { provider: 'openai', model: 'gpt', apiKey }]
]

const toBody = (body?: object): string | undefined => (body !== undefined ? JSON.stringify(body) : undefined)

beforeAll(async () => {
  const app = createServer({ inference: store, translate, connect } as any, { info: jest.fn() } as any)
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      resolve()
    })
  })
})

afterAll(() => {
  server.closeAllConnections()
  server.close()
})

beforeEach(() => {
  jest.clearAllMocks()
  log = jest.spyOn(console, 'log').mockImplementation(() => {})
  getLoginInfoByToken.mockResolvedValue({ workspace: 'workspace', role: AccountRole.Owner })
})

afterEach(() => {
  log.mockRestore()
})

describe.each(routes)('%s %s', (method, path, body) => {
  const expectNoAccess = async (status: number, token?: string): Promise<void> => {
    const response = await send(method, path, toBody(body), token)
    expect(response.status).toBe(status)
    for (const fn of Object.values(store)) expect(fn).not.toHaveBeenCalled()
  }

  it('answers an owner with the settings', async () => {
    const response = await send(method, path, toBody(body))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(settings)
  })

  it.each([AccountRole.Maintainer, AccountRole.User, AccountRole.Guest, AccountRole.ReadOnlyGuest])(
    'refuses the role %s',
    async (role) => {
      getLoginInfoByToken.mockResolvedValue({ workspace: 'workspace', role })
      await expectNoAccess(403)
    }
  )

  it('refuses callers without a token, a workspace or access', async () => {
    await expectNoAccess(401, '')
    getLoginInfoByToken.mockResolvedValue({ account: 'account' })
    await expectNoAccess(403)
    getLoginInfoByToken.mockRejectedValue(new PlatformError(new Status(Severity.ERROR, platform.status.Forbidden, {})))
    await expectNoAccess(403)
  })

  it('fails when the role cannot be checked', async () => {
    getLoginInfoByToken.mockRejectedValue(new Error('Failed to fetch'))
    await expectNoAccess(500)
  })
})

it('lets the assistant join when a provider is saved', async () => {
  await send('GET', '/inference')
  expect(connect).not.toHaveBeenCalled()
  await send('PUT', '/inference', JSON.stringify({ provider: 'openai', model: 'gpt', apiKey }))
  expect(connect).toHaveBeenCalledWith('workspace')
})

it('answers calls to other functions without a token', async () => {
  expect((await send('POST', '/translate', '{}', '')).status).toBe(401)
})

it('refuses an unknown provider', async () => {
  const response = await send('PUT', '/inference', JSON.stringify({ provider: 'other', model: 'gpt' }))
  expect(response.status).toBe(400)
  expect(store.save).not.toHaveBeenCalled()
})

it('tells the browser why AI does not work', async () => {
  translate.mockRejectedValue(new InferenceError('not-configured'))
  const missing = await send('POST', '/translate', '{}')
  expect(missing.status).toBe(409)
  expect(await missing.json()).toEqual({ reason: 'not-configured' })

  translate.mockRejectedValue(new InferenceError('invalid-key', 401))
  const refused = await send('POST', '/translate', '{}')
  expect(refused.status).toBe(502)
  expect(await refused.json()).toEqual({ reason: 'invalid-key' })
})

it('does not log a request body that cannot be read', async () => {
  const response = await send('PUT', '/inference', `{"apiKey":"${apiKey}"`)
  expect(response.status).toBe(400)
  expect(await response.text()).not.toContain(apiKey)
  expect(log).not.toHaveBeenCalled()
})

// SPDX-License-Identifier: EPL-2.0

import { type InferenceConfigRequest } from '@hcengineering/ai-bot'
import { type MeasureContext, type WorkspaceUuid } from '@hcengineering/core'

import config from '../../config'
import { type InferenceError, InferenceStore } from '..'
import { decryptSecret, encryptSecret } from '../secret'
import { CollectionStub, completion, ProviderStub } from './provider-stub'

jest.mock('../../config', () => ({
  __esModule: true,
  default: {
    ServerSecret: 'server-secret',
    OpenAIKey: '',
    OpenAIBaseUrl: '',
    OpenAIModel: 'server-chat',
    OpenAISummaryModel: 'server-translate'
  }
}))

const first = 'workspace-1' as WorkspaceUuid
const second = 'workspace-2' as WorkspaceUuid
const firstKey = 'sk-first-0123456789'
const secondKey = 'sk-second-0123456789'

const provider = new ProviderStub()
let collection: CollectionStub
let store: InferenceStore
let ctx: { error: jest.Mock, warn: jest.Mock }

const custom = (config: Partial<InferenceConfigRequest> = {}): InferenceConfigRequest => ({
  provider: 'custom',
  baseUrl: provider.url,
  model: 'model-a',
  apiKey: firstKey,
  ...config
})

async function getReason (action: Promise<unknown>): Promise<string> {
  return await action.then(
    () => 'none',
    (err: InferenceError) => err.reason
  )
}

beforeAll(async () => {
  await provider.start()
})

afterAll(() => {
  provider.stop()
})

beforeEach(() => {
  provider.requests = []
  provider.answer = () => completion('OK')
  collection = new CollectionStub()
  ctx = { error: jest.fn(), warn: jest.fn() }
  store = new InferenceStore(ctx as unknown as MeasureContext, collection as any)
  Object.assign(config, { ServerSecret: 'server-secret', OpenAIKey: '', OpenAIBaseUrl: '' })
})

describe('secret', () => {
  it('can be read only with the same server secret and scope', () => {
    const secret = encryptSecret(firstKey, 'scope', 'server-secret')
    expect(JSON.stringify(secret)).not.toContain(firstKey)
    expect(decryptSecret(secret, 'scope', 'server-secret')).toBe(firstKey)
    expect(decryptSecret(secret, 'other', 'server-secret')).toBeUndefined()
    expect(decryptSecret(secret, 'scope', 'other-secret')).toBeUndefined()
  })
})

describe('InferenceStore', () => {
  it('uses the fixed address of each known provider', async () => {
    await store.save(first, { provider: 'openai', model: 'gpt', apiKey: firstKey, baseUrl: provider.url })
    await store.save(second, { provider: 'vercel', model: 'zai/glm-5.3', apiKey: secondKey, baseUrl: provider.url })

    const openai = await store.getInference(first)
    expect(openai.client.baseURL).toBe('https://api.openai.com/v1')
    expect(openai).toMatchObject({ model: 'gpt', translateModel: 'gpt', isOpenAI: true })

    const vercel = await store.getInference(second)
    expect(vercel.client.baseURL).toBe('https://ai-gateway.vercel.sh/v1')
    expect(vercel).toMatchObject({ model: 'zai/glm-5.3', isOpenAI: false })
  })

  it('keeps workspaces apart', async () => {
    await store.save(first, custom())
    await store.save(second, custom({ apiKey: secondKey }))
    expect((await store.getInference(first)).client.apiKey).toBe(firstKey)
    expect((await store.getInference(second)).client.apiKey).toBe(secondKey)

    // A record copied to another workspace does not work there
    const { key } = collection.docs.get(first)
    collection.docs.get(second).key = key
    expect(await getReason(store.getInference(second))).toBe('not-configured')
  })

  it('stores the key encrypted and does not return it', async () => {
    await store.save(first, custom())
    expect(JSON.stringify([...collection.docs.values()])).not.toContain(firstKey)
    const settings = await store.getSettings(first)
    expect(settings).toEqual({
      provider: 'custom',
      baseUrl: provider.url,
      model: 'model-a',
      hasKey: true,
      enabled: true,
      serverDefault: false
    })
  })

  it('keeps the key when only the model changes', async () => {
    await store.save(first, custom())
    await store.save(first, custom({ model: 'model-b', apiKey: undefined }))
    expect(await store.getInference(first)).toMatchObject({ model: 'model-b', client: { apiKey: firstKey } })
  })

  it('does not send a saved key to another address', async () => {
    await store.save(first, custom())
    const moved = custom({ baseUrl: 'https://attacker.example/v1', apiKey: undefined })
    expect(await getReason(store.save(first, moved))).toBe('key-required')
    expect(await getReason(store.test(first, moved))).toBe('key-required')
    expect(await getReason(store.save(first, { provider: 'openai', model: 'gpt' }))).toBe('key-required')
    expect((await store.getSettings(first)).baseUrl).toBe(provider.url)
  })

  it.each([
    ['invalid-url', { baseUrl: 'file:///etc/passwd' }],
    ['invalid-url', { baseUrl: 'http://user:password@example.com/v1' }],
    ['invalid-url', { baseUrl: 'http://example.com/any/path?x=' }],
    ['invalid-url', { baseUrl: undefined }],
    ['model-required', { model: ' ' }],
    ['invalid-key-format', { apiKey: 'key\nHeader: x' }],
    ['key-required', { apiKey: undefined }]
  ])('refuses settings with %s', async (reason, change) => {
    expect(await getReason(store.save(first, custom(change)))).toBe(reason)
    expect(collection.docs.size).toBe(0)
  })

  it('turns AI off without a key and when an owner turns it off', async () => {
    expect(await getReason(store.getInference(first))).toBe('not-configured')
    expect(await getReason(store.setEnabled(first, true))).toBe('not-configured')

    await store.save(first, custom())
    await store.setEnabled(first, false)
    expect(await getReason(store.getInference(first))).toBe('off')

    await store.setEnabled(first, true)
    expect((await store.getInference(first)).model).toBe('model-a')

    await store.removeKey(first)
    expect(await getReason(store.getInference(first))).toBe('not-configured')
    expect(await store.getSettings(first)).toMatchObject({ provider: 'custom', hasKey: false })
  })

  it('asks for the key again after the server secret changed', async () => {
    await store.save(first, custom())
    config.ServerSecret = 'another-secret'
    expect(await getReason(store.getInference(first))).toBe('not-configured')
    expect((await store.getSettings(first)).hasKey).toBe(false)
  })

  describe('with a server default', () => {
    beforeEach(() => {
      Object.assign(config, { OpenAIKey: 'server-key', OpenAIBaseUrl: provider.url })
    })

    it('uses it only for workspaces without settings', async () => {
      expect(await store.getSettings(first)).toMatchObject({ provider: 'server', enabled: true, serverDefault: true })
      expect(await store.getInference(first)).toMatchObject({
        client: { apiKey: 'server-key', baseURL: provider.url },
        model: 'server-chat',
        translateModel: 'server-translate',
        isOpenAI: false
      })

      await store.save(first, custom())
      expect((await store.getInference(first)).client.apiKey).toBe(firstKey)

      await store.removeKey(first)
      expect(await getReason(store.getInference(first))).toBe('not-configured')

      await store.save(first, { provider: 'server' })
      expect((await store.getInference(first)).client.apiKey).toBe('server-key')
    })

    it('stays off and forgets the key when an owner goes back to it', async () => {
      await store.save(first, custom())
      await store.setEnabled(first, false)
      await store.save(first, { provider: 'server' })
      expect(await getReason(store.getInference(first))).toBe('off')
      expect(await store.getSettings(first)).toMatchObject({ provider: 'server', enabled: false })
      expect(collection.docs.get(first).key).toBeUndefined()
    })

    it('can be turned off for one workspace', async () => {
      await store.setEnabled(first, false)
      expect(await getReason(store.getInference(first))).toBe('off')
      expect((await store.getInference(second)).model).toBe('server-chat')
    })
  })

  describe('test', () => {
    it('sends one message with the settings that are not saved yet', async () => {
      await store.test(first, custom())
      expect(provider.requests).toHaveLength(1)
      expect(provider.requests[0].path).toBe('/v1/chat/completions')
      expect(provider.requests[0].headers.authorization).toBe(`Bearer ${firstKey}`)
      expect(provider.requests[0].body.model).toBe('model-a')
      expect(collection.docs.size).toBe(0)
    })

    it.each([
      [401, undefined, 'invalid-key'],
      [402, undefined, 'no-credit'],
      [403, undefined, 'forbidden'],
      [404, undefined, 'not-found'],
      [429, undefined, 'limit'],
      [429, 'insufficient_quota', 'no-credit'],
      [400, undefined, 'rejected'],
      [500, undefined, 'provider-error']
    ])('explains status %s %s without repeating what the provider said', async (status, code, reason) => {
      provider.answer = () => ({ status, body: { error: { message: `Incorrect API key: ${firstKey}`, code } } })
      const error = await store.test(first, custom()).catch((err: InferenceError) => err)
      expect(error).toMatchObject({ reason, status })
      expect(ctx.error).toHaveBeenCalledTimes(1)
      expect(JSON.stringify(ctx.error.mock.calls) + String(error)).not.toContain(firstKey)
    })

    it('explains an address that does not answer or is not a compatible service', async () => {
      expect(await getReason(store.test(first, custom({ baseUrl: 'http://127.0.0.1:1/v1' })))).toBe('unreachable')
      provider.answer = () => ({ body: { hello: 'world' } })
      expect(await getReason(store.test(first, custom()))).toBe('unexpected-response')
    })
  })
})

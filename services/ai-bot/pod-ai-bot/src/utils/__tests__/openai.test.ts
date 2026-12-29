// SPDX-License-Identifier: EPL-2.0

import { type MeasureContext, type WorkspaceUuid } from '@hcengineering/core'
import OpenAI from 'openai'

import { type Inference } from '../../inference'
import { completion, ProviderStub } from '../../inference/__tests__/provider-stub'
import { createChatCompletionWithTools, translateHtml } from '../openai'

jest.mock('../../config', () => ({ __esModule: true, default: { BillingUrl: '', DataLabApiKey: '' } }))

const ctx = { error: jest.fn() } as unknown as MeasureContext
const workspace = 'workspace' as WorkspaceUuid
const workspaceClient = { ctx, wsIds: { uuid: workspace } } as any
const provider = new ProviderStub()

const getInference = (isOpenAI = false): Inference => ({
  client: new OpenAI({ apiKey: 'key', baseURL: provider.url, maxRetries: 0 }),
  model: 'chat-model',
  translateModel: 'translate-model',
  isOpenAI
})

const chat = async (ai: Inference): Promise<string | undefined> =>
  await createChatCompletionWithTools(workspaceClient, ai, { role: 'user', content: 'Hi' }, 'user' as any)

beforeAll(async () => {
  await provider.start()
})

afterAll(() => {
  provider.stop()
})

beforeEach(() => {
  provider.requests = []
  provider.answer = () => completion('Hello')
})

it('translates with the translation model', async () => {
  expect(await translateHtml(ctx, workspace, getInference(), '<p>Hi</p>', 'de')).toBe('Hello')
  expect(provider.requests[0].body.model).toBe('translate-model')
})

it('removes what open models put around a translation', async () => {
  provider.answer = () => completion('<think>German, then.</think>\n\n```html\n<p>Hallo</p>\n```')
  expect(await translateHtml(ctx, workspace, getInference(), '<p>Hi</p>', 'de')).toBe('<p>Hallo</p>')
})

it('does not depend on fields that some services leave out', async () => {
  provider.answer = () => ({ body: { choices: [{ message: { role: 'assistant', content: 'Hallo' } }] } })
  expect(await translateHtml(ctx, workspace, getInference(), '<p>Hi</p>', 'de')).toBe('Hallo')
  expect(await chat(getInference())).toBe('Hallo')
})

it('sends the user only to OpenAI', async () => {
  await chat(getInference(true))
  await chat(getInference())
  expect(provider.requests.map(({ body }) => body.user)).toEqual(['user', undefined])
})

it('describes tools with valid JSON schemas', async () => {
  await chat(getInference())
  const { tools } = provider.requests[0].body
  expect(tools.length).toBeGreaterThan(0)
  for (const { function: tool } of tools) {
    const names = Object.keys(tool.parameters.properties)
    expect(names).toEqual(expect.arrayContaining(tool.parameters.required ?? []))
  }
})

it('answers without tools when the model does not support them', async () => {
  provider.answer = ({ body }) =>
    body.tools !== undefined ? { status: 400, body: { error: { message: 'no tools' } } } : completion('Hello')
  expect(await chat(getInference())).toBe('Hello')
  expect(provider.requests).toHaveLength(2)
})

it('turns reasoning off for models that need that for tools', async () => {
  provider.answer = ({ body }) =>
    body.tools !== undefined && body.reasoning_effort !== 'none'
      ? {
          status: 400,
          body: {
            error: { message: 'Function tools with reasoning_effort are not supported', param: 'reasoning_effort' }
          }
        }
      : completion('Hello')
  expect(await chat(getInference())).toBe('Hello')
  expect(provider.requests).toHaveLength(2)
  expect(provider.requests[1].body.tools.length).toBeGreaterThan(0)
})

it('answers without tools when a model always needs reasoning', async () => {
  provider.answer = ({ body }) =>
    body.tools !== undefined
      ? { status: 400, body: { error: { message: 'Unsupported value: reasoning_effort' } } }
      : completion('Hello')
  expect(await chat(getInference())).toBe('Hello')
  expect(provider.requests.map(({ body }) => body.reasoning_effort)).toEqual([undefined, 'none', undefined])
})

it('reports a refused key once', async () => {
  provider.answer = () => ({ status: 401, body: { error: { message: 'wrong key' } } })
  await expect(chat(getInference())).rejects.toMatchObject({ reason: 'invalid-key' })
  expect(provider.requests).toHaveLength(1)
})

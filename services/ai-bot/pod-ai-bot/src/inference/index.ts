// SPDX-License-Identifier: EPL-2.0

import {
  type InferenceConfigRequest,
  type InferenceProvider,
  type InferenceSettings,
  vercelGatewayUrl
} from '@hcengineering/ai-bot'
import { type MeasureContext, type WorkspaceUuid } from '@hcengineering/core'
import { type Collection } from 'mongodb'
import OpenAI from 'openai'

import config from '../config'
import { callProvider, InferenceError } from './error'
import { decryptSecret, encryptSecret, type EncryptedSecret } from './secret'

export * from './error'

const TEST_TIMEOUT_MS = 60 * 1000

export interface InferenceRecord {
  _id: WorkspaceUuid
  provider: InferenceProvider
  // Only for the 'custom' provider
  baseUrl: string | null
  model: string
  enabled: boolean
  key?: EncryptedSecret
}

/** A provider client with the models to use. */
export interface Inference {
  client: OpenAI
  model: string
  translateModel: string
  // Some compatible services refuse fields that only OpenAI knows
  isOpenAI: boolean
}

interface ProviderConfig {
  provider: InferenceProvider
  baseUrl: string | null
  model: string
}

function getScope (workspace: WorkspaceUuid, { provider, baseUrl }: ProviderConfig): string {
  return JSON.stringify([workspace, provider, baseUrl])
}

function createInference ({ provider, baseUrl, model }: ProviderConfig, apiKey: string): Inference {
  // The base URL is always set, because the client would otherwise read OPENAI_BASE_URL
  const baseURL = provider === 'vercel' ? vercelGatewayUrl : (baseUrl ?? 'https://api.openai.com/v1')
  return {
    client: new OpenAI({ apiKey, baseURL, organization: null, project: null }),
    model,
    translateModel: model,
    isOpenAI: provider === 'openai'
  }
}

function getServerDefault (): Inference | undefined {
  if (config.OpenAIKey === '') return undefined
  return {
    client: new OpenAI({
      apiKey: config.OpenAIKey,
      baseURL: config.OpenAIBaseUrl === '' ? undefined : config.OpenAIBaseUrl
    }),
    model: config.OpenAIModel,
    translateModel: config.OpenAISummaryModel,
    isOpenAI: config.OpenAIBaseUrl === ''
  }
}

function parseBaseUrl (value: unknown): string {
  try {
    const url = new URL(String(value).trim())
    const isPlain = url.username === '' && url.password === '' && url.search === '' && url.hash === ''
    if (['http:', 'https:'].includes(url.protocol) && isPlain) return url.href.replace(/\/+$/, '')
  } catch {}
  throw new InferenceError('invalid-url')
}

function parseConfig (req: InferenceConfigRequest): ProviderConfig & { apiKey?: string } {
  const model = typeof req.model === 'string' ? req.model.trim() : ''
  if (model === '' || model.length > 200) throw new InferenceError('model-required')

  const apiKey = typeof req.apiKey === 'string' ? req.apiKey.trim() : ''
  // Anything else cannot be sent in a header
  if (!/^[\x21-\x7e]{0,1000}$/.test(apiKey)) throw new InferenceError('invalid-key-format')

  return {
    provider: req.provider,
    baseUrl: req.provider === 'custom' ? parseBaseUrl(req.baseUrl) : null,
    model,
    apiKey: apiKey !== '' ? apiKey : undefined
  }
}

/** Keeps the provider, model and API key of each workspace. Read on every use, so changes apply at once. */
export class InferenceStore {
  constructor (
    private readonly ctx: MeasureContext,
    private readonly collection: Collection<InferenceRecord>
  ) {}

  /** Returns the workspace's own provider, or the server default when the workspace has no settings. */
  async getInference (workspace: WorkspaceUuid): Promise<Inference> {
    const record = await this.collection.findOne({ _id: workspace })
    if (record?.enabled === false) throw new InferenceError('off')

    if (record === null || record.provider === 'server') {
      const serverDefault = getServerDefault()
      if (serverDefault === undefined) throw new InferenceError('not-configured')
      return serverDefault
    }

    const apiKey = this.getKey(record)
    if (apiKey === undefined) throw new InferenceError('not-configured')
    return createInference(record, apiKey)
  }

  async getSettings (workspace: WorkspaceUuid): Promise<InferenceSettings> {
    const serverDefault = getServerDefault() !== undefined
    const record = await this.collection.findOne({ _id: workspace })
    if (record === null || record.provider === 'server') {
      return {
        provider: serverDefault ? 'server' : undefined,
        hasKey: false,
        enabled: serverDefault && record?.enabled !== false,
        serverDefault
      }
    }

    return {
      provider: record.provider,
      baseUrl: record.baseUrl ?? undefined,
      model: record.model,
      hasKey: this.getKey(record) !== undefined,
      enabled: record.enabled,
      serverDefault
    }
  }

  async save (workspace: WorkspaceUuid, req: InferenceConfigRequest): Promise<void> {
    if (req.provider === 'server') {
      if (getServerDefault() === undefined) throw new InferenceError('not-configured')
      // Keeps AI turned off if an owner turned it off
      await this.collection.updateOne(
        { _id: workspace },
        { $set: { provider: 'server', baseUrl: null, model: '' }, $unset: { key: '' } }
      )
      return
    }

    const { apiKey, ...providerConfig } = parseConfig(req)
    if (apiKey !== undefined) {
      const key = encryptSecret(apiKey, getScope(workspace, providerConfig), config.ServerSecret)
      await this.collection.updateOne(
        { _id: workspace },
        { $set: { ...providerConfig, key }, $setOnInsert: { enabled: true } },
        { upsert: true }
      )
      return
    }

    // A saved key only goes to the address it was entered for. Otherwise an owner could read
    // a key entered by someone else by pointing the base URL to a server of their own.
    const { provider, baseUrl, model } = providerConfig
    const result = await this.collection.updateOne(
      { _id: workspace, provider, baseUrl, key: { $exists: true } },
      { $set: { model } }
    )
    if (result.matchedCount === 0) throw new InferenceError('key-required')
  }

  async setEnabled (workspace: WorkspaceUuid, enabled: boolean): Promise<void> {
    const result = await this.collection.updateOne({ _id: workspace }, { $set: { enabled } })
    if (result.matchedCount > 0) return
    if (getServerDefault() === undefined) throw new InferenceError('not-configured')
    await this.collection.updateOne(
      { _id: workspace },
      { $set: { enabled }, $setOnInsert: { provider: 'server', baseUrl: null, model: '' } },
      { upsert: true }
    )
  }

  async removeKey (workspace: WorkspaceUuid): Promise<void> {
    await this.collection.updateOne({ _id: workspace }, { $unset: { key: '' } })
  }

  /** Sends one short message with settings that are not saved yet. */
  async test (workspace: WorkspaceUuid, req: InferenceConfigRequest): Promise<void> {
    const inference = await this.getTestInference(workspace, req)
    await callProvider(this.ctx, workspace, async () => {
      const response = await inference.client.chat.completions.create(
        { model: inference.model, messages: [{ role: 'user', content: 'Reply with OK.' }] },
        { timeout: TEST_TIMEOUT_MS, maxRetries: 0 }
      )
      if (response?.choices?.[0]?.message === undefined) throw new InferenceError('unexpected-response')
    })
  }

  private async getTestInference (workspace: WorkspaceUuid, req: InferenceConfigRequest): Promise<Inference> {
    if (req.provider === 'server') {
      const serverDefault = getServerDefault()
      if (serverDefault === undefined) throw new InferenceError('not-configured')
      return serverDefault
    }

    const { apiKey, ...providerConfig } = parseConfig(req)
    if (apiKey !== undefined) return createInference(providerConfig, apiKey)

    const { provider, baseUrl } = providerConfig
    const record = await this.collection.findOne({ _id: workspace, provider, baseUrl })
    const savedKey = record !== null ? this.getKey(record) : undefined
    if (savedKey === undefined) throw new InferenceError('key-required')
    return createInference(providerConfig, savedKey)
  }

  private getKey (record: InferenceRecord): string | undefined {
    if (record.key === undefined) return undefined
    const key = decryptSecret(record.key, getScope(record._id, record), config.ServerSecret)
    if (key === undefined) {
      this.ctx.warn('Saved API key cannot be decrypted, was SERVER_SECRET changed?', { workspace: record._id })
    }
    return key
  }
}

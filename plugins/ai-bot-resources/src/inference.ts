// SPDX-License-Identifier: EPL-2.0

import {
  type InferenceConfigRequest,
  type InferenceErrorReason,
  type InferenceErrorResponse,
  type InferenceSettings
} from '@hcengineering/ai-bot'
import { concatLink } from '@hcengineering/core'
import { getMetadata, type IntlString, translate } from '@hcengineering/platform'
import presentation from '@hcengineering/presentation'
import setting from '@hcengineering/setting'
import { addNotification, languageStore, NotificationSeverity } from '@hcengineering/ui'
import { SimpleNotification } from '@hcengineering/view-resources'
import { get } from 'svelte/store'

import aiBot from './plugin'

const errorLabels: Record<InferenceErrorReason, IntlString> = {
  'not-configured': setting.string.InferenceNotConfigured,
  off: setting.string.InferenceOff,
  'key-required': setting.string.InferenceErrorKeyRequired,
  'model-required': setting.string.InferenceErrorModelRequired,
  'invalid-key-format': setting.string.InferenceErrorKeyFormat,
  'invalid-url': setting.string.InferenceErrorUrl,
  'invalid-key': setting.string.InferenceErrorKey,
  forbidden: setting.string.InferenceErrorForbidden,
  'no-credit': setting.string.InferenceErrorCredit,
  limit: setting.string.InferenceErrorLimit,
  'not-found': setting.string.InferenceErrorNotFound,
  rejected: setting.string.InferenceErrorRejected,
  unreachable: setting.string.InferenceErrorUnreachable,
  'unexpected-response': setting.string.InferenceErrorResponse,
  'provider-error': setting.string.InferenceErrorProvider
}

async function getErrorLabel (response: Response): Promise<IntlString> {
  const body = (await response.json().catch(() => undefined)) as InferenceErrorResponse | undefined
  return (
    (body?.reason !== undefined ? errorLabels[body.reason] : undefined) ?? setting.string.InferenceServiceUnavailable
  )
}

/** Tells the user why the AI service could not do what they asked for. */
export async function showInferenceError (response: Response): Promise<void> {
  const language = get(languageStore)
  addNotification(
    await translate(setting.string.InferenceFailed, {}, language),
    await translate(await getErrorLabel(response), {}, language),
    SimpleNotification,
    undefined,
    NotificationSeverity.Error,
    'inferenceError'
  )
}

export type InferenceResult = { settings: InferenceSettings } | { error: IntlString }

async function request (method: string, path: string, body?: object): Promise<InferenceResult> {
  const url = getMetadata(aiBot.metadata.EndpointURL) ?? ''
  const token = getMetadata(presentation.metadata.Token) ?? ''
  if (url === '' || token === '') return { error: setting.string.InferenceServiceUnavailable }

  try {
    const response = await fetch(concatLink(url, path), {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
    if (!response.ok) return { error: await getErrorLabel(response) }
    return { settings: (await response.json()) as InferenceSettings }
  } catch {
    return { error: setting.string.InferenceServiceUnavailable }
  }
}

export async function getInferenceSettings (): Promise<InferenceResult> {
  return await request('GET', '/inference')
}

export async function saveInferenceSettings (config: InferenceConfigRequest): Promise<InferenceResult> {
  return await request('PUT', '/inference', config)
}

export async function testInferenceSettings (config: InferenceConfigRequest): Promise<InferenceResult> {
  return await request('POST', '/inference/test', config)
}

export async function setInferenceEnabled (enabled: boolean): Promise<InferenceResult> {
  return await request('PUT', '/inference/enabled', { enabled })
}

export async function removeInferenceKey (): Promise<InferenceResult> {
  return await request('DELETE', '/inference/key')
}

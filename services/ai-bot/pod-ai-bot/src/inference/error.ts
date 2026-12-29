// SPDX-License-Identifier: EPL-2.0

import { type InferenceErrorReason } from '@hcengineering/ai-bot'
import { type MeasureContext, type WorkspaceUuid } from '@hcengineering/core'
import { APIConnectionError, APIError } from 'openai'

const setupReasons: InferenceErrorReason[] = [
  'not-configured',
  'off',
  'key-required',
  'model-required',
  'invalid-key-format',
  'invalid-url'
]

/** Carries only a reason: provider messages can repeat parts of the API key. */
export class InferenceError extends Error {
  constructor (
    readonly reason: InferenceErrorReason,
    readonly status?: number
  ) {
    super(`Inference failed: ${reason}`)
    this.name = 'InferenceError'
  }

  get httpStatus (): number {
    return setupReasons.includes(this.reason) ? 409 : 502
  }
}

function getReason (err: unknown): InferenceErrorReason {
  if (err instanceof APIConnectionError) return 'unreachable'
  if (!(err instanceof APIError) || err.status === undefined) return 'unexpected-response'
  if (err.code === 'insufficient_quota') return 'no-credit'

  switch (err.status) {
    case 401:
      return 'invalid-key'
    case 402:
      return 'no-credit'
    case 403:
      return 'forbidden'
    case 404:
      return 'not-found'
    case 429:
      return 'limit'
    case 400:
    case 422:
      return 'rejected'
    default:
      return 'provider-error'
  }
}

export function toInferenceError (err: unknown): InferenceError {
  if (err instanceof InferenceError) return err
  return new InferenceError(getReason(err), err instanceof APIError ? err.status : undefined)
}

/** Runs a provider call and turns its failure into an error that is safe to log and to return. */
export async function callProvider<T> (
  ctx: MeasureContext,
  workspace: WorkspaceUuid,
  call: () => Promise<T>
): Promise<T> {
  try {
    return await call()
  } catch (err: unknown) {
    const error = toInferenceError(err)
    ctx.error('Inference request failed', { workspace, reason: error.reason, status: error.status })
    throw error
  }
}

const messages: Record<InferenceErrorReason, string> = {
  'not-configured': 'AI is not set up for this workspace. A workspace owner can set it up in Settings > Inference.',
  off: 'AI is turned off for this workspace. A workspace owner can turn it on in Settings > Inference.',
  'key-required': 'An API key is needed.',
  'model-required': 'A model is needed.',
  'invalid-key-format': 'The API key contains characters that are not allowed.',
  'invalid-url': 'The base URL is not valid.',
  'invalid-key':
    'The AI provider did not accept the API key. A workspace owner can replace it in Settings > Inference.',
  forbidden:
    'The AI provider refused the request. The API key may not cover the chosen model, or its allowance may be used up.',
  'no-credit': 'The account at the AI provider has no credit left.',
  limit: 'The usage limit at the AI provider is reached. Try again later.',
  'not-found':
    'The AI provider does not know the chosen model or address. A workspace owner can change it in Settings > Inference.',
  rejected: 'The AI provider rejected the request. The chosen model may not support it.',
  unreachable: 'The AI provider cannot be reached.',
  'unexpected-response': 'The AI provider sent an answer that could not be read.',
  'provider-error': 'The AI provider reported an error. Try again later.'
}

export function getErrorMessage (reason: InferenceErrorReason): string {
  return messages[reason]
}

// SPDX-License-Identifier: EPL-2.0

/** 'server' is the provider set with the environment variables of the AI service. */
export type InferenceProvider = 'server' | 'openai' | 'vercel' | 'custom'

export const defaultOpenAIModel = 'gpt-6-luna'

export const vercelGatewayUrl = 'https://ai-gateway.vercel.sh/v1'

/**
 * Models covered by Vercel Token Pass. The gateway's model list does not mark them, so this follows
 * https://vercel.com/docs/ai-gateway/token-pass#featured-models-and-providers
 */
export const tokenPassModels = [
  'zai/glm-5.3',
  'zai/glm-5.3-flash',
  'zai/glm-5.4',
  'moonshotai/kimi-k3',
  'moonshotai/kimi-k3.1-pro',
  'deepseek/deepseek-v4.1-flash',
  'deepseek/deepseek-v4.1-flash-1017',
  'deepseek/deepseek-v4.1-flash-1214',
  'amazon/ergo-1.0'
]

/** Inference settings of a workspace as its owners see them. The API key itself is never returned. */
export interface InferenceSettings {
  provider?: InferenceProvider
  baseUrl?: string
  model?: string
  hasKey: boolean
  enabled: boolean
  // The server has its own provider, which workspaces without settings use
  serverDefault: boolean
}

export interface InferenceConfigRequest {
  provider: InferenceProvider
  baseUrl?: string
  model?: string
  // Without it the saved key is used, as long as the provider and the base URL stay the same
  apiKey?: string
}

export type InferenceErrorReason =
  | 'not-configured'
  | 'off'
  | 'key-required'
  | 'model-required'
  | 'invalid-key-format'
  | 'invalid-url'
  | 'invalid-key'
  | 'forbidden'
  | 'no-credit'
  | 'limit'
  | 'not-found'
  | 'rejected'
  | 'unreachable'
  | 'unexpected-response'
  | 'provider-error'

export interface InferenceErrorResponse {
  reason: InferenceErrorReason
}

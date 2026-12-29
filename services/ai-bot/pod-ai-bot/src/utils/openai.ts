//
// Copyright © 2024 Hardcore Engineering Inc.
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

import { AccountUuid, MeasureContext, Ref, WorkspaceUuid } from '@hcengineering/core'
import OpenAI, { APIError } from 'openai'

import { PersonMessage } from '@hcengineering/ai-bot'
import contact, { Contact } from '@hcengineering/contact'
import { callProvider, type Inference, InferenceError } from '../inference'
import { HistoryRecord } from '../types'
import { WorkspaceClient } from '../workspace/workspaceClient'
import { getTools } from './tools'
import { pushTokensData } from '../billing'

// Some services leave out the creation time
const getDate = (created?: number): string => (created != null ? new Date(created * 1000) : new Date()).toISOString()

// Open models can put their reasoning in front of the answer
const removeReasoning = (text: string): string => text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/, '')

// They also like to put HTML in a code block
const removeCodeBlock = (text: string): string => text.replace(/^\s*```(?:html)?\n([\s\S]*?)\n?```\s*$/, '$1')

function getContent (response: OpenAI.ChatCompletion): string | undefined {
  const message = response.choices?.[0]?.message
  if (message === undefined) throw new InferenceError('unexpected-response')
  const { content } = message
  return content != null ? removeReasoning(content) : undefined
}

export async function translateHtml (
  ctx: MeasureContext,
  workspace: WorkspaceUuid,
  ai: Inference,
  html: string,
  lang: string
): Promise<string | undefined> {
  const response = await callProvider(
    ctx,
    workspace,
    async () =>
      await ai.client.chat.completions.create({
        model: ai.translateModel,
        messages: [
          {
            role: 'system',
            content: `Your task is to translate the text into ${lang} while preserving the html structure and metadata. Do not translate <span data-type="reference">`
          },
          {
            role: 'user',
            content: html
          }
        ]
      })
  )

  const content = getContent(response)
  const responseText = content !== undefined && !html.startsWith('```') ? removeCodeBlock(content) : content

  if (response.usage != null) {
    void pushTokensData(ctx, [
      {
        workspace,
        reason: 'manual-translate',
        tokens: response.usage.total_tokens,
        date: getDate(response.created)
      }
    ])
  }

  return responseText
}

export async function summarizeMessages (
  ctx: MeasureContext,
  workspace: WorkspaceUuid,
  ai: Inference,
  messages: PersonMessage[],
  lang: string
): Promise<string | undefined> {
  const personToName = new Map<Ref<Contact>, string>()
  for (const m of messages) {
    if (!personToName.has(m.personRef)) {
      personToName.set(m.personRef, m.personName)
    }
  }

  const nameUsage = new Map<string, number>()
  for (const [personRef, name] of personToName) {
    const idx = nameUsage.get(name) ?? 0
    if (idx > 0) {
      personToName.set(personRef, name + ` no.${idx}`)
    }
    nameUsage.set(name, idx + 1)
  }

  const text = messages.map((p) => '---\n\n@' + p.personName + '\n' + p.text).join('\n\n')

  const prompt = `Generate a summary from the provided sequence of messages by creating separate bullet lists for each participant, ensuring that each bullet point includes only the key points, problems and further work plans without any chit-chat, and clearly label each participant so that their individual contributions are distinctly summarized.
  Use following structure for output:
    **@Participant Name**
      - Key point 1
      - Key point 2
      - ...
    **@Participant Name**
      - Key point 1
      - ...
  Don't introduce any other elements of the structure.
  If a bullet point implies a reference to another participant include a reference according to this format: **@Participant Name**
  The response should be translated into ${lang} regardless of the original language. Don't translate the names of the participants and leave them exactly as they appear in the text.`

  const response = await callProvider(
    ctx,
    workspace,
    async () =>
      await ai.client.chat.completions.create({
        model: ai.model,
        messages: [
          {
            role: 'system',
            content: prompt
          },
          // We could also pack them into separate messages,
          // but for now it seems that this option is more preferable
          {
            role: 'user',
            content: text
          }
        ]
      })
  )

  if (response.usage != null) {
    void pushTokensData(ctx, [
      {
        workspace,
        reason: 'summarize',
        tokens: response.usage.total_tokens,
        date: getDate(response.created)
      }
    ])
  }

  let responseText = getContent(response)
  if (responseText === undefined) return

  const classURI = encodeURIComponent(contact.class.Contact)
  for (const [personRef, name] of personToName) {
    const idURI = encodeURIComponent(personRef)
    const nameURI = encodeURIComponent(name)
    const refString = `[](ref://?_class=${classURI}&_id=${idURI}&label=${nameURI})`
    responseText = responseText.replaceAll(`**@${name}**`, refString)
  }

  return responseText
}

export async function createChatCompletion (
  ctx: MeasureContext,
  workspace: WorkspaceUuid,
  ai: Inference,
  message: OpenAI.ChatCompletionMessageParam,
  user?: string,
  history: OpenAI.ChatCompletionMessageParam[] = [],
  skipCache = true,
  reason = 'chat'
): Promise<string | undefined> {
  const opt: OpenAI.RequestOptions = {}
  if (skipCache) {
    opt.headers = { 'cf-skip-cache': 'true' }
  }

  const response = await callProvider(
    ctx,
    workspace,
    async () =>
      await ai.client.chat.completions.create(
        {
          messages: [...history, message],
          model: ai.model,
          user: ai.isOpenAI ? user : undefined,
          stream: false
        },
        opt
      )
  )

  if (response.usage != null) {
    void pushTokensData(ctx, [
      {
        workspace,
        reason,
        tokens: response.usage.total_tokens,
        date: getDate(response.created)
      }
    ])
  }

  return getContent(response)
}

const isRefused = (err: unknown): err is APIError =>
  err instanceof APIError && [400, 404, 422].includes(err.status as number)

export async function createChatCompletionWithTools (
  workspaceClient: WorkspaceClient,
  ai: Inference,
  message: OpenAI.ChatCompletionMessageParam,
  user?: AccountUuid,
  history: OpenAI.ChatCompletionMessageParam[] = [],
  skipCache = true,
  reason = 'chat'
): Promise<string | undefined> {
  const { ctx } = workspaceClient
  const workspace = workspaceClient.wsIds.uuid
  const opt: OpenAI.RequestOptions = {}
  const date = new Date()
  if (skipCache) {
    opt.headers = { 'cf-skip-cache': 'true' }
  }

  const runTools = async (params: object = {}): Promise<{ content: string | null, usage: OpenAI.CompletionUsage }> => {
    const res = ai.client.beta.chat.completions.runTools(
      {
        messages: [
          {
            role: 'system',
            content: 'Use tools if possible, don`t use previous information after success using tool for user request'
          },
          ...history,
          message
        ],
        model: ai.model,
        user: ai.isOpenAI ? user : undefined,
        tools: getTools(workspaceClient, user),
        ...params
      },
      opt
    )

    return { content: await res.finalContent(), usage: await res.totalUsage() }
  }

  // Newer OpenAI models accept tools here only without reasoning, and some models have no tools at all
  const answer = await callProvider(ctx, workspace, async () => {
    try {
      return await runTools()
    } catch (err: unknown) {
      if (!isRefused(err)) throw err
      if (!err.message.includes('reasoning_effort')) return undefined
    }
    try {
      return await runTools({ reasoning_effort: 'none' })
    } catch (err: unknown) {
      if (!isRefused(err)) throw err
      return undefined
    }
  })

  if (answer === undefined) {
    return await createChatCompletion(ctx, workspace, ai, message, user, history, skipCache, reason)
  }

  if (answer.usage.total_tokens > 0) {
    void pushTokensData(ctx, [
      {
        workspace,
        reason,
        tokens: answer.usage.total_tokens,
        date: date.toISOString()
      }
    ])
  }

  return answer.content != null ? removeReasoning(answer.content) : undefined
}

export async function requestSummary (
  ctx: MeasureContext,
  workspace: WorkspaceUuid,
  ai: Inference,
  history: HistoryRecord[]
): Promise<string | undefined> {
  const summaryPrompt: OpenAI.ChatCompletionMessageParam = {
    content: `Summarize the following messages, keeping the key points:  ${history.map((msg) => `${msg.role}: ${msg.message}`).join('\n')}`,
    role: 'user'
  }

  return await createChatCompletion(ctx, workspace, ai, summaryPrompt, undefined, [
    { role: 'system', content: 'Make a summary of messages history' }
  ])
}

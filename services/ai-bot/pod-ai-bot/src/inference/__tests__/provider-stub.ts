// SPDX-License-Identifier: EPL-2.0

import { createServer, type IncomingHttpHeaders, type Server } from 'http'
import { type AddressInfo } from 'net'

export interface ProviderRequest {
  path: string
  headers: IncomingHttpHeaders
  body: any
}

export interface ProviderAnswer {
  status?: number
  body: any
}

export const completion = (content: string): ProviderAnswer => ({
  body: {
    id: 'completion',
    object: 'chat.completion',
    created: 1700000000,
    model: 'model',
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }],
    usage: { prompt_tokens: 1, completion_tokens: 5000, total_tokens: 5001 }
  }
})

/** A local OpenAI-compatible service that keeps every request. */
export class ProviderStub {
  requests: ProviderRequest[] = []
  answer: (request: ProviderRequest) => ProviderAnswer = () => completion('OK')
  private server?: Server

  async start (): Promise<void> {
    const server = createServer((req, res) => {
      let data = ''
      req.on('data', (chunk) => {
        data += String(chunk)
      })
      req.on('end', () => {
        const request = { path: req.url ?? '', headers: req.headers, body: JSON.parse(data) }
        this.requests.push(request)
        const { status, body } = this.answer(request)
        res.writeHead(status ?? 200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(body))
      })
    })
    this.server = server
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  }

  get url (): string {
    return `http://127.0.0.1:${(this.server?.address() as AddressInfo).port}/v1`
  }

  stop (): void {
    this.server?.closeAllConnections()
    this.server?.close()
  }
}

/** The few operations of a MongoDB collection that the settings use. */
export class CollectionStub {
  docs = new Map<string, any>()

  private find (query: any): any {
    const doc = this.docs.get(query._id)
    if (doc === undefined) return undefined
    const matches = Object.entries(query).every(([key, value]: [string, any]) =>
      value?.$exists === true ? doc[key] !== undefined : doc[key] === value
    )
    return matches ? doc : undefined
  }

  async findOne (query: any): Promise<any> {
    const doc = this.find(query)
    return doc !== undefined ? { ...doc } : null
  }

  async updateOne (query: any, update: any, options?: { upsert?: boolean }): Promise<{ matchedCount: number }> {
    let doc = this.find(query)
    const matchedCount = doc !== undefined ? 1 : 0
    if (doc === undefined) {
      if (options?.upsert !== true) return { matchedCount }
      doc = { _id: query._id, ...update.$setOnInsert }
    }
    const removed = Object.keys(update.$unset ?? {})
    const entries = Object.entries({ ...doc, ...update.$set }).filter(([key]) => !removed.includes(key))
    this.docs.set(query._id, Object.fromEntries(entries))
    return { matchedCount }
  }

  async deleteOne (query: any): Promise<void> {
    this.docs.delete(query._id)
  }
}

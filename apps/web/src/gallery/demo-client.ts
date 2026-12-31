// SPDX-License-Identifier: EPL-2.0

import core, {
  AccountRole,
  Hierarchy,
  ModelDb,
  setCurrentAccount,
  toFindResult,
  type AccountUuid,
  type Class,
  type Client,
  type Doc,
  type DocumentQuery,
  type FindOptions,
  type FindPageOptions,
  type FindPageResult,
  type FindResult,
  type PersonId,
  type Ref,
  type Tx,
  type TxResult,
  type WithLookup
} from '@hcengineering/core'
import { setClient } from '@hcengineering/presentation'
import { demoTransactions } from './demo-data'

export const demoPersonId = 'demo-user' as PersonId

/** The real model of the app and a few documents, all in memory. Changes stay in this page. */
export class DemoClient implements Client {
  notify?: (...tx: Tx[]) => void

  constructor (
    private readonly hierarchy: Hierarchy,
    private readonly model: ModelDb
  ) {}

  getHierarchy (): Hierarchy {
    return this.hierarchy
  }

  getModel (): ModelDb {
    return this.model
  }

  async findAll<T extends Doc> (
    _class: Ref<Class<T>>,
    query: DocumentQuery<T>,
    options?: FindOptions<T>
  ): Promise<FindResult<T>> {
    return await this.model.findAll(_class, query, options)
  }

  async findOne<T extends Doc> (
    _class: Ref<Class<T>>,
    query: DocumentQuery<T>,
    options?: FindOptions<T>
  ): Promise<WithLookup<T> | undefined> {
    return (await this.findAll(_class, query, { ...options, limit: 1 }))[0]
  }

  async findAllPage<T extends Doc> (
    _class: Ref<Class<T>>,
    query: DocumentQuery<T>,
    options: FindPageOptions<T>
  ): Promise<FindPageResult<T>> {
    const { cursor, ...findOptions } = options
    return { docs: await this.findAll(_class, query, findOptions) }
  }

  async * iterateAll<T extends Doc> (
    _class: Ref<Class<T>>,
    query: DocumentQuery<T>,
    options?: FindOptions<T>
  ): AsyncIterable<WithLookup<T>> {
    yield * await this.findAll(_class, query, options)
  }

  async domainRequest (domain: any): Promise<any> {
    return { domain, value: toFindResult([]) }
  }

  async searchFulltext (): Promise<{ docs: [] }> {
    return { docs: [] }
  }

  async tx (tx: Tx): Promise<TxResult> {
    const txes = tx._class === core.class.TxApplyIf ? ((tx as any).txes as Tx[]) : [tx]
    for (const item of txes) {
      if (item.objectSpace === core.space.Model) this.hierarchy.tx(item)
      await this.model.tx(item)
    }
    this.notify?.(...txes)
    return tx._class === core.class.TxApplyIf ? ({ success: true } as any) : {}
  }

  async close (): Promise<void> {}
}

export async function createDemoClient (modelTxes: Tx[], withDocuments = true): Promise<DemoClient> {
  const hierarchy = new Hierarchy()
  for (const tx of modelTxes) hierarchy.tx(tx)
  const model = new ModelDb(hierarchy)
  for (const tx of [...modelTxes, ...(withDocuments ? demoTransactions(demoPersonId) : [])]) await model.tx(tx)
  return new DemoClient(hierarchy, model)
}

let model: Tx[] | undefined

export async function connectDemoClient (withDocuments = true): Promise<void> {
  setCurrentAccount({
    uuid: 'demo-account' as AccountUuid,
    role: AccountRole.Owner,
    primarySocialId: demoPersonId,
    socialIds: [demoPersonId],
    fullSocialIds: []
  })
  model ??= (await (await fetch('/__model.json')).json()) as Tx[]
  await setClient(await createDemoClient(model, withDocuments))
}

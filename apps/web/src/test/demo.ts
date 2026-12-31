// SPDX-License-Identifier: EPL-2.0

import { AccountRole, setCurrentAccount, type AccountUuid, type Tx, type TxCUD, type Doc } from '@hcengineering/core'
import presentation, { setClient } from '@hcengineering/presentation'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createDemoClient, demoPersonId, type DemoClient } from '@/gallery/demo-client'

/**
 * Connects a test to the real model with the documents of gallery/demo-data.ts.
 * Needs models/all/bundle/model.json: `cd models/all && rushx bundle`.
 */
export async function connectDemo (): Promise<DemoClient> {
  setCurrentAccount({
    uuid: 'demo-account' as AccountUuid,
    role: AccountRole.Owner,
    primarySocialId: demoPersonId,
    socialIds: [demoPersonId],
    fullSocialIds: []
  })
  const file = resolve(import.meta.dirname, '../../../../models/all/bundle/model.json')
  const model: Tx[] = JSON.parse(readFileSync(file, 'utf8'))
  // They would load whole plugins. The gallery runs with them.
  const { PresentationMiddlewareFactory } = presentation.class
  const client = await createDemoClient(
    model.filter((tx) => (tx as TxCUD<Doc>).objectClass !== PresentationMiddlewareFactory)
  )
  await setClient(client)
  return client
}

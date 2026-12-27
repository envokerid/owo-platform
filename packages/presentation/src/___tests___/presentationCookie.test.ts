//
// Copyright © 2026 Hardcore Engineering Inc.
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

import { type Blob, type Ref, type WorkspaceUuid } from '@hcengineering/core'
import { setMetadata } from '@hcengineering/platform'
import { createFileStorage } from '@hcengineering/storage-client'
import { randomUUID } from 'crypto'

// Keep utils first: this fails if utils starts importing a module that needs utils while loading.
import { setPresentationCookie } from '../utils'
import plugin from '../plugin'
import { getSrcSet } from '../preview'

jest.mock('uuid', () => ({ v4: () => 'uuid' }))

const host = window.location.origin
const file = 'image' as Ref<Blob>

// The token the browser sends with a request to the URL. jsdom applies the real cookie path rules.
function sentToken (url: string): string | undefined {
  const home = window.location.href
  window.history.replaceState(null, '', new URL(url, home).pathname)
  const cookie = document.cookie.split('; ').find((it) => it.startsWith('presentation-metadata-Token='))
  window.history.replaceState(null, '', home)
  return cookie?.split('=')[1]
}

function thumbnailUrls (workspace: WorkspaceUuid): string[] {
  setMetadata(plugin.metadata.WorkspaceUuid, workspace)
  return getSrcSet(file, 100)
    .split(/ [123]x(?: ?, |$)/)
    .filter((it) => it !== '')
}

function configure (datalakeUrl: string | undefined): (workspace: WorkspaceUuid) => string[] {
  const storage = createFileStorage({ uploadUrl: '/files', datalakeUrl })
  setMetadata(plugin.metadata.FileStorage, storage)
  setMetadata(plugin.metadata.PreviewUrl, '')
  return (workspace) => [storage.getFileUrl(workspace, file, 'image.png'), ...thumbnailUrls(workspace)]
}

describe('setPresentationCookie', () => {
  let workspaceA: WorkspaceUuid
  let workspaceB: WorkspaceUuid

  // Cookies outlive a test, so every test gets its own workspaces.
  beforeEach(() => {
    workspaceA = randomUUID() as WorkspaceUuid
    workspaceB = randomUUID() as WorkspaceUuid
  })

  // With a preview service, thumbnails are authorized by the account session cookie instead.
  const cases: Array<[string, string | undefined]> = [
    ['front storage', undefined],
    ['datalake', host],
    ['datalake under a path prefix', host + '/_datalake']
  ]

  describe.each(cases)('%s, no preview service', (_name, datalakeUrl) => {
    it('sends the token with full images and thumbnails of its own workspace only', () => {
      const urls = configure(datalakeUrl)

      setPresentationCookie('token-a', workspaceA)

      expect(urls(workspaceA)).toHaveLength(4)
      expect(urls(workspaceA).map(sentToken)).toEqual(Array(4).fill('token-a'))
      expect(urls(workspaceB).map(sentToken)).toEqual(Array(4).fill(undefined))
      expect(sentToken('/')).toBeUndefined()
    })

    it('keeps the tokens of two open workspaces apart', () => {
      const urls = configure(datalakeUrl)

      setPresentationCookie('token-a', workspaceA)
      setPresentationCookie('token-b', workspaceB)

      expect(urls(workspaceA).map(sentToken)).toEqual(Array(4).fill('token-a'))
      expect(urls(workspaceB).map(sentToken)).toEqual(Array(4).fill('token-b'))
    })

    it('clears the token from every path on sign-out', () => {
      const urls = configure(datalakeUrl)

      setPresentationCookie('token-a', workspaceA)
      setPresentationCookie('', workspaceA)

      expect(urls(workspaceA).map(sentToken)).toEqual(Array(4).fill(''))
    })
  })
})

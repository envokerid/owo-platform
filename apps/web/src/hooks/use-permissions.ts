// SPDX-License-Identifier: EPL-2.0

import type { Class, Doc, Ref, Space } from '@hcengineering/core'
import { AccountRole, getCurrentAccount, hasAccountRole } from '@hcengineering/core'
import { permissionsStore } from '@hcengineering/contact-resources/src/utils'
import { canChangeDoc, canCreateObject, canRemoveDoc } from '@hcengineering/view-resources/src/permissions'
import { useMemo } from 'react'
import { useStore } from './use-store'

export interface Permissions {
  canCreate: (_class: Ref<Class<Doc>>, space: Ref<Space>) => boolean
  canChange: (doc: Pick<Doc, '_class' | 'space'>) => boolean
  canRemove: (doc: Pick<Doc, '_class' | 'space'>) => boolean
  hasRole: (role: AccountRole) => boolean
}

/** What to show. The server decides what is allowed. */
export function usePermissions (): Permissions {
  const store = useStore(permissionsStore)
  return useMemo(
    () => ({
      canCreate: (_class, space) => canCreateObject(_class, space, store),
      canChange: ({ _class, space }) => canChangeDoc(_class, space, store),
      canRemove: ({ _class, space }) => canRemoveDoc(_class, space, store),
      hasRole: (role) => hasAccountRole(getCurrentAccount(), role)
    }),
    [store]
  )
}

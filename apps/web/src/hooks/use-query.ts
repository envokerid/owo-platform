// SPDX-License-Identifier: EPL-2.0

import type { Class, Doc, DocumentQuery, FindOptions, FindResult, Ref, WithLookup } from '@hcengineering/core'
import { createQuery } from '@hcengineering/presentation'
import { deepEqual } from 'fast-equals'
import { useEffect, useRef, useState } from 'react'

export interface QueryState<T extends Doc> {
  /** The documents. After the arguments change, the previous result stays until the new one arrives. */
  data: Array<WithLookup<T>>
  /** All matching documents, when `options.total` is set. */
  total: number
  /** True until the result for the current arguments has arrived. */
  loading: boolean
}

interface Request<T extends Doc> {
  _class: Ref<Class<T>>
  query: DocumentQuery<T>
  options?: FindOptions<T>
}

/**
 * Live query: the result follows every change on the server.
 * The arguments are compared by value, so they can be written inline.
 * Pass `undefined` as query while a condition is not met; the result is empty then.
 *
 * @public
 */
export function useQuery<T extends Doc> (
  _class: Ref<Class<T>>,
  query: DocumentQuery<T> | undefined,
  options?: FindOptions<T>
): QueryState<T> {
  const next: Request<T> | undefined = query === undefined ? undefined : { _class, query, options }
  const stable = useRef(next)
  if (!deepEqual(stable.current, next)) stable.current = next
  const request = stable.current

  const [result, setResult] = useState<{ request: Request<T>, docs: FindResult<T> }>()

  useEffect(() => {
    if (request === undefined) {
      setResult(undefined)
      return
    }
    const liveQuery = createQuery(true)
    liveQuery.query(
      request._class,
      request.query,
      (docs) => {
        setResult({ request, docs })
      },
      request.options
    )
    return () => {
      liveQuery.unsubscribe()
    }
  }, [request])

  if (request === undefined || result === undefined) {
    return { data: [], total: 0, loading: request !== undefined }
  }
  return { data: result.docs, total: result.docs.total, loading: result.request !== request }
}

// SPDX-License-Identifier: EPL-2.0

import core, { TxFactory, type Ref } from '@hcengineering/core'
import tracker, { type Issue, type Project } from '@hcengineering/tracker'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import { useQuery } from './use-query'
import type { DemoClient } from '@/gallery/demo-client'
import { demoPersonId } from '@/gallery/demo-client'
import { demoProject } from '@/gallery/demo-data'
import { connectDemo } from '@/test/demo'

let client: DemoClient
beforeAll(async () => {
  client = await connectDemo()
}, 30000)

describe('useQuery', () => {
  it('loads documents and follows a change', async () => {
    const { result } = renderHook(() => useQuery(tracker.class.Issue, { space: demoProject }))
    expect(result.current).toEqual({ data: [], total: 0, loading: true })
    await waitFor(() => { expect(result.current.data).toHaveLength(5) })
    expect(result.current.loading).toBe(false)

    const [issue] = result.current.data
    const tx = new TxFactory(demoPersonId).createTxUpdateDoc(issue._class, issue.space, issue._id, { title: 'Renamed' } as Partial<Issue>)
    await act(async () => { await client.tx(tx) })
    await waitFor(() => { expect(result.current.data.map((it) => it.title)).toContain('Renamed') })
  })

  it('keeps the previous result while new arguments load', async () => {
    const { result, rerender } = renderHook(({ number }) => useQuery(tracker.class.Issue, { number }), { initialProps: { number: 1 } })
    await waitFor(() => { expect(result.current.data[0]?.number).toBe(1) })
    rerender({ number: 2 })
    expect(result.current.data[0].number).toBe(1)
    expect(result.current.loading).toBe(true)
    await waitFor(() => { expect(result.current.data[0].number).toBe(2) })
  })

  it('is empty without a query', async () => {
    const { result, rerender } = renderHook(
      ({ id }: { id?: Ref<Project> }) => useQuery(tracker.class.Project, id === undefined ? undefined : { _id: id }),
      { initialProps: { id: demoProject as Ref<Project> | undefined } }
    )
    await waitFor(() => { expect(result.current.data).toHaveLength(1) })
    rerender({ id: undefined })
    expect(result.current).toEqual({ data: [], total: 0, loading: false })
    expect(core.class.Space).toBeDefined()
  })
})

// Copyright © 2020, 2021 Anticrm Platform Contributors.
// Copyright © 2021 Hardcore Engineering Inc.
// SPDX-License-Identifier: EPL-2.0

import core, { type Doc, type TxCUD } from '@hcengineering/core'
import { getEmbeddedLabel } from '@hcengineering/platform'
import ui from '@hcengineering/ui'
import type { ReactNode } from 'react'
import { ContentPopup } from './content-popup'
import { IntlLabel } from '@/components/shared/intl-label'
import { Button } from '@/components/ui/button'
import { Empty, EmptyTitle } from '@/components/ui/empty'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQuery } from '@/hooks/use-query'

const columns = ['ID', 'Class', 'ObjectID', 'Body'].map(getEmbeddedLabel)
const contentLabel = getEmbeddedLabel('Content')
const headStyle = 'px-6 text-xs text-faint select-none'
const cellStyle = 'px-6 whitespace-normal'

/** All changes that make up the model of the workspace, for developers. */
export function ModelView (): ReactNode {
  const { data, loading } = useQuery<TxCUD<Doc>>(core.class.TxCUD, { objectSpace: core.space.Model })

  return (
    <ScrollArea className='h-full' aria-busy={loading}>
      <div className='m-5'>
        <Table className='w-auto'>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              {columns.map((label) => (
                <TableHead key={label} className={headStyle}>
                  <IntlLabel label={label} />
                </TableHead>
              ))}
              <TableHead className={headStyle}>
                <span className='sr-only'>
                  <IntlLabel label={contentLabel} />
                </span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className='[&_tr:last-child]:border-b'>
            {data.map((tx, index) => (
              <TableRow key={tx._id} className='h-13 text-caption'>
                <TableCell className={cellStyle}>{index}</TableCell>
                <TableCell className={cellStyle}>{tx._class}</TableCell>
                <TableCell className={cellStyle}>{tx.objectId}</TableCell>
                <TableCell className={cellStyle}>{tx.objectClass}</TableCell>
                <TableCell className={cellStyle}>
                  <HoverCard>
                    <HoverCardTrigger
                      delay={10}
                      render={<Button variant='link' className='h-auto p-0 text-sm font-normal text-caption' />}
                    >
                      <IntlLabel label={contentLabel} />
                    </HoverCardTrigger>
                    <HoverCardContent className='w-auto max-w-[60vw] rounded-xl p-4 text-foreground'>
                      <div className='mb-4 text-base font-medium text-caption select-none'>
                        <IntlLabel label={contentLabel} />
                      </div>
                      <ContentPopup content={{ ...tx, index }} />
                    </HoverCardContent>
                  </HoverCard>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!loading && data.length === 0 && (
          <Empty>
            <EmptyTitle>
              <IntlLabel label={ui.string.NoResults} />
            </EmptyTitle>
          </Empty>
        )}
      </div>
    </ScrollArea>
  )
}

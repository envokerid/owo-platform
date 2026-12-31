// SPDX-License-Identifier: EPL-2.0

import type { ReactNode } from 'react'

export interface ContentPopupProps {
  content: unknown
}

/** A value as formatted JSON. */
export function ContentPopup ({ content }: ContentPopupProps): ReactNode {
  return <pre className='max-h-[500px] overflow-auto'>{JSON.stringify(content, undefined, 2)}</pre>
}

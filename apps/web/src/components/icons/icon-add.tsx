// SPDX-License-Identifier: EPL-2.0

import type { ReactNode } from 'react'
import { iconProps, type IconProps } from '@/components/shared/icon'

export function IconAdd (props: IconProps): ReactNode {
  return (
    <svg viewBox='0 0 16 16' {...iconProps(props)}>
      <path
        d='M7.49988 8.49991V12.9999H8.49988V8.49991L13 8.49994L13 7.49994L8.49988 7.49991V2.99988H7.49988V7.49991L3.00001 7.49988L3 8.49988L7.49988 8.49991Z'
      />
    </svg>
  )
}

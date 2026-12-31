// SPDX-License-Identifier: EPL-2.0

import type { ReactNode } from 'react'
import { iconProps, type IconProps } from '@/components/shared/icon'

export function IconCollapseArrow (props: IconProps): ReactNode {
  return (
    <svg viewBox='0 0 16 16' {...iconProps(props)}>
      <path d='M10.6572 8.00049L6.82861 4.17187L6.82861 11.8291L10.6572 8.00049Z' />
    </svg>
  )
}

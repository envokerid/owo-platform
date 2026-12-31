// SPDX-License-Identifier: EPL-2.0

import type { ReactNode } from 'react'
import { iconProps, type IconProps } from '@/components/shared/icon'

export function IconDropdown (props: IconProps): ReactNode {
  return (
    <svg viewBox='0 0 32 32' {...iconProps(props)}>
      <path d='M16 22L6 12L7.4 10.6L16 19.2L24.6 10.6L26 12L16 22Z' />
    </svg>
  )
}

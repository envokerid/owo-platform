// Copyright © 2020, 2021 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import { getMetadata, type Asset } from '@hcengineering/platform'
import type { AnySvelteComponent, IconSize } from '@hcengineering/ui'
import { cn } from '@/lib/cn'
import type { ComponentType, ReactNode, SVGProps } from 'react'

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: IconSize
}

/**
 * An icon of a plugin (`tracker.icon.Issue`), or a component from components/icons.
 * AnySvelteComponent is what the platform's types say; in this app those imports are React components.
 */
export type IconSource = Asset | ComponentType<IconProps> | AnySvelteComponent

const sizes: Record<IconSize, string> = {
  inline: 'size-[1em]',
  tiny: 'size-3',
  card: 'size-3',
  'xx-small': 'size-3',
  'x-small': 'size-3',
  smaller: 'size-3.5',
  small: 'size-4',
  medium: 'size-5',
  large: 'size-6',
  'x-large': 'size-10',
  '2x-large': 'size-12',
  full: 'size-full'
}

/** The props that every icon in components/icons gives to its svg. Icons are decorative: name the control. */
export function iconProps ({ size = 'small', fill = 'currentColor', className, ...props }: IconProps): SVGProps<SVGSVGElement> {
  return { 'aria-hidden': true, fill, className: cn('shrink-0', sizes[size], className), ...props }
}

export interface IconComponentProps extends IconProps {
  icon: IconSource
}

/** Shows an icon that is given as data. */
export function Icon ({ icon, ...props }: IconComponentProps): ReactNode {
  if (typeof icon !== 'string') {
    const Source = icon as ComponentType<IconProps>
    return <Source {...props} />
  }
  return (
    <svg {...iconProps(props)}>
      <use href={getMetadata(icon)} />
    </svg>
  )
}

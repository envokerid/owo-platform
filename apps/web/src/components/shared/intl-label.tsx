// Copyright © 2020, 2021 Anticrm Platform Contributors.
// SPDX-License-Identifier: EPL-2.0

import type { IntlString } from '@hcengineering/platform'
import type { ReactNode } from 'react'
import { useTranslate } from '@/hooks/use-translate'

export interface IntlLabelProps {
  label: IntlString
  params?: Record<string, unknown>
}

/** A translated text. */
export function IntlLabel ({ label, params }: IntlLabelProps): ReactNode {
  return useTranslate(label, params)
}

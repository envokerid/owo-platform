// SPDX-License-Identifier: EPL-2.0

import { createCn } from 'cn/config'

/** Joins class names; a later one replaces an earlier one of the same kind. Knows the font size `text-control`. */
export const cn = createCn({ extend: { theme: { text: ['control'] } } })
